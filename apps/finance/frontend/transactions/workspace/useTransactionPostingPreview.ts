"use client";

import { createContext, useCallback, useContext, useState } from "react";
import type { AccountingPeriod } from "@/accounting-periods/types";
import type { Transaction } from "@/transactions/types";
import { getUnpostedAccountIds } from "@/transactions/postingHelpers";
import previewTransactionPostings from "@/transactions/workspace/previewTransactionPostings";
import useDebouncedRequest from "@/framework/data/useDebouncedRequest";

/**
 * Reports the date an account is about to be posted on, or null when it is not being posted.
 */
type ReportPostingDate = (accountId: string, date: string | null) => void;

/**
 * Lets posting controls report their posting dates to the view that previews them.
 */
const PostingDateReporterContext = createContext<ReportPostingDate | null>(
  null,
);

/**
 * The accounting period of the transaction being posted. It limits how late an account can be posted, and a closed
 * period doesn't allow unposting even though it still accepts posting.
 */
const PostingAccountingPeriodContext = createContext<AccountingPeriod | null>(
  null,
);

/**
 * Gets the reporter for posting dates, or null when no view previews postings.
 */
const usePostingDateReporter = function (): ReportPostingDate | null {
  return useContext(PostingDateReporterContext);
};

/**
 * A preview and the saved transaction it was produced for.
 */
interface PostingPreview {
  readonly transactionKey: string;
  readonly transaction: Transaction;
}

/**
 * Previews the transaction with every unposted account posted on its reported posting date, starting from the provided
 * preview, which has them posted on the transaction's date. The last preview stays in place, as
 * stale, while the next one loads and when the chosen dates can't be posted on.
 */
const useTransactionPostingPreview = function (
  transaction: Transaction,
  fullyPostedTransaction: Transaction,
): {
  readonly reportPostingDate: ReportPostingDate;
  readonly preview: Transaction;
  readonly isPreviewStale: boolean;
} {
  const transactionId = transaction.id;
  // Previews depend on which accounts are already posted, so any change to the saved transaction needs a new one
  const transactionKey = JSON.stringify(transaction);
  const [postingDates, setPostingDates] = useState<
    Readonly<Record<string, string | null>>
  >({});
  const postings = getUnpostedAccountIds(transaction).map((accountId) => ({
    accountId,
    date: postingDates[accountId] ?? transaction.date,
  }));
  const postingsKey = JSON.stringify(postings);
  const usesTransactionDate = postings.every(
    ({ date }) => date === transaction.date,
  );
  const { result, isStale } = useDebouncedRequest<PostingPreview>({
    key: usesTransactionDate ? null : `${transactionKey}|${postingsKey}`,
    request: async () => {
      const preview = await previewTransactionPostings({
        transactionId,
        postings,
      });
      return preview === null ? null : { transactionKey, transaction: preview };
    },
    keepsLastOnFailure: true,
  });
  const latest =
    !usesTransactionDate && result?.value?.transactionKey === transactionKey
      ? result.value
      : null;

  const reportPostingDate = useCallback<ReportPostingDate>(
    (accountId, date) => {
      setPostingDates((current) =>
        current[accountId] === date
          ? current
          : { ...current, [accountId]: date },
      );
    },
    [],
  );

  return {
    reportPostingDate,
    preview: latest?.transaction ?? fullyPostedTransaction,
    isPreviewStale: !usesTransactionDate && (latest === null || isStale),
  };
};

export {
  PostingAccountingPeriodContext,
  PostingDateReporterContext,
  usePostingDateReporter,
  useTransactionPostingPreview,
};
