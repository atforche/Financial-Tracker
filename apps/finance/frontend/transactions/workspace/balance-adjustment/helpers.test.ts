import {
  buildCreateRequest,
  buildUpdateRequest,
  getChange,
} from "@/transactions/workspace/balance-adjustment/helpers";
import { expect, test } from "@playwright/test";
import type { AccountingPeriod } from "@/accounting-periods/types";
import dayjs from "dayjs";

const july: AccountingPeriod = {
  id: "july",
  year: 2026,
  month: 7,
  name: "July 2026",
  isOpen: true,
};
const date = dayjs("2026-07-05");

test("changes the posted balance to the institution's balance", () => {
  expect(getChange(100.3, 100.1)).toBe(0.2);
  expect(getChange(90, 100)).toBe(-10);
  expect(getChange(null, 100)).toBeNull();
  expect(getChange(100, null)).toBeNull();
});

test("creates a request, going by the default date when none is entered", () => {
  expect(
    buildCreateRequest(july, null, date, "Note", "brokerage", -10),
  ).toEqual({
    type: "BalanceAdjustment",
    accountingPeriodId: "july",
    date: "2026-07-05",
    note: "Note",
    amount: -10,
    accountId: "brokerage",
  });
});

test("isn't ready without an account, a change, or a date", () => {
  expect(buildUpdateRequest(july, date, "", "brokerage", 5)).not.toBeNull();
  expect(buildUpdateRequest(july, null, "", "brokerage", 5)).toBeNull();
  expect(buildUpdateRequest(july, date, "", null, 5)).toBeNull();
  expect(buildUpdateRequest(july, date, "", "brokerage", null)).toBeNull();
  expect(buildUpdateRequest(july, date, "", "brokerage", 0)).toBeNull();
});
