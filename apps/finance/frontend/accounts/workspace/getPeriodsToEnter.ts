import type { AccountingPeriod } from "@/accounting-periods/types";
import type { Dayjs } from "dayjs";
import { compareAccountingPeriods } from "@/accounting-periods/helpers";

/**
 * Gets the open accounting periods that likely still have payments to enter, earliest first: those up to this month, or
 * the earliest later one when there are none.
 */
const getPeriodsToEnter = function (
  openPeriods: readonly AccountingPeriod[],
  today: Dayjs,
): AccountingPeriod[] {
  const sorted = [...openPeriods].sort(compareAccountingPeriods);
  const started = sorted.filter(
    ({ year, month }) =>
      year * 12 + month <= today.year() * 12 + today.month() + 1,
  );
  return started.length > 0 ? started : sorted.slice(0, 1);
};

export default getPeriodsToEnter;
