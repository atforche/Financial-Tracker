"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import type { AccountingPeriod } from "@/accounting-periods/types";
import type { Transaction } from "@/transactions/types";
import { getUnpostedAccountIds } from "@/transactions/postingHelpers";
import previewTransactionPostings from "@/transactions/workspace/previewTransactionPostings";

/**
 * Delay after the last posting date change before requesting a preview.
 */
const previewDelayMilliseconds = 300;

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
 * A preview, and the saved transaction and postings it was produced for.
 */
interface PostingPreview {
  readonly transactionKey: string;
  readonly postingsKey: string;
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
  const [latest, setLatest] = useState<PostingPreview | null>(null);
  const postings = getUnpostedAccountIds(transaction).map((accountId) => ({
    accountId,
    date: postingDates[accountId] ?? transaction.date,
  }));
  const postingsKey = JSON.stringify(postings);
  const usesTransactionDate = postings.every(
    ({ date }) => date === transaction.date,
  );
  const latestPostings = useRef(postings);

  useEffect(() => {
    latestPostings.current = postings;
  });

  useEffect(() => {
    if (usesTransactionDate) {
      return undefined;
    }
    let cancelled = false;
    const timeout = setTimeout(() => {
      previewTransactionPostings({
        transactionId,
        postings: latestPostings.current,
      })
        .then((preview) => {
          if (!cancelled && preview !== null) {
            setLatest({ transactionKey, postingsKey, transaction: preview });
          }
        })
        .catch(() => {
          // The view keeps showing the last balances it previewed.
        });
    }, previewDelayMilliseconds);
    return (): void => {
      cancelled = true;
      clearTimeout(timeout);
    };
  }, [postingsKey, transactionId, transactionKey, usesTransactionDate]);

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
    preview:
      usesTransactionDate || latest?.transactionKey !== transactionKey
        ? fullyPostedTransaction
        : latest.transaction,
    isPreviewStale:
      !usesTransactionDate &&
      (latest?.transactionKey !== transactionKey ||
        latest.postingsKey !== postingsKey),
  };
};

export {
  PostingAccountingPeriodContext,
  PostingDateReporterContext,
  usePostingDateReporter,
  useTransactionPostingPreview,
};
