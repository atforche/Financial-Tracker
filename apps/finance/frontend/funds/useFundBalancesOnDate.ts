"use client";

import getFundBalancesOnDate from "@/funds/getFundBalancesOnDate";
import useDebouncedRequest from "@/framework/data/useDebouncedRequest";

/**
 * Every fund's posted balance through the end of a date, by fund ID.
 */
interface FundBalancesOnDate {
  readonly date: string;
  readonly balances: Readonly<Record<string, number>>;
}

/**
 * Gets every fund's posted balance through the end of the provided date, or null while they are loading or when they
 * could not be retrieved.
 */
const useFundBalancesOnDate = function (
  date: string | null,
): FundBalancesOnDate | null {
  const { result } = useDebouncedRequest<FundBalancesOnDate>({
    key: date,
    request: async () => {
      const balances = date === null ? null : await getFundBalancesOnDate(date);
      return date === null || balances === null ? null : { date, balances };
    },
  });
  return result?.key === date ? result.value : null;
};

export type { FundBalancesOnDate };
export default useFundBalancesOnDate;
