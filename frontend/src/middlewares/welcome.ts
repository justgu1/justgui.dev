import type { MiddlewareHandler } from "astro";
import { SECURE_COOKIES } from "../config/env";

const WELCOME_COOKIE = "justgui_welcome";
const WELCOME_PENDING_COOKIE = "justgui_welcome_pending";
// identificador da medição própria, que não existe mais
const OLD_VISITOR_COOKIE = "justgui_vid";
const COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

function isStaticAsset(pathname: string): boolean {
  return (
    pathname.startsWith("/favicons") ||
    pathname.startsWith("/images") ||
    pathname.startsWith("/projects") ||
    pathname.startsWith("/cv") ||
    pathname.startsWith("/sitemap") ||
    pathname.endsWith(".xml") ||
    pathname === "/robots.txt" ||
    pathname === "/ready"
  );
}

export const WelcomeMiddleware: MiddlewareHandler = (context, next) => {
  const pathname = context.url.pathname;
  if (isStaticAsset(pathname)) return next();

  if (context.cookies.has(OLD_VISITOR_COOKIE)) {
    context.cookies.delete(OLD_VISITOR_COOKIE, { path: "/" });
  }

  const showWelcome =
    !pathname.startsWith("/api") && !context.cookies.get(WELCOME_COOKIE)?.value;
  context.locals.showWelcome = showWelcome;
  if (showWelcome) {
    context.cookies.set(WELCOME_PENDING_COOKIE, "1", {
      path: "/",
      maxAge: COOKIE_MAX_AGE,
      sameSite: "lax",
      secure: SECURE_COOKIES,
    });
  }
  return next();
};
