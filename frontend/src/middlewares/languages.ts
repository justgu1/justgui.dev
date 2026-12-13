import type { MiddlewareHandler } from "astro";
import { SUPPORTED_LANGS, type SupportedLang } from "../config/seo";
import { pathLang } from "../utils/localePath";
import { negotiateLocale } from "../utils/negotiateLocale";

const LANG_COOKIE = "justgui_lang";

type AstroContext = Parameters<MiddlewareHandler>[0];

function redirect302(context: AstroContext, location: string) {
  return context.redirect(location, 302);
}

function isIgnoredPath(pathname: string): boolean {
  return (
    pathname.startsWith("/favicons") ||
    pathname.startsWith("/images") ||
    pathname.startsWith("/api") ||
    pathname.startsWith("/cv/") ||
    pathname.startsWith("/sitemap") ||
    pathname.endsWith(".xml") ||
    pathname === "/robots.txt" ||
    pathname === "/version" ||
    pathname === "/ready"
  );
}

function readCookieLang(context: AstroContext): SupportedLang | null {
  const cookieValue = context.cookies.get(LANG_COOKIE)?.value;
  if (cookieValue && SUPPORTED_LANGS.includes(cookieValue as SupportedLang)) {
    return cookieValue as SupportedLang;
  }
  return null;
}

function stripLegacySetLangQuery(
  context: AstroContext
): ReturnType<typeof redirect302> | undefined {
  if (!context.url.searchParams.has("setLang")) {
    return undefined;
  }
  const cleanUrl = new URL(context.url);
  cleanUrl.searchParams.delete("setLang");
  const destination = `${cleanUrl.pathname}${cleanUrl.search}`;
  const current = `${context.url.pathname}${context.url.search}`;
  if (destination !== current) {
    return redirect302(context, destination);
  }
  return undefined;
}

/** Só o endereço sem idioma negocia; `/pt` e `/en` são iguais para todos, e por isso cacheáveis. */
export const LanguagesMiddleware: MiddlewareHandler = async (context, next) => {
  const pathname = context.url.pathname;

  if (isIgnoredPath(pathname)) {
    return next();
  }

  const legacyRedirect = stripLegacySetLangQuery(context);
  if (legacyRedirect) {
    return legacyRedirect;
  }

  if (pathLang(pathname)) {
    return next();
  }

  const target =
    readCookieLang(context) ??
    negotiateLocale(context.request.headers.get("accept-language"));
  return redirect302(context, `/${target}`);
};
