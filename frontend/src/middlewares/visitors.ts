import type { MiddlewareHandler } from "astro";
import { randomUUID } from "node:crypto";
import { SECURE_COOKIES } from "../config/env";
import { pathLang } from "../utils/localePath";
import { ANALYTICS_CONSENT_COOKIE } from "../utils/consent";
import { isSearchEngineBot } from "../utils/searchEngineBot";
import { hashIp, resolveClientIp } from "../server/db/ipHash";
import { countPageView } from "../server/db/repositories/pageViews";
import { ensureVisitor } from "../server/db/repositories/visitors";

const VISITOR_COOKIE = "justgui_vid";
const WELCOME_COOKIE = "justgui_welcome";
const WELCOME_PENDING_COOKIE = "justgui_welcome_pending";
const COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

type Context = Parameters<MiddlewareHandler>[0];

function isStaticAsset(pathname: string): boolean {
  return (
    pathname.startsWith("/favicons") ||
    pathname.startsWith("/images") ||
    pathname.startsWith("/projects") ||
    pathname.startsWith("/cv") ||
    pathname.startsWith("/sitemap") ||
    pathname.endsWith(".xml") ||
    pathname === "/robots.txt"
  );
}

const cookieOptions = {
  path: "/",
  maxAge: COOKIE_MAX_AGE,
  sameSite: "lax",
  secure: SECURE_COOKIES,
} as const;

/** Só quem aceitou analytics ganha identificador. */
function resolveVisitorId(context: Context): string | undefined {
  const current = context.cookies.get(VISITOR_COOKIE)?.value;
  if (context.cookies.get(ANALYTICS_CONSENT_COOKIE)?.value !== "1") {
    if (current) context.cookies.delete(VISITOR_COOKIE, { path: "/" });
    return undefined;
  }
  if (current) return current;
  const created = randomUUID();
  context.cookies.set(VISITOR_COOKIE, created, {
    ...cookieOptions,
    httpOnly: true,
  });
  return created;
}

/** Falha de banco nunca derruba a página. */
async function safely(
  label: string,
  write: () => Promise<unknown>
): Promise<void> {
  try {
    await write();
  } catch (error) {
    console.error(`[db] ${label} failed:`, (error as Error).message);
  }
}

function recordVisitor(
  context: Context,
  visitorId: string,
  skipVisit: boolean
): Promise<void> {
  return safely("visitor tracking", async () => {
    const ip = resolveClientIp(
      context.clientAddress,
      context.request.headers.get("x-forwarded-for")
    );
    await ensureVisitor({
      visitorId,
      ipHash: hashIp(ip),
      userAgent: context.request.headers.get("user-agent"),
      acceptLanguage: context.request.headers.get("accept-language"),
      path: context.url.pathname,
      lang: pathLang(context.url.pathname),
      skipVisit,
    });
  });
}

function isCountablePageView(context: Context, response: Response): boolean {
  return (
    context.request.method === "GET" &&
    response.status === 200 &&
    !isSearchEngineBot(context.request.headers.get("user-agent"))
  );
}

export const VisitorsMiddleware: MiddlewareHandler = async (context, next) => {
  const pathname = context.url.pathname;
  if (isStaticAsset(pathname)) {
    return next();
  }

  const visitorId = resolveVisitorId(context);
  context.locals.visitorId = visitorId;

  const isApi = pathname.startsWith("/api");
  const showWelcome = !isApi && !context.cookies.get(WELCOME_COOKIE)?.value;
  context.locals.showWelcome = showWelcome;
  if (showWelcome) {
    context.cookies.set(WELCOME_PENDING_COOKIE, "1", cookieOptions);
  }

  if (isApi) {
    // as rotas gravam linhas ligadas ao visitante, então ele precisa existir antes
    if (visitorId) await recordVisitor(context, visitorId, true);
    return next();
  }

  const response = await next();
  const lang = pathLang(pathname);
  if (lang && isCountablePageView(context, response)) {
    const path = pathname.replace(/\/+$/, "");
    // a página não espera a gravação
    void safely("page view count", () => countPageView({ path, lang }));
    if (visitorId) void recordVisitor(context, visitorId, false);
  }
  return response;
};
