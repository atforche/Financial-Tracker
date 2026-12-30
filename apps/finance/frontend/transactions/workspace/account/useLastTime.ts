import {
  findLastTime,
  findLastTimeLocation,
} from "@/transactions/workspace/account/lastTimeHelpers";
import type { AccountTransaction } from "@/transactions/types";
import type { AccountTransactionDraft } from "@/transactions/workspace/account/helpers";
import type { AccountingPeriod } from "@/accounting-periods/types";
import getLocationTransactions from "@/transactions/workspace/account/getLocationTransactions";
import useDebouncedRequest from "@/framework/data/useDebouncedRequest";

/**
 * Gets the last transaction at the draft's location when it is worth offering to repeat.
 */
const useLastTime = function (
  draft: AccountTransactionDraft,
  accountingPeriod: AccountingPeriod | null,
): AccountTransaction | null {
  const location = findLastTimeLocation(draft);
  const locationId = location?.locationId ?? null;
  const { result } = useDebouncedRequest({
    key: locationId,
    request: async () =>
      locationId === null ? null : getLocationTransactions(locationId),
    startsImmediately: true,
  });
  return location === null ||
    accountingPeriod === null ||
    result?.key !== locationId
    ? null
    : findLastTime(result.value ?? [], location, accountingPeriod);
};

export default useLastTime;
