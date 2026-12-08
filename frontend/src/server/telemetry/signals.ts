import { metrics, SpanStatusCode, trace } from "@opentelemetry/api";
import { errorFields } from "./log";

// sem o SDK ligado, a API devolve versões que não fazem nada
const SCOPE = "justgui-web";

function count(name: string, attributes: Record<string, string>): void {
  metrics.getMeter(SCOPE).createCounter(name).add(1, attributes);
}

export type ContactResult = "sent" | "failed" | "discarded";

export function countContact(result: ContactResult): void {
  count("app.contact.submissions", { result });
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
