import { expect, test } from "@playwright/test";
import { sessionCookieName, setSessionToken, signIn } from "@/e2e/helpers";

/**
 * Encodes the provided value as base64url JSON.
 */
const encodeBase64Url = function (value: object): string {
  return Buffer.from(JSON.stringify(value)).toString("base64url");
};

/**
 * Creates an unsigned ID token that has already expired.
 */
const createExpiredIdToken = function (): string {
  const header = encodeBase64Url({ alg: "none", typ: "JWT" });
  const payload = encodeBase64Url({
    exp: Math.floor(Date.now() / 1000) - 60,
    sub: "expired-e2e-subject",
  });
  return `${header}.${payload}.test-signature`;
};

test("an expired provider token is rejected by the frontend session", async ({
  page,
}) => {
  await setSessionToken(page, createExpiredIdToken());

  await page.goto("/accounts/workspace");
  await expect(page).toHaveURL(/\/login\?callbackUrl=/u);
  await expect
    .poll(async () => {
      const cookies = await page.context().cookies();
      return cookies.some((cookie) => cookie.name === sessionCookieName);
    })
    .toBe(false);
});

test("a session the backend still accepts is sent back with a relative redirect", async ({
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
});
