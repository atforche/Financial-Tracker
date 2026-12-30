import type { AccountingPeriod } from "@/accounting-periods/types";
import type { RecurringChargeOccurrence } from "@/recurring-charges/types";
import dayjs from "dayjs";
import getOutstandingCharges from "@/recurring-charges/getOutstandingCharges";

/**
 * The recurring charges due in an accounting period that aren't entered yet.
 */
interface PeriodDueCharges {
  readonly accountingPeriodId: string;
  readonly title: string;
  readonly occurrences: RecurringChargeOccurrence[];
}

/**
 * Fetches the recurring charges due in each accounting period that aren't entered yet. Closed periods have none, because
 * nothing can be entered in them.
 */
const getDueByPeriod = async function (
  accountingPeriods: readonly AccountingPeriod[],
): Promise<PeriodDueCharges[]> {
  const months = accountingPeriods
    .filter(({ isOpen }) => isOpen)
    .map(({ id, year, month }) => ({
      id,
      firstDay: dayjs(new Date(year, month - 1)),
    }));
  const lastMonth = months.reduce<dayjs.Dayjs | null>(
    (latest, { firstDay }) =>
      latest === null || firstDay.isAfter(latest) ? firstDay : latest,
    null,
  );
  if (lastMonth === null) {
    return [];
  }
  const outstanding = await getOutstandingCharges(
    lastMonth.endOf("month").format("YYYY-MM-DD"),
  );
  return months.map(({ id, firstDay }) => ({
    accountingPeriodId: id,
    title: dayjs().isSame(firstDay, "month")
      ? "Due this month"
      : `Due in ${firstDay.format("MMMM")}`,
    occurrences: outstanding.filter(({ date }) =>
      dayjs(date).isSame(firstDay, "month"),
    ),
  }));
};

export default getDueByPeriod;
