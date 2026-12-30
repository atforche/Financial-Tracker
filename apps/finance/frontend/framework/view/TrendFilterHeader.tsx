"use client";

import { Divider, Stack } from "@mui/material";
import type { JSX, ReactNode } from "react";
import {
  type TrendRangeMode,
  getTrendRangeModeOptions,
  setTrendRangeMode,
} from "@/framework/routes/trendRange";
import {
  dateRangeOptions,
  defaultDateRange,
  defaultPeriodRange,
  parseDateRange,
  parsePeriodRange,
} from "@/framework/routes/dateRange";
import type { AccountingPeriod } from "@/accounting-periods/types";
import ResetFiltersButton from "@/framework/view/ResetFiltersButton";
import ReturnLink from "@/framework/view/ReturnLink";
import SegmentedControl from "@/framework/view/SegmentedControl";
import WorkspaceHeader from "@/framework/view/WorkspaceHeader";
import useSearchParamUpdater from "@/framework/routes/useSearchParamUpdater";
import { useSearchParams } from "next/navigation";

/**
 * Props for the TrendFilterHeader component.
 */
interface TrendFilterHeaderProps {
  readonly title: string;
  readonly returnUrl: string | undefined;
  readonly accountingPeriods: readonly AccountingPeriod[];
  readonly hasActiveFilters: boolean;
  readonly clearFilters: (params: URLSearchParams) => void;

  /**
   * Actions shown beside the title.
   */
  readonly action?: ReactNode;
  readonly children: ReactNode;
}

/**
 * Displays an account or fund trends page's title with its date or period range controls, the page's own filters, and
 * a reset for all of them.
 */
const TrendFilterHeader = function ({
  title,
  returnUrl,
  accountingPeriods,
  hasActiveFilters,
  clearFilters,
  action = null,
  children,
}: TrendFilterHeaderProps): JSX.Element {
  const searchParams = useSearchParams();
  const updateParams = useSearchParamUpdater(["page"]);

  const mode: TrendRangeMode =
    searchParams.get("mode") === "accounting-period"
      ? "accounting-period"
      : "date";
  const dateRange = parseDateRange(searchParams.get("dateRange"));
  const periodRange = parsePeriodRange(searchParams.get("periodRange"));
  // The Dates and Accounting Periods tabs are views, so only a range away from that view's default counts as a filter
  const hasActiveView =
    hasActiveFilters ||
    (mode === "date"
      ? dateRange !== defaultDateRange
      : periodRange !== defaultPeriodRange);

  return (
    <Stack spacing={2}>
      <ReturnLink returnUrl={returnUrl} />
      <WorkspaceHeader title={title} action={action}>
        <SegmentedControl
          label="Range type"
          value={mode}
          onChange={(nextMode: TrendRangeMode) => {
            updateParams((params) => {
              setTrendRangeMode(params, nextMode);
            });
          }}
          options={getTrendRangeModeOptions(accountingPeriods.length > 0)}
        />
        <Divider
          orientation="vertical"
          flexItem
          // Keeps the range from reading as more range types; phones give each control its own row
          sx={{ display: { xs: "none", sm: "block" }, my: 0.5 }}
        />
        {mode === "accounting-period" ? (
          <SegmentedControl
            label="Accounting period range"
            value={periodRange}
            options={dateRangeOptions}
            onChange={(nextPeriodRange) => {
              updateParams((params) => {
                params.set("periodRange", nextPeriodRange);
              });
            }}
          />
        ) : (
          <SegmentedControl
            label="Date range"
            value={dateRange}
            options={dateRangeOptions}
            onChange={(nextDateRange) => {
              updateParams((params) => {
                params.set("dateRange", nextDateRange);
              });
            }}
          />
        )}
        {children}
        <ResetFiltersButton
          active={hasActiveView}
          onClick={() => {
            updateParams((params) => {
              clearFilters(params);
              // Restores the default range of the view being shown
              if (mode === "date") {
                params.delete("dateRange");
              } else {
                params.delete("periodRange");
              }
              setTrendRangeMode(params, mode);
            });
          }}
        />
      </WorkspaceHeader>
    </Stack>
  );
};

export default TrendFilterHeader;
