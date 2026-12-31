import { expect, test } from "@playwright/test";
import { signIn } from "@/e2e/helpers";

test("an ended session signs in again through the hub and returns to its page", async ({
  page,
}) => {
  await signIn(page, "/accounts/workspace");

  const response = await page.request.get(
    "/session-expired?callbackUrl=%2Faccounts%2Fworkspace",
    { maxRedirects: 0 },
  );
  // An absolute location would carry the server's internal address, which browsers cannot reach.
  expect(response.status()).toBe(307);
  expect(response.headers()["location"]).toBe("/accounts/workspace");
  expect(
    (await page.context().cookies()).some((cookie) =>
      cookie.name.endsWith("session_token"),
    ),
  ).toBe(false);

  // The hub still has its own session, so signing in again needs no choice.
  await page.goto("/accounts/workspace");
  await expect(page).toHaveURL((url) => url.pathname === "/accounts/workspace");
});
