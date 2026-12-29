import { type Page, expect } from "@playwright/test";
import createClient, { type Client } from "openapi-fetch";
import type { paths } from "@/framework/data/api";

const sessionCookieName = "authjs.session-token";

/**
 * The seeded administrator, which the login page's development button signs in as.
 */
const administratorSubject =
  process.env["E2E_ADMINISTRATOR_SUBJECT"] ?? "local-developer";

/**
 * The seeded user without administrator access. Requests are limited per user, so tests that don't need an administrator
 * use this one.
 */
const standardSubject = process.env["E2E_STANDARD_SUBJECT"] ?? "local-standard";

/**
 * The seeded users that the transaction tests take turns with, because one would make more requests than its limit.
 */
const transactionSubjects = process.env["E2E_TRANSACTION_SUBJECTS"]?.split(
  ",",
) ?? [standardSubject, administratorSubject];

/**
 * Waits until the page's buttons respond. The server draws them shortly before they do, and a test is fast enough to
 * click too early.
 */
const waitUntilInteractive = async function (page: Page): Promise<void> {
  await expect
    .poll(async () =>
      page
        .getByRole("main")
        .locator("button")
        .evaluateAll((buttons) =>
          buttons.every((button) =>
            // React adds this to each element that it has taken over
            Object.keys(button).some((key) => key.startsWith("__reactProps")),
          ),
        ),
    )
    .toBe(true);
};

/**
 * Opens a page that requires signing in, and signs in as the administrator through the login page.
 */
const signIn = async function (page: Page, path: string): Promise<void> {
  await page.goto(path);
  await expect(page).toHaveURL(/\/login\?callbackUrl=/u);
  await page.getByRole("button", { name: "Continue as Administrator" }).click();
  await expect(page).toHaveURL((url) => url.pathname === path);
  await waitUntilInteractive(page);
};

/**
 * Gives the browser a session that holds the provider token, without going through the login page.
 */
const setSessionToken = async function (
  page: Page,
  idToken: string,
): Promise<void> {
  const secret = process.env["E2E_AUTH_SECRET"];
  if (typeof secret !== "string" || secret === "") {
    throw new Error(
      "E2E_AUTH_SECRET must be the AUTH_SECRET of the application under test.",
    );
  }
  await page.goto("/login");
  const { encode } = await import("next-auth/jwt");
  await page.context().addCookies([
    {
      httpOnly: true,
      name: sessionCookieName,
      sameSite: "Lax",
      url: new URL(page.url()).origin,
      value: await encode({
        secret,
        salt: sessionCookieName,
        token: { idToken, name: "Test user" },
      }),
    },
  ]);
};

/**
 * Signs in as one of the seeded users, most of which the login page doesn't offer.
 */
const signInAs = async function (page: Page, subject: string): Promise<void> {
  await setSessionToken(page, `development:${subject}`);
};

/**
 * Opens a page as the signed-in user, expecting it to load instead of the login page or an error.
 */
const openPage = async function (page: Page, path: string): Promise<void> {
  await page.goto(path);
  const [pathname] = path.split("?");
  await expect(page).toHaveURL((url) => url.pathname === pathname);
  await expect(
    page.getByRole("main").locator(".MuiTypography-h4").first(),
  ).toBeVisible();
  await expect(page.getByText("Unable to load this page")).toHaveCount(0);
  await waitUntilInteractive(page);
};

/**
 * Creates an API client that acts as one of the seeded users.
 */
const createTestApiClient = function (subject: string): Client<paths> {
  return createClient<paths>({
    baseUrl: process.env["E2E_API_URL"] ?? "http://127.0.0.1:8081",
    headers: { Authorization: `Bearer development:${subject}` },
  });
};

/**
 * Gets the body of a successful API response.
 */
const unwrap = function <Data>({
  data,
  error,
  response,
}: {
  data?: Data;
  error?: unknown;
  response: Response;
}): NonNullable<Data> {
  if (data === undefined || data === null) {
    throw new Error(
      `The API responded with ${response.status}: ${JSON.stringify(error)}`,
    );
  }
  return data;
};

export {
  administratorSubject,
  createTestApiClient,
  openPage,
  sessionCookieName,
  setSessionToken,
  signIn,
  signInAs,
  standardSubject,
  transactionSubjects,
  unwrap,
  waitUntilInteractive,
};
