"use client";

import { useEffect, useState } from "react";
import getFundBalancesOnDate from "@/funds/getFundBalancesOnDate";

/**
 * Every fund's posted balance through the end of a date, by fund ID.
 */
interface FundBalancesOnDate {
  readonly date: string;
  readonly balances: Readonly<Record<string, number>>;
}

/**
 * Delay after the last date change before requesting balances, so typing a date does not send a request per keystroke.
 */
const requestDelayMilliseconds = 300;

/**
 * Gets every fund's posted balance through the end of the provided date, or null while they are loading or when they
 * could not be retrieved.
 */
const useFundBalancesOnDate = function (
  date: string | null,
): FundBalancesOnDate | null {
  const [fundBalances, setFundBalances] = useState<FundBalancesOnDate | null>(
    null,
  );
  useEffect(() => {
    if (date === null) {
      return undefined;
    }
    let cancelled = false;
    const timeout = setTimeout(() => {
      getFundBalancesOnDate(date)
        .then((balances) => {
          if (!cancelled && balances !== null) {
            setFundBalances({ date, balances });
          }
        })
        .catch(() => {
          // Funds can still be chosen without knowing their balances.
        });
    }, requestDelayMilliseconds);
    return (): void => {
      cancelled = true;
      clearTimeout(timeout);
    };
  }, [date]);
  return fundBalances?.date === date ? fundBalances : null;
};

export type { FundBalancesOnDate };
export default useFundBalancesOnDate;
