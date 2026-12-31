import {
  accessTokenRefreshMarginMilliseconds,
  shouldRefreshAccessToken,
} from "./refreshTiming";
import { expect, test } from "@playwright/test";

const now = new Date("2026-12-31T12:00:00Z");

test("keeps a token that is valid beyond the margin", () => {
  const expiresAt = new Date(
    now.getTime() + accessTokenRefreshMarginMilliseconds + 1000,
  );
  expect(shouldRefreshAccessToken(expiresAt, now)).toBe(false);
});

test("refreshes a token within the margin, an expired one, or one without an expiry", () => {
  expect(
    shouldRefreshAccessToken(new Date(now.getTime() + 60 * 1000), now),
  ).toBe(true);
  expect(shouldRefreshAccessToken(new Date(now.getTime() - 1000), now)).toBe(
    true,
  );
  expect(shouldRefreshAccessToken(undefined, now)).toBe(true);
});
