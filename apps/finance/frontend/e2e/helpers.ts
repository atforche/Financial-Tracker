import { type Page, expect } from "@playwright/test";
import createClient, { type Client } from "openapi-fetch";
import { createHash, randomBytes } from "node:crypto";
import type { paths } from "@/framework/data/api";

/**
 * The hub that the app under test signs in through, and the app's client secret there.
 */
const hubUrl = process.env["E2E_HUB_URL"] ?? "http://localhost:8082/";
const hubClientSecret =
  process.env["E2E_HUB_CLIENT_SECRET"] ?? "local-development-secret";

/**
 * The hub's development administrator, which also has the standard role in the Financial Tracker.
 */
const administratorSubject =
  process.env["E2E_ADMINISTRATOR_SUBJECT"] ?? "local-developer";

/**
 * The hub's development user without administrator access. Requests are limited per user, so tests that don't need
 * an administrator use this one.
 */
const standardSubject = process.env["E2E_STANDARD_SUBJECT"] ?? "local-standard";

/**
 * The users that the transaction tests take turns with, because one would make more requests than its limit.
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
 * Signs in through the hub's development sign-in page as one of its development users, starting from a page of the
 * app, and waits to be back on that page.
 */
const signInAs = async function (
  page: Page,
  subject: string,
  path = "/",
): Promise<void> {
  await page.goto(path);
  await expect(page).toHaveURL((url) =>
    url.pathname.endsWith("/development/sign-in"),
  );
  await page.locator(`button[name="subject"][value="${subject}"]`).click();
  await expect(page).toHaveURL((url) => url.pathname === path.split("?")[0]);
};

/**
 * Opens a page that requires signing in, and signs in as the administrator through the hub.
 */
const signIn = async function (page: Page, path: string): Promise<void> {
  await signInAs(page, administratorSubject, path);
  await waitUntilInteractive(page);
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
 * Returns the cookies a response sets, as a request's `Cookie` header would carry them.
 */
const readCookies = function (
  response: Response,
  cookies: Map<string, string>,
): string {
  for (const cookie of response.headers.getSetCookie()) {
    const [pair = ""] = cookie.split(";");
    const separator = pair.indexOf("=");
    cookies.set(pair.slice(0, separator), pair.slice(separator + 1));
  }
  return [...cookies].map(([name, value]) => `${name}=${value}`).join("; ");
};

/**
 * Gets a hub access token for the Financial Tracker as a development user, the way the app does: by the code flow,
 * signing in on the hub's development page.
 */
const getAccessToken = async function (subject: string): Promise<string> {
  const callback = new URL(
    "api/auth/callback/hub",
    process.env["E2E_BASE_URL"] ?? "http://localhost:3001/",
  ).toString();
  const verifier = randomBytes(48).toString("base64url");
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  const authorize = new URL("connect/authorize", hubUrl);
  authorize.search = new URLSearchParams({
    // eslint-disable-next-line camelcase -- OpenID Connect's parameter names.
    client_id: "finance",
    // eslint-disable-next-line camelcase -- OpenID Connect's parameter names.
    code_challenge: challenge,
    // eslint-disable-next-line camelcase -- OpenID Connect's parameter names.
    code_challenge_method: "S256",
    // eslint-disable-next-line camelcase -- OpenID Connect's parameter names.
    redirect_uri: callback,
    // eslint-disable-next-line camelcase -- OpenID Connect's parameter names.
    response_type: "code",
    scope: "openid finance",
  }).toString();
  const cookies = new Map<string, string>();
  const toSignIn = await fetch(authorize, { redirect: "manual" });
  const signInPage = new URL(toSignIn.headers.get("location") ?? "", hubUrl);
  const returnUrl = signInPage.searchParams.get("ReturnUrl") ?? "";
  const signedIn = await fetch(new URL("development/sign-in", hubUrl), {
    method: "POST",
    redirect: "manual",
    body: new URLSearchParams({ subject, returnUrl }),
  });
  const toApp = await fetch(
    new URL(signedIn.headers.get("location") ?? "", hubUrl),
    { redirect: "manual", headers: { cookie: readCookies(signedIn, cookies) } },
  );
  const code = new URL(toApp.headers.get("location") ?? "").searchParams.get(
    "code",
  );
  if (code === null) {
    throw new Error(`The hub did not sign in ${subject}.`);
  }
  const token = await fetch(new URL("connect/token", hubUrl), {
    method: "POST",
    body: new URLSearchParams({
      // eslint-disable-next-line camelcase -- OpenID Connect's parameter names.
      client_id: "finance",
      // eslint-disable-next-line camelcase -- OpenID Connect's parameter names.
      client_secret: hubClientSecret,
      code,
      // eslint-disable-next-line camelcase -- OpenID Connect's parameter names.
      code_verifier: verifier,
      // eslint-disable-next-line camelcase -- OpenID Connect's parameter names.
      grant_type: "authorization_code",
      // eslint-disable-next-line camelcase -- OpenID Connect's parameter names.
      redirect_uri: callback,
    }),
  });
  const body: unknown = await token.json();
  const accessToken: unknown =
    typeof body === "object" && body !== null
      ? Reflect.get(body, "access_token")
      : null;
  if (typeof accessToken !== "string") {
    throw new Error(`The hub issued no access token for ${subject}.`);
  }
  return accessToken;
};

/**
 * Creates an API client that acts as one of the hub's development users. Its token is fetched on first use, and
 * lasts longer than a test run.
 */
const createTestApiClient = function (subject: string): Client<paths> {
  let accessToken: Promise<string> | null = null;
  const client = createClient<paths>({
    baseUrl: process.env["E2E_API_URL"] ?? "http://127.0.0.1:8081",
  });
  client.use({
    async onRequest({ request }) {
      accessToken ??= getAccessToken(subject);
      request.headers.set("Authorization", `Bearer ${await accessToken}`);
      return request;
    },
  });
  return client;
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
  signIn,
  signInAs,
  standardSubject,
  transactionSubjects,
  unwrap,
  waitUntilInteractive,
};
