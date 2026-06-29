import { expect, test } from "@playwright/test";
import docs from "../apps/commercial-web/content/docs.json";

test("documentation index is populated", async ({ page }) => {
  await page.goto("/docs");
  await expect(page.getByRole("heading", { name: "SearchWeave documentation" })).toBeVisible();
  expect(await page.locator("a[href^='/docs/']").count()).toBeGreaterThan(20);
});

for (const doc of docs) {
  test(`docs/${doc.slug} is not blank`, async ({ page }) => {
    const response = await page.goto(`/docs/${doc.slug}`);
    expect(response?.ok()).toBeTruthy();
    await expect(page.getByRole("heading", { level: 1, name: doc.title })).toBeVisible();
    const articleText = await page.locator("article").innerText();
    expect(articleText.length).toBeGreaterThan(180);
    await expect(page.locator("text=Application error")).toHaveCount(0);
  });
}

test("unknown documentation route shows useful recovery", async ({ page }) => {
  const response = await page.goto("/docs/not/a/real/page");
  expect(response?.status()).toBe(404);
  await expect(page.getByText("This guide does not exist.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Open documentation" })).toBeVisible();
});
