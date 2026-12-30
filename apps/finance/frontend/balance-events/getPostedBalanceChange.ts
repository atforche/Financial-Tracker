/**
 * Balance event fields needed to show how it changed a posted balance. The balances are null until the event posts.
 */
interface PostedBalanceEvent {
  readonly previousBalance?: { readonly postedBalance: number } | null;
  readonly newBalance?: { readonly postedBalance: number } | null;
}

/**
 * Gets how a balance event changed the posted balance, or null when it has no balances to show.
 */
const getPostedBalanceChange = function (
  balanceEvent: PostedBalanceEvent | null | undefined,
): { readonly previousValue: number; readonly newValue: number } | null {
  const previousBalance = balanceEvent?.previousBalance ?? null;
  const newBalance = balanceEvent?.newBalance ?? null;
  return previousBalance === null || newBalance === null
    ? null
    : {
        previousValue: previousBalance.postedBalance,
        newValue: newBalance.postedBalance,
      };
};

export type { PostedBalanceEvent };
export default getPostedBalanceChange;
