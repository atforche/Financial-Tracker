"use client";

import { Box, Skeleton } from "@mui/material";
import BalanceEventChip from "@/balance-events/BalanceEventChip";
import BalancesUpdatingContext from "@/framework/view/BalancesUpdatingContext";
import type { JSX } from "react";
import getPostedBalanceChange from "@/balance-events/getPostedBalanceChange";
import { getTransactionAccountBalanceEvents } from "@/transactions/postingHelpers";
import previewTransactionPostings from "@/transactions/workspace/previewTransactionPostings";
import useDebouncedRequest from "@/framework/data/useDebouncedRequest";

/**
 * Props for the AccountPostingBalance component.
 */
interface AccountPostingBalanceProps {
  readonly transactionId: string;
  readonly accountId: string;

  /**
   * The date to post on, or null when the chosen date can't be posted on.
   */
  readonly date: string | null;
}

/**
 * Previews how posting a transaction to one account changes that account's balance. The last balances stay in place,
 * dimmed, while the next ones load and when the chosen date can't be posted on.
 */
const AccountPostingBalance = function ({
  transactionId,
  accountId,
  date,
}: AccountPostingBalanceProps): JSX.Element | null {
  const { result, isStale } = useDebouncedRequest({
    key: date === null ? null : `${transactionId}|${accountId}|${date}`,
    request: async () =>
      date === null
        ? null
        : previewTransactionPostings({
            transactionId,
            postings: [{ accountId, date }],
          }),
    startsImmediately: true,
  });

  if (result === null) {
    return <Skeleton variant="rounded" width={240} height={32} />;
  }
  const balanceEvent =
    result.value === null
      ? null
      : getTransactionAccountBalanceEvents(result.value).find(
          ({ account }) => account.id === accountId,
        );
  return getPostedBalanceChange(balanceEvent) === null ? null : (
    <BalancesUpdatingContext.Provider value={isStale}>
      <Box>
        <BalanceEventChip balanceEvent={balanceEvent} />
      </Box>
    </BalancesUpdatingContext.Provider>
  );
};

export default AccountPostingBalance;
