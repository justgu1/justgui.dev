import { defineConfig, devices } from "@playwright/test";

// e2e contra a homologação publicada, atrás do Cloudflare Access.
// O CI passa o endereço e as credenciais do token de serviço.
const baseURL = process.env.HOMOLOG_URL ?? "https://homolog.justgui.dev";

export const accessHeaders = (): Record<string, string> => {
  const id = process.env.CF_ACCESS_CLIENT_ID;
  const secret = process.env.CF_ACCESS_CLIENT_SECRET;
  return id && secret
    ? { "CF-Access-Client-Id": id, "CF-Access-Client-Secret": secret }
    : {};
};

export default defineConfig({
  testDir: "./e2e-homolog",
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL,
    extraHTTPHeaders: accessHeaders(),
    trace: "on-first-retry",
  },
  projects: [{ name: "homolog", use: { ...devices["Desktop Chrome"] } }],
});
