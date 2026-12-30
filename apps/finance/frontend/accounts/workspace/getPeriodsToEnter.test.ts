import { expect, test } from "@playwright/test";
import type { AccountingPeriod } from "@/accounting-periods/types";
import dayjs from "dayjs";
import getPeriodsToEnter from "@/accounts/workspace/getPeriodsToEnter";

/**
 * Creates an open accounting period.
 */
const createPeriod = function (year: number, month: number): AccountingPeriod {
  const name = `${year}-${month}`;
  return { id: name, year, month, name, isOpen: true };
};

const november = createPeriod(2026, 11);
const december = createPeriod(2026, 12);
const january = createPeriod(2027, 1);
const february = createPeriod(2027, 2);

test("every open period up to this month still has payments to enter", () => {
  expect(getPeriodsToEnter([january, december], dayjs("2027-01-02"))).toEqual([
    december,
    january,
  ]);
  expect(getPeriodsToEnter([december], dayjs("2027-01-02"))).toEqual([
    december,
  ]);
  expect(
    getPeriodsToEnter([january, december, november], dayjs("2026-12-31")),
  ).toEqual([november, december]);
});

test("a later period is only used when no other is open", () => {
  expect(getPeriodsToEnter([february, january], dayjs("2026-12-31"))).toEqual([
    january,
  ]);
  expect(getPeriodsToEnter([], dayjs("2026-12-31"))).toEqual([]);
});
