import {
  type AccountTransaction,
  type Transaction,
  asAccountTransaction,
} from "@/transactions/types";
import {
  type AccountTransactionDraft,
  type TransactionParty,
  createAccountTransactionDraft,
  createEmptyAccountTransaction,
} from "@/transactions/workspace/account/helpers";
import {
  compareCurrencyAmounts,
  formatCurrency,
} from "@/framework/currencyHelpers";
import type { AccountWithBalance } from "@/accounts/types";
import type { AccountingPeriod } from "@/accounting-periods/types";
import { createTransactionAccountDraftFromAccount } from "@/transactions/workspace/accountBalanceEventDraft";
import dayjs from "dayjs";

/**
 * A past transaction whose details a new one starts with, whether that includes its amount, and when the new one is
 * expected, if that is known.
 */
interface RepeatedTransaction {
  readonly transaction: AccountTransaction;
  readonly keepsAmount: boolean;
  readonly expectedDate: string | null;
}

/**
 * A location to look up the last transaction for, and the side of the transaction that it is on.
 */
interface LastTimeLocation {
  readonly locationId: string;
  readonly side: "source" | "destination";
}

/**
 * Finds the location to look up the last transaction for, or null when there is none or when the user has already
 * entered an amount that using it would replace.
 */
const findLastTimeLocation = function ({
  source,
  destinations,
  payDetails,
}: AccountTransactionDraft): LastTimeLocation | null {
  const [destination, ...others] = destinations;
  if (
    destination === undefined ||
    others.length > 0 ||
    destination.amount !== null ||
    payDetails !== null
  ) {
    return null;
  }
  const sourceId = source.location?.id ?? null;
  const destinationId = destination.location?.id ?? null;
  if (sourceId !== null) {
    return { locationId: sourceId, side: "source" };
  }
  return destinationId === null
    ? null
    : { locationId: destinationId, side: "destination" };
};

/**
 * Determines whether a transaction belongs to the accounting period or an earlier one. A later one can use funds and
 * accounts that don't exist yet in the period.
 */
const isInPeriodOrEarlier = function (
  { source, destinations }: AccountTransaction,
  accountingPeriod: AccountingPeriod,
): boolean {
  return [source, ...destinations].every(
    ({ account }) =>
      account === null ||
      account === undefined ||
      account.accountingPeriod.year * 12 + account.accountingPeriod.month <=
        accountingPeriod.year * 12 + accountingPeriod.month,
  );
};

/**
 * Gets the last transaction with the location on this side, if its details are likely to be right again: either it
 * was a paycheck with income lines, or its amount was the same as the time before. Spending that was split across
 * several places never is, because its amount and details aren't only about this location.
 */
const findLastTime = function (
  latestFirst: readonly Transaction[],
  { locationId, side }: LastTimeLocation,
  accountingPeriod: AccountingPeriod,
): AccountTransaction | null {
  const [last, previous] = latestFirst.flatMap((transaction) => {
    const accountTransaction = asAccountTransaction(transaction);
    if (
      accountTransaction === null ||
      !isInPeriodOrEarlier(accountTransaction, accountingPeriod)
    ) {
      return [];
    }
    const parties =
      side === "source"
        ? [accountTransaction.source]
        : accountTransaction.destinations;
    return parties.some(({ location }) => location?.id === locationId)
      ? [accountTransaction]
      : [];
  });
  const isSplitSpending = ({ destinations }: AccountTransaction): boolean =>
    side === "destination" && destinations.length > 1;
  if (last === undefined || isSplitSpending(last)) {
    return null;
  }
  const hasSameAmount =
    previous !== undefined &&
    !isSplitSpending(previous) &&
    compareCurrencyAmounts(last.amount, previous.amount) === 0;
  return hasSameAmount || last.incomeLines.length > 0 ? last : null;
};

