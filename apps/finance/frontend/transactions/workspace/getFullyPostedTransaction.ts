import type { Transaction } from "@/transactions/types";
import { getUnpostedAccountIds } from "@/transactions/postingHelpers";
import previewTransactionPostings from "@/transactions/workspace/previewTransactionPostings";

/**
 * Gets a saved transaction as it would be with its unposted accounts posted on its own date, so its page opens with the
 * same balances its form showed. Falls back to the saved transaction when that cannot be previewed.
 */
const getFullyPostedTransaction = async function (
  transaction: Transaction,
): Promise<Transaction> {
  const accountIds = getUnpostedAccountIds(transaction);
  if (accountIds.length === 0) {
    return transaction;
  }
  const preview = await previewTransactionPostings({
    transactionId: transaction.id,
    postings: accountIds.map((accountId) => ({
      accountId,
      date: transaction.date,
    })),
  });
  return preview ?? transaction;
};

export default getFullyPostedTransaction;
