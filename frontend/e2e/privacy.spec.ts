import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "./fixtures";

const cookieNames = async (
  context: import("@playwright/test").BrowserContext
) => (await context.cookies()).map((cookie) => cookie.name);

for (const lang of ["en", "pt", "es"]) {
  test(`privacy page is linked and accessible in ${lang}`, async ({ page }) => {
    await page.goto(`/${lang}`);
    await page.locator("footer a.footer-privacy").click();
    await expect(page).toHaveURL(new RegExp(`/${lang}/privacy$`));
    await expect(page.locator("h1")).toHaveCount(1);
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa"])
      .analyze();
    expect(results.violations).toEqual([]);
  });
}

test("analytics choice sets only the consent cookie", async ({
  page,
  context,
}) => {
  await page.goto("/en/privacy");

  await page.locator('[data-choice="accept"]').click();
  await expect(page.locator("[data-choice-status]")).not.toBeEmpty();
  expect(await cookieNames(context)).toContain("justgui_analytics_consent");
  expect(await cookieNames(context)).not.toContain("justgui_vid");

  await page.locator('[data-choice="essential"]').click();
  await expect(page.locator("[data-choice-status]")).toContainText("off");
  expect(await cookieNames(context)).not.toContain("justgui_analytics_consent");
});

test("the old visitor identifier is removed", async ({ page, context }) => {
  await context.addCookies([
    { name: "justgui_vid", value: "old", url: "http://127.0.0.1:4321" },
  ]);
  await page.goto("/en");
  await expect.poll(() => cookieNames(context)).not.toContain("justgui_vid");
});
