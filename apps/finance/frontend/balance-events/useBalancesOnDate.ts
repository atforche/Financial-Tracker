"use client";

import type { BalancesById } from "@/balance-events/StartingBalancesContext";
import type { Dayjs } from "dayjs";
import useDebouncedRequest from "@shared/ui/data/useDebouncedRequest";

/**
 * Gets posted balances through the end of the provided date, or null while they are loading or when they could not be
 * retrieved.
 */
const useBalancesOnDate = function (
  date: Dayjs | null,
  getBalances: (date: string) => Promise<BalancesById | null>,
): BalancesById | null {
  const key = date?.format("YYYY-MM-DD") ?? null;
  const { result } = useDebouncedRequest<BalancesById>({
    key,
    request: async () => (key === null ? null : getBalances(key)),
    startsImmediately: true,
  });
  return result?.key === key ? result.value : null;
};

export default useBalancesOnDate;
