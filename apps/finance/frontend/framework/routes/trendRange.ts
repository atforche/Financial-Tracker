import {
  type DateRange,
  parseDateRange,
  parsePeriodRange,
} from "@/framework/routes/dateRange";
import type { SegmentedControlOption } from "@/framework/view/SegmentedControl";
import propertyName from "@/framework/data/propertyName";

/**
 * Defines the mode of a trend range, which can be based on accounting periods or specific dates.
 */
type TrendRangeMode = "accounting-period" | "date";

/**
 * Returns the options for choosing a trend range mode, explaining why accounting periods are unavailable.
 */
const getTrendRangeModeOptions = function (
  isAccountingPeriodModeAvailable: boolean,
): SegmentedControlOption<TrendRangeMode>[] {
  return [
    { value: "date", label: "Dates" },
    {
      value: "accounting-period",
      label: "Accounting periods",
      ...(isAccountingPeriodModeAvailable
        ? {}
        : {
            disabled: true,
            tooltip: "Create an accounting period to view by period",
          }),
    },
  ];
};

/**
 * Search parameters used to configure a trend range.
 */
interface TrendRangeSearchParams {
  mode?: TrendRangeMode;
  dateRange?: string;
  periodRange?: string;
}

/**
 * A validated trend range in the shape of its search parameters.
 */
type ResolvedTrendRange =
  | {
      readonly mode: "date";
      readonly dateRange: DateRange;
    }
  | {
      readonly mode: "accounting-period";
      readonly periodRange: DateRange;
    };

/**
 * Resolves trend range search parameters, replacing invalid values with defaults. Shows dates when there are no
 * accounting periods.
 */
const resolveTrendRange = function (
  params: TrendRangeSearchParams,
  accountingPeriods: readonly unknown[],
): ResolvedTrendRange {
  return params.mode === "accounting-period" && accountingPeriods.length > 0
    ? {
        mode: "accounting-period",
        periodRange: parsePeriodRange(params.periodRange),
      }
    : { mode: "date", dateRange: parseDateRange(params.dateRange) };
};

/**
 * Determines whether search parameters already describe the resolved trend range exactly.
 */
const matchesTrendRange = function (
  params: TrendRangeSearchParams,
  range: ResolvedTrendRange,
): boolean {
  if (params.mode !== range.mode) {
    return false;
  }
  return range.mode === "date"
    ? params.dateRange === range.dateRange
    : params.periodRange === range.periodRange;
};

/**
 * Switches a trend range mode, starting it on its default range unless it already has one.
 */
const setTrendRangeMode = function (
  params: URLSearchParams,
  nextMode: TrendRangeMode,
): void {
  const dateRangeName = propertyName<TrendRangeSearchParams>("dateRange");
  const periodRangeName = propertyName<TrendRangeSearchParams>("periodRange");
  params.set(propertyName<TrendRangeSearchParams>("mode"), nextMode);
  if (nextMode === "date") {
    params.delete(periodRangeName);
    params.set(dateRangeName, parseDateRange(params.get(dateRangeName)));
  } else {
    params.delete(dateRangeName);
    params.set(periodRangeName, parsePeriodRange(params.get(periodRangeName)));
  }
};

export {
  type TrendRangeMode,
  getTrendRangeModeOptions,
  matchesTrendRange,
  resolveTrendRange,
  setTrendRangeMode,
};
