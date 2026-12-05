import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "./fixtures";

const hasVisitorId = async (
  context: import("@playwright/test").BrowserContext
) => (await context.cookies()).some((cookie) => cookie.name === "justgui_vid");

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

test("visitor id exists only after accepting analytics", async ({
  page,
  context,
}) => {
  await page.goto("/en/privacy");
  expect(await hasVisitorId(context)).toBe(false);

  await page.locator('[data-choice="accept"]').click();
  await expect(page.locator("[data-choice-status]")).not.toBeEmpty();
  expect(await hasVisitorId(context)).toBe(true);

  await page.locator('[data-choice="essential"]').click();
  await expect(page.locator("[data-choice-status]")).toContainText("off");
  expect(await hasVisitorId(context)).toBe(false);
});
