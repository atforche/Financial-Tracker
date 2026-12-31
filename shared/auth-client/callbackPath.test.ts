import { expect, test } from "@playwright/test";
import { getCallbackPath } from "./callbackPath";

const appUrl = "https://finance.example.test/";

test("a path on the app is kept with its query and fragment", () => {
  expect(getCallbackPath("/accounts?page=2#top", appUrl)).toBe(
    "/accounts?page=2#top",
  );
  expect(getCallbackPath("https://finance.example.test/funds", appUrl)).toBe(
    "/funds",
  );
});

test("anything that leaves the app returns to the home page", () => {
  for (const callback of [
    "https://elsewhere.example.test/",
    "//elsewhere.example.test/",
    "/\t/elsewhere.example.test/",
    // eslint-disable-next-line no-script-url -- The test checks that a script URL is refused.
    "javascript:alert(1)",
    "",
    null,
    undefined,
  ]) {
    expect(getCallbackPath(callback, appUrl)).toBe("/");
  }
});

test("repeated leading slashes are collapsed", () => {
  expect(getCallbackPath("/\\/elsewhere", appUrl)).not.toMatch(/^\/\//u);
});
