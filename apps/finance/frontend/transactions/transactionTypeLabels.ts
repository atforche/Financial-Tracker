import { TransactionType } from "@/transactions/types";

/**
 * Display labels for each transaction type.
 */
const transactionTypeLabels: Readonly<Record<TransactionType, string>> = {
  [TransactionType.Spending]: "Spending",
  [TransactionType.Refund]: "Refund",
  [TransactionType.Income]: "Income",
  [TransactionType.Transfer]: "Transfer",
  [TransactionType.Fund]: "Fund",
  [TransactionType.BalanceAdjustment]: "Balance adjustment",
};

/**
 * Gets the display label for a transaction type.
 */
const getTransactionTypeLabel = function (type: TransactionType): string {
  return transactionTypeLabels[type];
};

export { getTransactionTypeLabel };
