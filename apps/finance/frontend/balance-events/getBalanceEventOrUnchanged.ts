import getPostedBalanceChange, {
  type PostedBalanceEvent,
} from "@/balance-events/getPostedBalanceChange";

/**
 * Gets a balance event to display, which leaves the starting balance unchanged until there is an event with balances.
 */
const getBalanceEventOrUnchanged = function (
  balanceEvent: PostedBalanceEvent | null | undefined,
  startingBalance: number | null | undefined,
): PostedBalanceEvent | null {
  if (
    getPostedBalanceChange(balanceEvent) !== null ||
    startingBalance === null ||
    startingBalance === undefined
  ) {
    return balanceEvent ?? null;
  }
  const balance = { postedBalance: startingBalance };
  return { previousBalance: balance, newBalance: balance };
};

export default getBalanceEventOrUnchanged;
