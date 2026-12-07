// Usa o `test` do Playwright, e não o de ./fixtures: os casos de erro da API
// geram "console error" no navegador, que lá derruba o teste.
import { expect, test, type Page } from "@playwright/test";

test.beforeEach(async ({ context }) => {
  await context.addInitScript(() => {
    localStorage.setItem("justgui.welcome.done", "1");
  });
  await context.addCookies([
    { name: "justgui_welcome", value: "1", url: "http://127.0.0.1:4321" },
  ]);
});

async function fillContact(page: Page, name: string) {
  await page.goto("/en/");
  await page.locator("#contact-form-name").fill(name);
  await page.locator("#contact-form-email").fill("hello@example.com");
  await page.locator("#contact-form-message").fill("Hello");
}

async function mockContact(page: Page, status: number, message?: string) {
  await page.route("**/api/contact", (route) =>
    route.fulfill({ status, json: message ? { message } : {} })
  );
}

const form = "#contact-form";
const notice = ".contact-form-notice";
const submit = ".contact-submit";

test("contact form rejects blank values without calling the API", async ({
  page,
}) => {
  let calls = 0;
  await page.route("**/api/contact", (route) => {
    calls += 1;
    return route.abort();
  });
  await fillContact(page, "   ");
  await page.locator(submit).click();
  await expect(page.locator(form)).toHaveAttribute("data-state", "error");
  await expect(page.locator(notice)).toHaveAttribute("role", "alert");
  expect(calls).toBe(0);
});

test("contact form shows success and resets the fields", async ({ page }) => {
  await mockContact(page, 200, "server says ok");
  await fillContact(page, "Guilherme");
  const label = await page.locator(submit).textContent();
  await page.locator(submit).click();
  await expect(page.locator(form)).toHaveAttribute("data-state", "success");
  await expect(page.locator(notice)).toHaveText("server says ok");
  await expect(page.locator(notice)).toHaveAttribute("role", "status");
  await expect(page.locator("#contact-form-name")).toHaveValue("");
  await expect(page.locator("p[data-message-counter]")).toContainText("0 /");
  await expect(page.locator(submit)).toBeEnabled();
  await expect(page.locator(submit)).toHaveText(label ?? "");
});

for (const [title, status, message] of [
  ["server message", 400, "server says no"],
  ["default message", 500, undefined],
] as const) {
  test(`contact form keeps values on error with ${title}`, async ({ page }) => {
    await mockContact(page, status, message);
    await fillContact(page, "Guilherme");
    await page.locator(submit).click();
    await expect(page.locator(form)).toHaveAttribute("data-state", "error");
    const fallback = await page.locator(form).getAttribute("data-error");
    await expect(page.locator(notice)).toHaveText(message ?? fallback ?? "");
    await expect(page.locator("#contact-form-name")).toHaveValue("Guilherme");
    await expect(page.locator(submit)).toBeEnabled();
  });
}

test("contact form recovers when the network fails", async ({ page }) => {
  await page.route("**/api/contact", (route) => route.abort());
  await fillContact(page, "Guilherme");
  await page.locator(submit).click();
  await expect(page.locator(form)).toHaveAttribute("data-state", "error");
  await expect(page.locator(submit)).toBeEnabled();
});

function focusIsInside(page: Page, selector: string) {
  return page.evaluate(
    (s) => !!document.querySelector(s)?.contains(document.activeElement),
    selector
  );
}

async function expectTabStaysInside(page: Page, selector: string) {
  for (const key of ["Tab", "Shift+Tab"]) {
    for (let i = 0; i < 25; i += 1) {
      await page.keyboard.press(key);
      expect(await focusIsInside(page, selector), `${key} #${i}`).toBe(true);
    }
  }
}

test("mobile menu keeps Tab inside while open", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/en/");
  await page.locator("[data-menu-toggle]").click();
  await expect.poll(() => focusIsInside(page, "#primary-nav")).toBe(true);
  await expectTabStaysInside(page, "#primary-nav");
});

test("accessibility panel keeps Tab inside while open", async ({ page }) => {
  await page.goto("/en/");
  await page.getByRole("button", { name: /accessibility settings/i }).click();
  await expect(page.locator("#accessibility-panel")).toBeVisible();
  await expect
    .poll(() => focusIsInside(page, "#accessibility-panel"))
    .toBe(true);
  await expectTabStaysInside(page, "#accessibility-panel");
});

test("contact form trap stays out of the keyboard and screen readers", async ({
  page,
}) => {
  await page.goto("/pt/");
  const trap = page.locator('#contact-form input[name="hp_ref"]');
  await expect(trap).toHaveAttribute("tabindex", "-1");
  await expect(trap).not.toBeInViewport();
  await expect(page.getByRole("form").getByRole("textbox")).toHaveCount(3);
});
