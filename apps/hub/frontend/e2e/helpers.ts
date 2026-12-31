import { type Page, expect } from "@playwright/test";

/**
 * The development identities the identity service offers in place of Google.
 */
const subjects = {
  administrator: "local-developer",
  member: "local-standard",
} as const;

/**
 * Signs in through the identity service's development page as one of its development identities, and opens a page.
 */
const signInAs = async function (
  page: Page,
  subject: string,
  path = "/",
): Promise<void> {
  await page.goto(path);
  await page.locator(`button[name="subject"][value="${subject}"]`).click();
  await expect(page).toHaveURL((url) => url.pathname === path);
};

export { signInAs, subjects };
