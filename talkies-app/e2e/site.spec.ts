import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const PAGES = ["/", "/films", "/films/dune-part-three", "/halls", "/halls/prasads-pcx", "/halls/hyd-inox-odeon-s8", "/community", "/how-it-works"];

async function noSideScroll(page: Page) {
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(wide, "page scrolls sideways").toBeLessThanOrEqual(0);
}

for (const width of [320, 1280]) {
  test.describe(`at ${width}px`, () => {
    test.use({ viewport: { width, height: 900 } });

    for (const path of PAGES) {
      test(`${path} fits and passes axe WCAG 2.2 AA`, async ({ page }) => {
        await page.goto(path);
        await expect(page.locator("h1")).toBeVisible();
        await noSideScroll(page);
        const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
        expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
      });
    }
  });
}

test("the hero draws PCX twice, both Allu heights, and leaves Odeon undrawn", async ({ page }) => {
  await page.goto("/");
  const scale = page.getByRole("region", { name: "Dune screens drawn to scale" });
  await expect(scale.getByRole("img", { name: /PCX.*98\.6 ft/ })).toBeVisible();
  await expect(scale.getByRole("img", { name: /PCX.*101\.6 ft/ })).toBeVisible();
  await expect(scale.getByRole("img", { name: /ALLU.*× 40 ft wall/ })).toBeVisible();
  await expect(scale.getByRole("img", { name: /ALLU.*× 40\.5 ft wall/ })).toBeVisible();
  await expect(scale.getByRole("img", { name: /Odeon.*width unverified/ })).toBeVisible();
  await expect(page.getByText(/IMAX/).filter({ hasText: /PCX/ })).toHaveCount(0);
});

test("the archive shows one poster per film and filters by search", async ({ page }) => {
  await page.goto("/films");
  await expect(page.locator(".poster-grid > li")).toHaveCount(100);
  await page.getByLabel("Search films, halls or formats").fill("dune");
  await expect(page.locator(".poster-grid > li")).toHaveCount(3);
  await page.getByLabel("Only #ECEOApproved films").check();
  await expect(page.locator(".poster-grid > li")).toHaveCount(3);
});

test("a film page fans out redrawn stubs with evidence and separate verdicts", async ({ page }) => {
  await page.goto("/films/dune-part-three");
  await expect(page.locator(".stub")).toHaveCount(9);
  await expect(page.getByText("#ECEOApproved · 9×")).toBeVisible();
  await expect(page.locator(".stub").first().getByText("Picture")).toBeVisible();
  await expect(page.locator(".stub").first().getByText("Sound")).toBeVisible();
});

test("community features say plainly that they are offline", async ({ page }) => {
  for (const path of ["/community", "/films/dune-part-three", "/halls/prasads-pcx"]) {
    await page.goto(path);
    await expect(page.getByText("The community database is not connected yet").first()).toBeVisible();
  }
});

test("keyboard users can skip to content and see focus", async ({ page }) => {
  await page.goto("/");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Skip to content" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#main$/);
});

test("reduced motion turns off transitions", async ({ browser }) => {
  const context = await browser.newContext({ reducedMotion: "reduce" });
  const page = await context.newPage();
  await page.goto("/");
  const duration = await page.evaluate(() => getComputedStyle(document.querySelector(".button")!).transitionDuration);
  expect(["0s", "1e-06s"]).toContain(duration);
  await context.close();
});
