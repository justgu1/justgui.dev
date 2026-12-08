import nodemailer from "nodemailer";
import type SMTPTransport from "nodemailer/lib/smtp-transport";
import { autoReplyMessages, resolveAutoReplyLang } from "./autoReplyMessages";
import {
  buildAutoReplyHtml,
  buildAutoReplyText,
} from "./contactAutoReplyTemplate";
import { getMailConfig, isDevMailLogging, type MailConfig } from "./config";
import { errorFields, log } from "../telemetry/log";
import { withSpan } from "../telemetry/signals";

export type ContactEmailInput = {
  name: string;
  email: string;
  message: string;
  lang: string;
};

function createTransportOptions(config: MailConfig): SMTPTransport.Options {
  const secure = config.port === 465;

  return {
    host: config.host,
    port: config.port,
    secure,
    requireTLS: !secure && config.requireTls,
    // os padrões deixam o visitante esperando minutos com o SMTP fora do ar
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    dnsTimeout: 10_000,
    socketTimeout: 30_000,
    auth: {
      user: config.user,
      pass: config.password,
    },
  };
}

function createTransport(config: MailConfig) {
  return nodemailer.createTransport(createTransportOptions(config));
}

type Transport = ReturnType<typeof createTransport>;

function sender(config: MailConfig): string {
  return `"${config.fromName}" <${config.from}>`;
}

async function verifyTransport(transport: Transport): Promise<void> {
  try {
    await transport.verify();
  } catch (error) {
    log("error", "mail SMTP verify failed", errorFields(error));
    throw error;
  }
}

// o aviso ao dono precisa sair: se falhar, o erro sobe
async function notifyOwner(
  transport: Transport,
  config: MailConfig,
  input: ContactEmailInput
): Promise<void> {
  await withSpan("smtp.send", { "mail.kind": "owner" }, () =>
    transport.sendMail({
      from: sender(config),
      to: config.contactTo,
      replyTo: input.email,
      subject: `[justgui contact] ${input.name} (${input.lang})`,
      text: [
        `Name: ${input.name}`,
        `Email: ${input.email}`,
        `Language: ${input.lang}`,
        "",
        input.message,
      ].join("\n"),
    })
  );
}

// a resposta automática é um extra: se falhar, o contato já foi entregue
async function sendAutoReply(
  transport: Transport,
  config: MailConfig,
  input: ContactEmailInput
): Promise<void> {
  const lang = resolveAutoReplyLang(input.lang);
  const messages = autoReplyMessages[lang];
  const templateInput = {
    lang,
    name: input.name,
    siteUrl: config.siteUrl,
    messages,
  };

  try {
    await withSpan("smtp.send", { "mail.kind": "auto_reply" }, () =>
      transport.sendMail({
        from: sender(config),
        to: input.email,
        replyTo: config.contactTo,
        subject: messages.subject,
        text: buildAutoReplyText(templateInput),
        html: buildAutoReplyHtml(templateInput),
      })
    );
  } catch (error) {
    log("error", "mail auto-reply failed", errorFields(error));
  }
}

export async function sendContactEmail(
  input: ContactEmailInput
): Promise<void> {
  const config = getMailConfig();
  const transport = createTransport(config);

  if (isDevMailLogging()) {
    await verifyTransport(transport);
  }

  await notifyOwner(transport, config, input);
  await sendAutoReply(transport, config, input);
}
