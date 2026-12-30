import {
  TransactionSortModel,
  TransactionTypeModel,
  type components,
} from "@/framework/data/api";

/**
 * Type representing a transaction.
 */
type Transaction = components["schemas"]["TransactionModel"];

/**
 * Type representing a fund transaction.
 */
type FundTransaction =
  components["schemas"]["TransactionModelFundTransactionModel"];

/**
 * Type representing money moving from one account or location to others. Its transaction type says what that amounts to.
 */
type AccountTransaction =
  components["schemas"]["TransactionModelAccountTransactionModel"];

/**
 * Type representing an income line or deduction of an account transaction.
 */
type IncomeItem = AccountTransaction["incomeLines"][number];

/**
 * Type representing a balance adjustment. Its amount is a signed change to the account's balance as it is displayed.
 */
type BalanceAdjustment =
  components["schemas"]["TransactionModelBalanceAdjustmentModel"];

/**
 * Type representing total, tracked, and untracked income amounts.
 */
type IncomeAmount = components["schemas"]["IncomeAmountModel"];

/**
 * Determines whether a transaction is a fund transaction.
 */
const isFundTransaction = function (
  transaction: Transaction,
): transaction is FundTransaction {
  return transaction.transactionType === TransactionTypeModel.Fund;
};

/**
 * Determines whether a transaction is a balance adjustment.
 */
const isBalanceAdjustment = function (
  transaction: Transaction,
): transaction is BalanceAdjustment {
  return transaction.transactionType === TransactionTypeModel.BalanceAdjustment;
};

/**
 * Determines whether a transaction is an account transaction.
 */
const isAccountTransaction = function (
  transaction: Transaction,
): transaction is AccountTransaction {
  return !isFundTransaction(transaction) && !isBalanceAdjustment(transaction);
};

/**
 * Narrows an account transaction, returning null for other types.
 */
const asAccountTransaction = function (
  transaction: Transaction,
): AccountTransaction | null {
  return isAccountTransaction(transaction) ? transaction : null;
};

/**
 * Narrows a balance adjustment, returning null for other types.
 */
const asBalanceAdjustment = function (
  transaction: Transaction,
): BalanceAdjustment | null {
  return isBalanceAdjustment(transaction) ? transaction : null;
};

/**
 * Narrows a fund transaction, returning null for other types.
 */
const asFundTransaction = function (
  transaction: Transaction,
): FundTransaction | null {
  return isFundTransaction(transaction) ? transaction : null;
};

/**
 * Type representing a request to create a transaction.
 */
type CreateTransactionRequest = components["schemas"]["CreateTransactionModel"];

/**
 * Type representing a request to update a transaction.
 */
type UpdateTransactionRequest = components["schemas"]["UpdateTransactionModel"];

/**
 * Type representing a request to post a transaction.
 */
type PostTransactionRequest = components["schemas"]["PostTransactionModel"];

export {
  type Transaction,
  TransactionSortModel as TransactionSort,
  TransactionTypeModel as TransactionType,
  type BalanceAdjustment,
  type FundTransaction,
  type IncomeAmount,
  type IncomeItem,
  type AccountTransaction,
  type CreateTransactionRequest,
  type UpdateTransactionRequest,
  type PostTransactionRequest,
  isBalanceAdjustment,
  isFundTransaction,
  isAccountTransaction,
  asBalanceAdjustment,
  asFundTransaction,
  asAccountTransaction,
};
