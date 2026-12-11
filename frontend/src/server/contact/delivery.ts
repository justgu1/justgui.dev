// Envio dos contatos em segundo plano (docs/specs/fila-de-contato.md).
import { context, ROOT_CONTEXT } from "@opentelemetry/api";
import {
  claimNextContact,
  markContactFailed,
  markContactSent,
  pendingContacts,
  scheduleContactRetry,
  type PendingContact,
} from "../db/repositories/contact";
import { isMailConfigured } from "../mail/config";
import { sendContactEmail } from "../mail/sendContactEmail";
import { errorFields, log } from "../telemetry/log";
import {
  countContact,
  prepareContactSignals,
  recordDelivery,
  reportPending,
  withSpan,
} from "../telemetry/signals";

const POLL_MS = 30_000;
// maior que o pior envio, para duas cópias não mandarem o mesmo contato
const LEASE_SECONDS = 300;
/** Espera antes de cada nova tentativa; esgotada a lista, o contato falha. */
export const RETRY_SECONDS = [60, 300, 1800, 7200, 21600];

async function send(contact: PendingContact): Promise<void> {
  await withSpan("contact.deliver", {}, async () => {
    try {
      await sendContactEmail(contact);
    } catch (error) {
      log("error", "contact envio falhou", {
        ...errorFields(error),
        attempt: contact.attempts,
      });
      throw error;
    }
  });
}

async function retryOrFail(contact: PendingContact): Promise<void> {
  const wait = RETRY_SECONDS[contact.attempts - 1];
  if (wait === undefined) {
    countContact("failed");
    await markContactFailed(contact.id);
    return;
  }
  countContact("retry");
  await scheduleContactRetry(contact.id, wait);
}

async function deliver(contact: PendingContact): Promise<void> {
  try {
    await send(contact);
  } catch {
    await retryOrFail(contact);
    return;
  }
  countContact("sent");
  recordDelivery((Date.now() - contact.createdAt.getTime()) / 1000);
  await markContactSent(contact.id);
}

let running: Promise<void> | null = null;
let again = false;
let broken = false;
let timer: NodeJS.Timeout | null = null;

async function drain(): Promise<void> {
  do {
    again = false;
    let contact = await claimNextContact(LEASE_SECONDS);
    while (contact) {
      await deliver(contact);
      contact = await claimNextContact(LEASE_SECONDS);
    }
  } while (again);
  reportPending(await pendingContacts());
  broken = false;
}

// sem banco a fila falha a cada volta: registra só a primeira
function failed(error: unknown): void {
  if (!broken) log("error", "contact fila parada", errorFields(error));
  broken = true;
}

/** Envia o que estiver vencido. Chamadas durante um envio entram na mesma volta. */
export function deliverPending(): Promise<void> {
  if (!isMailConfigured()) return Promise.resolve();
  if (running) {
    again = true;
    return running;
  }
  // fora do trace da requisição que acordou a fila
  running = context
    .with(ROOT_CONTEXT, drain)
    .catch(failed)
    .finally(() => {
      running = null;
    });
  return running;
}

export function startDelivery(): void {
  if (timer) return;
  prepareContactSignals();
  timer = setInterval(() => void deliverPending(), POLL_MS);
  timer.unref();
}
