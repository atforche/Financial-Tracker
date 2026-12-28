import {
  type Transaction,
  asAccountTransaction,
  asBalanceAdjustment,
  asFundTransaction,
  asIncomeTransaction,
  asRefundTransaction,
  asSpendingTransaction,
} from "@/transactions/types";
import { getTransactionTypeLabel } from "@/transactions/transactionTypeLabels";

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
 * Gets the source label for the provided transaction.
 */
const getTransactionSourceLabel = function (transaction: Transaction): string {
  const spendingTransaction = asSpendingTransaction(transaction);
  if (spendingTransaction !== null) {
    return spendingTransaction.source.account.account.name;
  }

  const refundTransaction = asRefundTransaction(transaction);
  if (refundTransaction !== null) {
    return summarizeValues(
      refundTransaction.sources.map(
        (source) => source.account?.account.name ?? source.location?.name ?? "",
      ),
    );
  }

  const incomeTransaction = asIncomeTransaction(transaction);
  if (incomeTransaction !== null) {
    return (
      incomeTransaction.source.account?.account.name ??
      incomeTransaction.source.location?.name ??
      ""
    );
  }

  const accountTransaction = asAccountTransaction(transaction);
  if (accountTransaction !== null) {
    return (
      accountTransaction.source.account?.account.name ??
      accountTransaction.source.location?.name ??
      ""
    );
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
  const spendingTransaction = asSpendingTransaction(transaction);
  if (spendingTransaction !== null) {
    return summarizeValues(
      spendingTransaction.destinations.map(
        (destination) =>
          destination.account?.account.name ?? destination.location?.name ?? "",
      ),
    );
  }

  const refundTransaction = asRefundTransaction(transaction);
  if (refundTransaction !== null) {
    return refundTransaction.destination.account.account.name;
  }

  const incomeTransaction = asIncomeTransaction(transaction);
  if (incomeTransaction !== null) {
    return summarizeValues(
      incomeTransaction.destinations.map(
        (destination) => destination.account.account.name,
      ),
    );
  }

  const accountTransaction = asAccountTransaction(transaction);
  if (accountTransaction !== null) {
    return summarizeValues(
      accountTransaction.destinations.map(
        (destination) =>
          destination.account?.account.name ?? destination.location?.name ?? "",
      ),
    );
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
    asSpendingTransaction(transaction)?.destinations ??
    asRefundTransaction(transaction)?.sources ??
    [];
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
  const isMoneyFromLocation =
    asIncomeTransaction(transaction) !== null ||
    asRefundTransaction(transaction) !== null ||
    source === locationName;
  return isMoneyFromLocation
    ? `To ${getTransactionDestinationLabel(transaction)}`
    : `From ${source}`;
};

export {
  getOtherSideOfLocation,
  getTransactionDestinationLabel,
  getTransactionFundNames,
  getTransactionSourceLabel,
};
