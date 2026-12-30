import { OverviewHistoryRangeModel as DateRange } from "@/framework/data/api";
import type { SegmentedControlOption } from "@/framework/view/SegmentedControl";
import dayjs from "dayjs";
import parseEnumValue from "@/framework/data/parseEnumValue";

/**
 * Options for choosing how far back a page looks, in days from today or in monthly accounting periods.
 */
const dateRangeOptions: readonly SegmentedControlOption<DateRange>[] = [
  { value: DateRange.ThreeMonths, label: "3 months" },
  { value: DateRange.OneYear, label: "1 year" },
  { value: DateRange.FiveYears, label: "5 years" },
];

const defaultDateRange = DateRange.ThreeMonths;

const defaultPeriodRange = DateRange.OneYear;

const monthsByDateRange = {
  [DateRange.ThreeMonths]: 3,
  [DateRange.OneYear]: 12,
  [DateRange.FiveYears]: 60,
} as const satisfies Record<DateRange, number>;

/**
 * Reads a date range from a search param, falling back to the default.
 */
const parseDateRange = function (value: string | null | undefined): DateRange {
  return parseEnumValue(DateRange, value ?? "") ?? defaultDateRange;
};

/**
 * Reads an accounting period range from a search param, falling back to the default.
 */
const parsePeriodRange = function (
  value: string | null | undefined,
): DateRange {
  return parseEnumValue(DateRange, value ?? "") ?? defaultPeriodRange;
};

/**
 * Gets the first and last dates of a date range ending today, and the date after it. Transactions can be posted to a
 * later date, so lists of them also look past the end.
 */
const getDates = function (dateRange: DateRange): {
  readonly start: string;
  readonly end: string;
  readonly afterEnd: string;
} {
  const today = dayjs();
  return {
    start: today
      .subtract(monthsByDateRange[dateRange], "month")
      .format("YYYY-MM-DD"),
    end: today.format("YYYY-MM-DD"),
    afterEnd: today.add(1, "day").format("YYYY-MM-DD"),
  };
};

/**
 * Gets the newest accounting periods a range covers, from periods sorted newest first. Null without any periods.
 */
const getPeriods = function (
  periodRange: DateRange,
  accountingPeriods: readonly { readonly id: string }[],
): {
  readonly start: string;
  readonly end: string;
  readonly ids: readonly string[];
} | null {
  const ids = accountingPeriods
    .slice(0, monthsByDateRange[periodRange])
    .map(({ id }) => id);
  const end = ids.at(0);
  const start = ids.at(-1);
  return start === undefined || end === undefined ? null : { start, end, ids };
};

export {
  DateRange,
  dateRangeOptions,
  defaultDateRange,
  defaultPeriodRange,
  getDates,
  getPeriods,
  parseDateRange,
  parsePeriodRange,
};
