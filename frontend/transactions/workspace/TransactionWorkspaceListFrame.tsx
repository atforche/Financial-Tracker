"use client";

import { Box, Button, Chip, Typography } from "@mui/material";
import PagedTable, { type PagedTableColumn } from "@/framework/view/PagedTable";
import {
  type Transaction,
  TransactionSort,
  TransactionType,
} from "@/transactions/types";
import {
  getTransactionDestinationLabel,
  getTransactionFundNames,
  getTransactionSourceLabel,
} from "@/transactions/transactionListHelpers";
import { usePathname, useSearchParams } from "next/navigation";
import ActionIconButton from "@/framework/view/ActionIconButton";
import type { JSX } from "react";
import type { Route } from "next";
import { buildUrl } from "@/framework/routes/helpers";
import { formatCurrency } from "@/framework/currencyHelpers";
import { formatShortDate } from "@/framework/dateHelpers";
import { isNotNullOrUndefined } from "@/framework/nullHelpers";
import routes from "@/transactions/routes";
import useSearchParamUpdater from "@/framework/routes/useSearchParamUpdater";
import { useWriteAccess } from "@/framework/auth/ApplicationUserProvider";

/**
 * Summarizes a transaction in the one text column that fits on phones: the party outside the user's accounts, or the
 * destination when there is none, over the funds or remaining party, then the note.
 */
const MobileTransaction = function ({
  transaction,
}: {
  readonly transaction: Transaction;
}): JSX.Element {
  const source = getTransactionSourceLabel(transaction);
  const destination = getTransactionDestinationLabel(transaction);
  const isMoneyIn =
    transaction.transactionType === TransactionType.Income ||
    transaction.transactionType === TransactionType.Refund;
  const fundNames = getTransactionFundNames(transaction);
  const otherParty = isMoneyIn ? destination : source;
  return (
    <Box sx={{ minWidth: 0 }}>
      <Typography variant="body2" noWrap>
        {isMoneyIn ? source : destination}
      </Typography>
      <Typography
        variant="caption"
        color="text.secondary"
        component="div"
        noWrap
      >
        {fundNames.length > 0 ? fundNames.join(", ") : otherParty}
      </Typography>
      {isNotNullOrUndefined(transaction.note) ? (
        <Typography
          variant="caption"
          color="text.secondary"
          component="div"
          sx={{ whiteSpace: "normal", overflowWrap: "anywhere" }}
        >
          {transaction.note}
        </Typography>
      ) : null}
    </Box>
  );
};

const columns: readonly PagedTableColumn<Transaction>[] = [
  {
    name: "date",
    header: "Date",
    getValue: (transaction) =>
      formatShortDate(new Date(`${transaction.date}T00:00:00`)),
    width: "minmax(0, 0.9fr)",
    // Keeps the whole date on phones, where the transaction column gives up the space instead
    mobileWidth: "max-content",
    sort: [TransactionSort.Date, TransactionSort.DateDescending],
    descendingFirst: true,
  },
  {
    name: "transaction",
    header: "Transaction",
    getValue: (transaction) => <MobileTransaction transaction={transaction} />,
    width: "minmax(0, 1.6fr)",
    mobileOnly: true,
  },
  {
    name: "source",
    header: "From",
    getValue: getTransactionSourceLabel,
    width: "minmax(0, 1.2fr)",
    hideOnMobile: true,
    sort: [TransactionSort.Source, TransactionSort.SourceDescending],
  },
  {
    name: "destination",
    header: "To",
    getValue: getTransactionDestinationLabel,
    width: "minmax(0, 1.2fr)",
    hideOnMobile: true,
    sort: [TransactionSort.Destination, TransactionSort.DestinationDescending],
  },
  {
    name: "fund",
    header: "Fund",
    getValue: (transaction) => getTransactionFundNames(transaction).join(", "),
    width: "minmax(0, 1fr)",
    hideOnMobile: true,
  },
  {
    name: "note",
    header: "Note",
    getValue: (transaction) => transaction.note,
    width: "minmax(0, 1.3fr)",
    hideOnMobile: true,
  },
  {
    name: "amount",
    header: "Amount",
    getValue: (transaction) => formatCurrency(transaction.amount),
    width: "minmax(0, 1fr)",
    mobileWidth: "max-content",
    alignment: "right",
    sort: [TransactionSort.Amount, TransactionSort.AmountDescending],
    descendingFirst: true,
  },
  {
    name: "posted",
    header: "Status",
    getValue: (transaction) =>
      transaction.fullyPosted ? (
        "Posted"
      ) : (
        <Chip label="Pending" size="small" color="warning" variant="outlined" />
      ),
    width: "minmax(0, 0.8fr)",
    alignment: "right",
    hideOnMobile: true,
    sort: [TransactionSort.FullyPosted, TransactionSort.FullyPostedDescending],
  },
];

/**
 * Search parameters cleared when the user clears the search from the empty list.
 */
const filterParamNames = [
  "accountingPeriodIds",
  "accountIds",
  "fundIds",
  "locationIds",
  "fundNames",
  "accountTypes",
  "accountNames",
  "transactionTypes",
  "fullyPosted",
  "startDate",
  "endDate",
  "startAccountingPeriodId",
  "endAccountingPeriodId",
  "page",
] as const;

/**
 * Props for the TransactionWorkspaceListFrame component.
 */
interface TransactionWorkspaceListFrameProps {
  readonly data: Transaction[];
  readonly totalCount: number;
  readonly hasActiveFilters: boolean;
}

/**
 * Lists the transactions in the chosen range, newest first unless the user sorts otherwise, each opening its details page.
 */
const TransactionWorkspaceListFrame = function ({
  data,
  hasActiveFilters,
  totalCount,
}: TransactionWorkspaceListFrameProps): JSX.Element {
  const canWrite = useWriteAccess();
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const updateParams = useSearchParamUpdater([]);

  // Pages opened from this list return to it
  const listUrl = buildUrl(pathname, new URLSearchParams(searchParams));
  const createUrl = buildUrl(
    `${pathname}/create`,
    new URLSearchParams({ returnUrl: listUrl }),
  ) as Route;

  return (
    <PagedTable
      title={hasActiveFilters ? "Matching Transactions" : "Recent Transactions"}
      headerContent={
        canWrite ? (
          <ActionIconButton
            action="add"
            label="Add transaction"
            href={createUrl}
          />
        ) : null
      }
      columns={columns}
      data={data}
      getKey={(transaction) => transaction.id}
      getHref={(transaction) =>
        routes.workspaceDetail(transaction.id, { returnUrl: listUrl })
      }
      totalCount={totalCount}
      sortParamName="sort"
      defaultSort={TransactionSort.DateDescending}
      pageParamName="page"
      emptyState={
        hasActiveFilters
          ? {
              title: "No Transactions Match These Filters",
              description:
                "Try different filters, or clear them to see every transaction.",
              action: (
                <Button
                  variant="contained"
                  onClick={() => {
                    updateParams((params) => {
                      filterParamNames.forEach((name) => {
                        params.delete(name);
                      });
                    });
                  }}
                >
                  Clear filters
                </Button>
              ),
            }
          : {
              title: "No Transactions in This Range",
              description:
                "Widen the date range to see earlier or later transactions.",
            }
      }
    />
  );
};

export default TransactionWorkspaceListFrame;
