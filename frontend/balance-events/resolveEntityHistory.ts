import {
  type DateRange,
  getDates,
  getPeriods,
  parseDateRange,
  parsePeriodRange,
} from "@/framework/routes/dateRange";
import type { AccountingPeriod } from "@/accounting-periods/types";
import type { DetailViewParams } from "@/balance-events/getDetailViewParams";

const dateTab = "date";
const periodTab = "period";

/**
 * A view of an account or fund page, by date or by accounting period.
 */
type EntityHistoryView = typeof dateTab | typeof periodTab;

/**
 * The selected view of an account or fund page, with the range of each view. The periods are null before any
 * accounting period exists.
 */
interface EntityHistory {
  readonly view: EntityHistoryView;
  readonly dateRange: DateRange;
  readonly dates: ReturnType<typeof getDates>;
  readonly periodRange: DateRange;
  readonly periods: ReturnType<typeof getPeriods>;
}

/**
 * Resolves the view and range shown by an account or fund page. Accounting periods are sorted newest first.
 */
const resolveEntityHistory = function (
  params: DetailViewParams,
  accountingPeriods: readonly AccountingPeriod[],
  defaultView: EntityHistoryView,
): EntityHistory {
  const dateRange = parseDateRange(params.dateRange);
  const periodRange = parsePeriodRange(params.periodRange);
  return {
    view:
      params.tab === dateTab || params.tab === periodTab
        ? params.tab
        : defaultView,
    dateRange,
    dates: getDates(dateRange),
    periodRange,
    periods: getPeriods(periodRange, accountingPeriods),
  };
};

export { type EntityHistoryView, dateTab, periodTab };
export default resolveEntityHistory;
