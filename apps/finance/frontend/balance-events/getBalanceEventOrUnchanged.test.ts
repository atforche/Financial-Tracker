import { expect, test } from "@playwright/test";
import getBalanceEventOrUnchanged from "@/balance-events/getBalanceEventOrUnchanged";

test("shows the starting balance as unchanged until an event has balances", () => {
  const unchanged = {
    previousBalance: { postedBalance: 12.5 },
    newBalance: { postedBalance: 12.5 },
  };
  expect(getBalanceEventOrUnchanged(null, 12.5)).toEqual(unchanged);
  expect(
    getBalanceEventOrUnchanged(
      { previousBalance: null, newBalance: null },
      12.5,
    ),
  ).toEqual(unchanged);
});

test("keeps an event's own balances, and shows nothing without a starting balance", () => {
  const event = {
    previousBalance: { postedBalance: 10 },
    newBalance: { postedBalance: 7 },
  };
  expect(getBalanceEventOrUnchanged(event, 12.5)).toEqual(event);
  expect(getBalanceEventOrUnchanged(null, null)).toBeNull();
  expect(getBalanceEventOrUnchanged(null, undefined)).toBeNull();
});
