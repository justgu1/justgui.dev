import { defineMiddleware, sequence } from "astro:middleware";
import { LanguagesMiddleware } from "./middlewares/languages";
import { TelemetryMiddleware } from "./middlewares/telemetry";

export const onRequest = defineMiddleware(
  sequence(TelemetryMiddleware, LanguagesMiddleware)
);
