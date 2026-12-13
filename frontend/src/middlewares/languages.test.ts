import { describe, expect, it, vi } from "vitest";
import { LanguagesMiddleware } from "./languages";

const LANG_COOKIE = "justgui_lang";

function createContext(options: {
  pathname: string;
  search?: string;
  acceptLanguage?: string;
  cookieLang?: string;
}) {
  const search = options.search ?? "";
  const url = new URL(`http://localhost:4321${options.pathname}${search}`);
  const cookieStore = new Map<string, string>();
  if (options.cookieLang) {
    cookieStore.set(LANG_COOKIE, options.cookieLang);
  }

  const headers = new Headers();
  if (options.acceptLanguage) {
    headers.set("Accept-Language", options.acceptLanguage);
  }

  const redirect = vi.fn((location: string, status = 302) => {
    return new Response(null, { status, headers: { Location: location } });
  });

  const context = {
    url,
    request: new Request(url, { headers }),
    cookies: {
      get: (name: string) => {
        const value = cookieStore.get(name);
        return value !== undefined ? { value } : undefined;
      },
      set: (name: string, value: string) => {
        cookieStore.set(name, value);
      },
    },
    redirect,
  };

  return { context, redirect, cookieStore };
}

describe("LanguagesMiddleware", () => {
  it("redirects / to negotiated pt", async () => {
    const { context, redirect } = createContext({
      pathname: "/",
      acceptLanguage: "pt-BR,pt;q=0.9",
    });
    const next = vi.fn();

    await LanguagesMiddleware(context as never, next);

    expect(redirect).toHaveBeenCalledWith("/pt", 302);
    expect(next).not.toHaveBeenCalled();
  });

  it.each(["/en", "/pt"])(
    "serve %s sem negociar nem gravar cookie",
    async (pathname) => {
      const { context, redirect, cookieStore } = createContext({
        pathname,
        acceptLanguage: "es-ES,es;q=0.9",
      });
      const next = vi.fn();

      await LanguagesMiddleware(context as never, next);

      expect(redirect).not.toHaveBeenCalled();
      expect(next).toHaveBeenCalled();
      expect(cookieStore.size).toBe(0);
    }
  );

  it("redirects / to the language chosen before", async () => {
    const { context, redirect } = createContext({
      pathname: "/",
      acceptLanguage: "pt-BR,pt;q=0.9",
      cookieLang: "es",
    });

    await LanguagesMiddleware(context as never, vi.fn());

    expect(redirect).toHaveBeenCalledWith("/es", 302);
  });

  it("strips legacy setLang query without changing path", async () => {
    const { context, redirect } = createContext({
      pathname: "/es",
      search: "?setLang=es",
    });
    const next = vi.fn();

    await LanguagesMiddleware(context as never, next);

    expect(redirect).toHaveBeenCalledWith("/es", 302);
    expect(next).not.toHaveBeenCalled();
  });
});
