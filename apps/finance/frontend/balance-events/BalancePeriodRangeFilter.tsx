"use client";

import { type DateRange, dateRangeOptions } from "@/framework/routes/dateRange";
import type { JSX } from "react";
import SegmentedControl from "@/framework/view/SegmentedControl";
import useSearchParamUpdater from "@/framework/routes/useSearchParamUpdater";

/**
 * Chooses how many accounting periods the By Period view of an account or fund page covers.
 */
const BalancePeriodRangeFilter = function ({
  value,
}: {
  readonly value: DateRange;
}): JSX.Element {
  const updateParams = useSearchParamUpdater([]);
  return (
    <SegmentedControl
      label="Accounting period range"
      value={value}
      options={dateRangeOptions}
      onChange={(periodRange) => {
        updateParams((params) => {
          params.set("periodRange", periodRange);
        });
      }}
    />
  );
};

export default BalancePeriodRangeFilter;