/**
 * Fills in a draft from the last transaction. Keeps the expected income source, because last time's belongs to its own
 * accounting period, and an account that the user already chose, unless last time's money went to several. Leaves out the
 * posted dates, and the funds of income, which depend on what the fund goals still need.
 */
const applyLastTime = function (
  draft: AccountTransactionDraft,
  last: AccountTransaction,
): AccountTransactionDraft {
  const lastDraft = createAccountTransactionDraft(last);
  const toUnposted = <Party extends TransactionParty>(party: Party): Party => ({
    ...party,
    account:
      party.account === null ? null : { ...party.account, postedDate: null },
  });
  const chosenDestination = draft.destinations[0]?.account ?? null;
  return {
    ...lastDraft,
    source: toUnposted({
      ...lastDraft.source,
      account: draft.source.account ?? lastDraft.source.account,
    }),
    destinations: lastDraft.destinations.map((destination) =>
      toUnposted({
        ...destination,
        account:
          lastDraft.destinations.length === 1
            ? (chosenDestination ?? destination.account)
            : destination.account,
        spendingFundAssignments: destination.spendingFundAssignments.map(
          (assignment) => ({ ...assignment, isFromLastTime: true }),
        ),
        incomeFundAssignments: [],
      }),
    ),
    expectedIncomeSourceId: draft.expectedIncomeSourceId,
  };
};

/**
 * Describes the last transaction, naming its accounts only when using it would fill them in.
 */
const describeLastTime = function (
  draft: AccountTransactionDraft,
  last: AccountTransaction,
): string {
  const summary = `Last time: ${dayjs(last.date).format("MMM D, YYYY")}, ${formatCurrency(last.amount)}`;
  const lastDraft = createAccountTransactionDraft(last);
  const { source, destinations } = applyLastTime(draft, last);
  if (source.account !== null) {
    return source.account.accountId === lastDraft.source.account?.accountId
      ? `${summary} from ${source.account.accountName}`
      : summary;
  }
  if (destinations.length > 1) {
    return `${summary} to ${destinations.length.toString()} accounts`;
  }
  const account = destinations[0]?.account ?? null;
  return account !== null &&
    account.accountId === lastDraft.destinations[0]?.account?.accountId
    ? `${summary} to ${account.accountName}`
    : summary;
};

/**
 * Creates the draft that a new transaction starts with. Money comes from the account that the user was looking at, if
 * any, and the rest is empty unless they are repeating a transaction. Without its amount, a split between funds means
 * nothing.
 */
const createInitialDraft = function (
  account: AccountWithBalance | null,
  repeated: RepeatedTransaction | null,
): AccountTransactionDraft {
  const empty = createEmptyAccountTransaction();
  const draft: AccountTransactionDraft =
    account === null
      ? empty
      : {
          ...empty,
          source: {
            account: createTransactionAccountDraftFromAccount(account),
            location: null,
          },
        };
  if (repeated === null) {
    return draft;
  }
  const filled = applyLastTime(draft, repeated.transaction);
  return repeated.keepsAmount
    ? filled
    : {
        ...filled,
        destinations: filled.destinations.map((destination) => ({
          ...destination,
          amount: null,
          spendingFundAssignments:
            destination.spendingFundAssignments.length === 1
              ? destination.spendingFundAssignments.map((assignment) => ({
                  ...assignment,
                  amount: 0,
                }))
              : [],
        })),
      };
};

/**
 * Determines whether the draft still pays the place that the repeated transaction paid.
 */
const isSamePlace = function (
  { destinations }: AccountTransactionDraft,
  last: AccountTransaction,
): boolean {
  return (
    destinations.length === 1 &&
    destinations[0]?.location?.id !== undefined &&
    destinations[0].location.id === last.destinations[0]?.location?.id
  );
};

export type { RepeatedTransaction };
export {
  createInitialDraft,
  isSamePlace,
  applyLastTime,
  describeLastTime,
  findLastTime,
  findLastTimeLocation,
};
