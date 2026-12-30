import {
  type BarMetricChartPoint,
  getSignedChartColor,
} from "@shared/ui/charts/barMetricHelpers";
import {
  createAccountingPeriodMetricPoint,
  createDateMetricPoint,
} from "@/framework/charts/chartPointHelpers";
import { BalanceGranularityModel } from "@/framework/data/api";
import type { ChartRangeMode } from "@shared/ui/charts/chartTypes";
import { getCurrencyDifference } from "@shared/ui/currencyHelpers";

/**
 * Type representing a summary of balances for a specific accounting period or date.
 */
interface PeriodBalanceSummary {
  readonly name: string;
  readonly openingBalance: number;
  readonly closingBalance: number;
}

/**
 * Type representing a summary of balances for a specific date.
 */
interface DateBalanceSummary {
  readonly date: string;
  readonly balance: number;
}

/**
 * Builds balance-change points from period snapshots or daily balances.
 */
const buildBalanceChangeChartPoints = function ({
  mode,
  accountingPeriods,
  dates,
  openingBalance: dateOpeningBalance,
  granularity = BalanceGranularityModel.Day,
}: {
  readonly mode: ChartRangeMode;
  readonly accountingPeriods: readonly PeriodBalanceSummary[];
  readonly dates: readonly DateBalanceSummary[];
  readonly openingBalance: number | null;
  readonly granularity?: BalanceGranularityModel;
}): BarMetricChartPoint[] {
  if (mode === "AccountingPeriod") {
    return accountingPeriods.map(({ name, openingBalance, closingBalance }) => {
      const value = getCurrencyDifference(closingBalance, openingBalance);
      return createAccountingPeriodMetricPoint(
        { name, value },
        getSignedChartColor(value),
      );
    });
  }

  return dates.map((summary, index) => {
    const previousBalance =
      index === 0
        ? (dateOpeningBalance ?? summary.balance)
        : (dates[index - 1]?.balance ?? 0);
    const value = getCurrencyDifference(summary.balance, previousBalance);
    return createDateMetricPoint(
      { date: summary.date, value },
      getSignedChartColor(value),
      granularity,
    );
  });
};

export { buildBalanceChangeChartPoints };
