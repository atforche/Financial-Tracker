"use client";

import {
  type DateRange,
  dateRangeOptions,
  defaultPeriodRange,
} from "@/framework/routes/dateRange";
import type { JSX } from "react";
import ResetFiltersButton from "@/framework/view/ResetFiltersButton";
import SegmentedControl from "@/framework/view/SegmentedControl";
import WorkspaceHeader from "@/framework/view/WorkspaceHeader";
import useSearchParamUpdater from "@/framework/routes/useSearchParamUpdater";

/**
 * Props for the AccountingPeriodTrendsFilter component.
 */
interface AccountingPeriodTrendsFilterProps {
  readonly periodRange: DateRange;
  readonly hasPeriods: boolean;
}

/**
 * Shows the accounting period trends page's title with its range controls, which need a period to choose from.
 */
const AccountingPeriodTrendsFilter = function ({
  periodRange,
  hasPeriods,
}: AccountingPeriodTrendsFilterProps): JSX.Element {
  const updateParams = useSearchParamUpdater([]);
  return (
    <WorkspaceHeader title="Accounting Period Trends" action={null}>
      {hasPeriods ? (
        <>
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
          <ResetFiltersButton
            active={periodRange !== defaultPeriodRange}
            onClick={() => {
              updateParams((params) => {
                params.delete("periodRange");
              });
            }}
          />
        </>
      ) : null}
    </WorkspaceHeader>
  );
};

export default AccountingPeriodTrendsFilter;
