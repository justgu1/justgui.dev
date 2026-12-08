import { defineMiddleware, sequence } from "astro:middleware";
import { LanguagesMiddleware } from "./middlewares/languages";
import { TelemetryMiddleware } from "./middlewares/telemetry";
import { WelcomeMiddleware } from "./middlewares/welcome";

export const onRequest = defineMiddleware(
  sequence(TelemetryMiddleware, WelcomeMiddleware, LanguagesMiddleware)
);
