import { DateRange, dateRangeOptions } from "@/framework/routes/dateRange";
import type { SegmentedControlOption } from "@/framework/view/SegmentedControl";
import parseEnumValue from "@/framework/data/parseEnumValue";

const allDates = "All";

/**
 * A date range for listing transactions, which can also cover all dates.
 */
type TransactionDateRange = DateRange | typeof allDates;

/**
 * Options for choosing which dates to list transactions from.
 */
const transactionDateRangeOptions: readonly SegmentedControlOption<TransactionDateRange>[] =
  [...dateRangeOptions, { value: allDates, label: "All dates" }];

/**
 * Reads a transaction date range from its search param. A link without one covers all dates, unless it is limited to
 * a range of accounting periods instead, which gives null.
 */
const parseTransactionDateRange = function (
  dateRange: string | null | undefined,
  periodRange: string | null | undefined,
): TransactionDateRange | null {
  if (typeof dateRange !== "string" && typeof periodRange === "string") {
    return null;
  }
  return parseEnumValue(DateRange, dateRange ?? "") ?? allDates;
};

export { allDates, parseTransactionDateRange, transactionDateRangeOptions };
