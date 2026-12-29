import { expect, test } from "@playwright/test";
import type { AccountingPeriod } from "@/accounting-periods/types";
import dayjs from "dayjs";
import { getDefaultDate } from "@/transactions/workspace/helpers";

const july: AccountingPeriod = {
  id: "july",
  year: 2026,
  month: 7,
  name: "July 2026",
  isOpen: true,
};

test("the date goes by when a payment was expected, but not after today in this month", () => {
  const getDate = (
    today: string,
    expectedDate: string | null,
  ): string | undefined =>
    getDefaultDate(july, expectedDate, dayjs(today))?.format("YYYY-MM-DD");
  expect(getDate("2026-07-20", null)).toBe("2026-07-20");
  expect(getDate("2026-07-20", "2026-07-15")).toBe("2026-07-15");
  expect(getDate("2026-07-20", "2026-07-25")).toBe("2026-07-20");
  // Entered after the month ended, or ahead of it
  expect(getDate("2026-08-02", null)).toBe("2026-07-01");
  expect(getDate("2026-08-02", "2026-07-15")).toBe("2026-07-15");
  expect(getDate("2026-06-29", "2026-07-15")).toBe("2026-07-15");
  expect(getDate("2026-08-02", "nonsense")).toBe("2026-07-01");
});
