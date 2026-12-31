import { expect, test } from "@playwright/test";
import { signIn } from "@/e2e/helpers";

test("the browser creates a safe authenticated session and onboards an account", async ({
  page,
}) => {
  await signIn(page, "/accounts/workspace");
  const onboardAccountLink = page.getByRole("link", {
    name: "Onboard Account",
  });
  await expect(onboardAccountLink).toBeVisible();

  // The browser can read its session, but none of the hub's tokens.
  const session: string = await page.evaluate(async () => {
    const response = await fetch("/api/auth/get-session");
    if (!response.ok) {
      throw new Error("The authenticated browser could not read its session.");
    }
    return response.text();
  });
  expect(JSON.parse(session)).not.toBeNull();
  expect(session).not.toMatch(/accessToken|refreshToken|idToken/u);

  await onboardAccountLink.click();
  await expect(page).toHaveURL(/\/accounts\/workspace\/onboard$/u);
  await page.getByRole("textbox", { name: "Name" }).fill("E2E checking");
  await page.getByRole("combobox", { name: "Type" }).click();
  await page.getByRole("option", { name: "Standard" }).click();
  await page.getByRole("textbox", { name: "Starting Balance" }).fill("125.50");
  await page.getByRole("button", { name: "Onboard Account" }).click();

  // Institutions start collapsed; the open one is kept in the URL, so it stays open across a reload
  await expect(page).toHaveURL(/\/accounts\/workspace$/u);
  await page
    .getByRole("button", { name: /^No Financial Institution/u })
    .click();
  await expect(page.getByText("E2E checking", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText("E2E checking", { exact: true })).toBeVisible();
});
