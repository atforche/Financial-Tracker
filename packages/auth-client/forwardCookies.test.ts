import { expect, test } from "@playwright/test";
import { applySetCookies } from "./forwardCookies";

test("adds and replaces the cookies a response sets", () => {
  expect(
    applySetCookies("a=1; token=old", [
      "token=new; Path=/; HttpOnly",
      "b=2; Path=/",
    ]),
  ).toBe("a=1; token=new; b=2");
});

test("removes the cookies a response deletes", () => {
  expect(
    applySetCookies("a=1; token=old; other=3", [
      "token=; Max-Age=0; Path=/",
      "other=; Expires=Thu, 01 Jan 1970 00:00:00 GMT",
    ]),
  ).toBe("a=1");
});

test("keeps values that contain an equals sign", () => {
  expect(applySetCookies(null, ["data=abc==; Path=/"])).toBe("data=abc==");
});
