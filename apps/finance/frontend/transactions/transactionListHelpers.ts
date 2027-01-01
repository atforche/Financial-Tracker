import {
  type AccountTransaction,
  type Transaction,
  TransactionType,
  asAccountTransaction,
  asBalanceAdjustment,
  asFundTransaction,
} from "@/transactions/types";
import { getBuiltInPartyLabel } from "@/transactions/builtInParties";
import { getTransactionTypeLabel } from "@/transactions/transactionTypeLabels";
import { isNotNullOrUndefined } from "@shared/ui/nullHelpers";

/**
 * Summarizes the provided values.
 */
const summarizeValues = function (values: string[]): string {
  const meaningfulValues = values.filter((value) => value.trim() !== "");
  if (meaningfulValues.length === 0) {
    return "";
  }
  if (meaningfulValues.length === 1) {
    return meaningfulValues[0] ?? "";
  }
  return `${meaningfulValues[0] ?? ""} +${meaningfulValues.length - 1} more`;
};

/**
 * Gets the name of the account, location, or built-in party that money moves from or to.
 */
const getPartyName = function ({
  account,
  location,
  builtInParty,
}: AccountTransaction["source"]): string {
  return (
    account?.account.name ??
    location?.name ??
    (isNotNullOrUndefined(builtInParty)
      ? getBuiltInPartyLabel(builtInParty)
      : "")
  );
};

/**
 * Gets the source label for the provided transaction.
 */
const getTransactionSourceLabel = function (transaction: Transaction): string {
  const accountTransaction = asAccountTransaction(transaction);
  if (accountTransaction !== null) {
    return getPartyName(accountTransaction.source);
  }

  if (asBalanceAdjustment(transaction) !== null) {
    return getTransactionTypeLabel(transaction.transactionType);
  }
  const fundTransaction = asFundTransaction(transaction);
  return fundTransaction?.source.fund.fund.name ?? "";
};

/**
 * Gets the destination label for the provided transaction.
 */
const getTransactionDestinationLabel = function (
  transaction: Transaction,
): string {
  const accountTransaction = asAccountTransaction(transaction);
  if (accountTransaction !== null) {
    return summarizeValues(accountTransaction.destinations.map(getPartyName));
  }

  const balanceAdjustment = asBalanceAdjustment(transaction);
  if (balanceAdjustment !== null) {
    return balanceAdjustment.account.account.name;
  }
  const fundTransaction = asFundTransaction(transaction);
  return fundTransaction === null
    ? ""
    : summarizeValues(
        fundTransaction.destinations.map(
          (destination) => destination.fund.fund.name,
        ),
      );
};

/**
 * Gets the names of the funds a spending or refund transaction is assigned to, which is empty for other types.
 */
const getTransactionFundNames = function (transaction: Transaction): string[] {
  const items =
    transaction.transactionType === TransactionType.Spending ||
    transaction.transactionType === TransactionType.Refund
      ? (asAccountTransaction(transaction)?.destinations ?? [])
      : [];
  return [
    ...new Set(
      items.flatMap((item) =>
        item.fundAssignments.map((assignment) => assignment.fund.name),
      ),
    ),
  ];
};

/**
 * Names the other side of a transaction for a list that belongs to one location.
 */
const getOtherSideOfLocation = function (
  transaction: Transaction,
  locationName: string,
): string {
  const source = getTransactionSourceLabel(transaction);
  return source === locationName
    ? `To ${getTransactionDestinationLabel(transaction)}`
    : `From ${source}`;
};

export {
  getOtherSideOfLocation,
  getTransactionDestinationLabel,
  getTransactionFundNames,
  getTransactionSourceLabel,
};
