import { defineMiddleware, sequence } from "astro:middleware";
import { LanguagesMiddleware } from "./middlewares/languages";
import { WelcomeMiddleware } from "./middlewares/welcome";

export const onRequest = defineMiddleware(
  sequence(WelcomeMiddleware, LanguagesMiddleware)
);
