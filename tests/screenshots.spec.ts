import { test } from "@playwright/test";

test("capture stable marketing and docs references", async ({ page }) => {
  await page.goto("/");
  await page.screenshot({ path: "artifacts/screenshots/home.png", fullPage: true });

  await page.goto("/product");
  await page.screenshot({ path: "artifacts/screenshots/product.png", fullPage: true });

  await page.goto("/docs/cloudflare/connect-account");
  await page.screenshot({ path: "artifacts/screenshots/docs-cloudflare.png", fullPage: true });
});
