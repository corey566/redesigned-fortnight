import { expect, test } from "@playwright/test";

const publicPages = [
  "/",
  "/product",
  "/features",
  "/pricing",
  "/security",
  "/contact",
  "/changelog",
  "/status",
];

for (const path of publicPages) {
  test(`${path} renders meaningful content`, async ({ page }) => {
    const response = await page.goto(path);
    expect(response?.ok()).toBeTruthy();
    await expect(page.locator("h1")).toBeVisible();
    expect((await page.locator("body").innerText()).trim().length).toBeGreaterThan(250);
    await expect(page.locator("text=Application error")).toHaveCount(0);
  });
}

test("marketing navigation has no broken public links", async ({ page, request }) => {
  await page.goto("/");
  const links = await page.locator("a[href^='/']").evaluateAll((elements) =>
    [...new Set(elements.map((element) => (element as HTMLAnchorElement).getAttribute("href") ?? ""))],
  );

  for (const href of links.filter((value) => value && !value.startsWith("/portal/"))) {
    const response = await request.get(href);
    expect(response.status(), `${href} returned ${response.status()}`).toBeLessThan(400);
  }
});
