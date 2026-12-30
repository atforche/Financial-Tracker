"use client";

import { type DateRange, dateRangeOptions } from "@/framework/routes/dateRange";
import type { JSX } from "react";
import SegmentedControl from "@/framework/view/SegmentedControl";
import useSearchParamUpdater from "@/framework/routes/useSearchParamUpdater";

/**
 * Chooses how far back the By Date view of an account or fund page looks.
 */
const BalanceDateRangeFilter = function ({
  value,
}: {
  readonly value: DateRange;
}): JSX.Element {
  const updateParams = useSearchParamUpdater([]);
  return (
    <SegmentedControl
      label="Date range"
      value={value}
      options={dateRangeOptions}
      onChange={(dateRange) => {
        updateParams((params) => {
          params.set("dateRange", dateRange);
        });
      }}
    />
  );
};

export default BalanceDateRangeFilter;
