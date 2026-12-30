"use client";

import {
  type DateRange,
  dateRangeOptions,
  defaultDateRange,
} from "@/framework/routes/dateRange";
import type { JSX } from "react";
import SegmentedControl from "@/framework/view/SegmentedControl";
import useSearchParamUpdater from "@/framework/routes/useSearchParamUpdater";

/**
 * Props for the OverviewHistoryRangeSelector component.
 */
interface OverviewHistoryRangeSelectorProps {
  readonly value: DateRange;
}

/**
 * Chooses the length of the overview's balance history.
 */
const OverviewHistoryRangeSelector = function ({
  value,
}: OverviewHistoryRangeSelectorProps): JSX.Element {
  const updateParams = useSearchParamUpdater([]);
  return (
    <SegmentedControl
      label="Balance history range"
      value={value}
      options={dateRangeOptions}
      onChange={(history) => {
        updateParams((params) => {
          // The default range is left out, matching the URL from getOverviewUrl
          if (history === defaultDateRange) {
            params.delete("history");
          } else {
            params.set("history", history);
          }
        });
      }}
    />
  );
};

export default OverviewHistoryRangeSelector;
