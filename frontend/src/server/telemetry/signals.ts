import { metrics, SpanStatusCode, trace } from "@opentelemetry/api";
import { errorFields } from "./log";

// sem o SDK ligado, a API devolve versões que não fazem nada
const SCOPE = "justgui-web";

function count(name: string, attributes: Record<string, string>): void {
  metrics.getMeter(SCOPE).createCounter(name).add(1, attributes);
}

const CONTACT_RESULTS = ["sent", "retry", "failed", "discarded"] as const;
export type ContactResult = (typeof CONTACT_RESULTS)[number];

export function countContact(result: ContactResult): void {
  count("app.contact.submissions", { result });
}

let pending = { count: 0, oldestSeconds: 0 };

/** Cria as séries em zero, para a primeira ocorrência já contar. */
export function prepareContactSignals(): void {
  const meter = metrics.getMeter(SCOPE);
  const submissions = meter.createCounter("app.contact.submissions");
  for (const result of CONTACT_RESULTS) submissions.add(0, { result });
  meter
    .createObservableGauge("app.contact.pending")
    .addCallback((gauge) => gauge.observe(pending.count));
  meter
    .createObservableGauge("app.contact.pending.age", { unit: "s" })
    .addCallback((gauge) => gauge.observe(pending.oldestSeconds));
}

export function reportPending(next: typeof pending): void {
  pending = next;
}

export function recordDelivery(seconds: number): void {
  metrics
    .getMeter(SCOPE)
    .createHistogram("app.contact.delivery.duration", {
      unit: "s",
      advice: {
        explicitBucketBoundaries: [1, 2, 5, 10, 30, 60, 300, 1800, 7200, 28800],
      },
    })
    .record(seconds);
}

export function countBlocked(route: string): void {
  count("app.ratelimit.blocked", { route });
}

export function withSpan<T>(
  name: string,
  attributes: Record<string, string>,
  work: () => Promise<T>
): Promise<T> {
  const tracer = trace.getTracer(SCOPE);
  return tracer.startActiveSpan(name, { attributes }, async (span) => {
    try {
      return await work();
    } catch (error) {
      span.setStatus({ code: SpanStatusCode.ERROR });
      span.setAttribute("error.type", String(errorFields(error).error_type));
      throw error;
    } finally {
      span.end();
    }
  });
}
