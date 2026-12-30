import { expect, test } from "@playwright/test";
import { signIn } from "@/e2e/helpers";

test("expanding a navigation group doesn't leave the page until a link is chosen", async ({
  page,
}) => {
  await signIn(page, "/");
  await page.getByLabel("Open navigation").click();
  await page
    .getByRole("button", { name: "Accounts", exact: true })
    .last()
    .click();
  const trendsLink = page
    .getByRole("link", { name: "Trends", exact: true })
    .last();
  await expect(trendsLink).toBeVisible();
  await expect(page).toHaveURL((url) => url.pathname === "/");

  await trendsLink.click();
  await expect(page).toHaveURL((url) => url.pathname === "/accounts/trends");
});
