import { Button, Stack, Typography } from "@mui/material";
import {
  getOtherSideOfLocation,
  getTransactionFundNames,
} from "@/transactions/transactionListHelpers";
import routes, { type LocationDetailSearchParams } from "@/locations/routes";
import ContentSurface from "@/framework/view/ContentSurface";
import type { JSX } from "react";
import Link from "next/link";
import LocationDetailFilter from "@/locations/LocationDetailFilter";
import LocationMonthlyChart from "@/locations/LocationMonthlyChart";
import LocationPaymentBreakdown from "@/locations/LocationPaymentBreakdown";
import PageLayout from "@/framework/view/PageLayout";
import ResponsiveGrid from "@/framework/view/ResponsiveGrid";
import RowList from "@/framework/view/RowList";
import StatCard from "@/framework/view/StatCard";
import createApiClient from "@/framework/data/createApiClient";
import { formatCurrency } from "@/framework/currencyHelpers";
import { formatNamesAndNote } from "@/balance-events/helpers";
import { formatShortDate } from "@/framework/dateHelpers";
import { getDates } from "@/framework/routes/dateRange";
import isEntityId from "@/framework/data/isEntityId";
import { redirect } from "next/navigation";
import resolveLocationRange from "@/locations/resolveLocationRange";
import transactionRoutes from "@/transactions/routes";
import unwrapApiResponse from "@/framework/data/unwrapApiResponse";

const recentTransactionCount = 10;

/**
 * Shows one location over a date or period range: its totals, spending by month, the accounts and funds that paid
 * it, and its most recent transactions.
 */
const LocationWorkspaceDetailPage = async function ({
  params,
  searchParams,
}: {
  readonly params: Promise<{ readonly locationId: string }>;
  readonly searchParams: Promise<LocationDetailSearchParams>;
}): Promise<JSX.Element> {
  const { locationId } = await params;
  const resolvedSearchParams = await searchParams;
  const { returnUrl } = resolvedSearchParams;
  const workspaceUrl = routes.workspace({});
  if (!isEntityId(locationId)) {
    redirect(workspaceUrl);
  }
  const { accountingPeriods, range, periods } = await resolveLocationRange(
    resolvedSearchParams,
    (canonicalRange) =>
      routes.workspaceDetail(locationId, {
        ...(returnUrl === undefined ? {} : { returnUrl }),
        ...canonicalRange,
      }),
  );
  const apiClient = await createApiClient();
  const path = { locationId };
  const transactionQuery = {
    "Filter.LocationIds": [locationId],
    Limit: recentTransactionCount,
  };
  const [detailResponse, transactionsResponse] = await Promise.all([
    range.mode === "date"
      ? apiClient.GET("/locations/{locationId}/date-range", {
          params: {
            path,
            query: {
              "Range.Start": getDates(range.dateRange).start,
              "Range.End": getDates(range.dateRange).end,
              // Matches the transaction lists, which include later dates
              IncludeLater: true,
            },
          },
        })
      : apiClient.GET("/locations/{locationId}/accounting-period-range", {
          params: {
            path,
            query: {
              "Range.Start": periods.start,
              "Range.End": periods.end,
            },
          },
        }),
    range.mode === "date"
      ? apiClient.GET("/transactions/date-range", {
          params: {
            query: {
              ...transactionQuery,
              // No end, so transactions dated after today are listed too
              "Range.Start": getDates(range.dateRange).start,
            },
          },
        })
      : apiClient.GET("/transactions/accounting-period-range", {
          params: {
            query: {
              ...transactionQuery,
              "Range.Start": periods.start,
              "Range.End": periods.end,
            },
          },
        }),
  ]);
  if (detailResponse.response.status === 404) {
    redirect(workspaceUrl);
  }
  const { summary, months, accounts, funds } = unwrapApiResponse(
    detailResponse,
    "Failed to fetch location activity",
  );
  const { transactions } = unwrapApiResponse(
    transactionsResponse,
    "Failed to fetch location transactions",
  );
  const currentUrl = routes.workspaceDetail(locationId, {
    ...(returnUrl === undefined ? {} : { returnUrl }),
    ...range,
  });

  return (
    <PageLayout>
      <LocationDetailFilter
        location={{ id: summary.id, name: summary.name }}
        accountingPeriods={accountingPeriods}
        returnUrl={returnUrl ?? workspaceUrl}
        workspaceUrl={workspaceUrl}
      />
      <ResponsiveGrid columns={{ xs: 2, lg: 4 }}>
        <StatCard
          label="Spent"
          value={formatCurrency(summary.spent)}
          caption="Paid here in this range"
        />
        <StatCard
          label="Received"
          value={formatCurrency(summary.received)}
          caption="Income and refunds"
        />
        <StatCard
          label="Transactions"
          value={summary.transactionCount.toString()}
          caption={
            summary.transactionCount === 0
              ? "None in this range"
              : summary.spendingTransactionCount === 0
                ? "Nothing spent here"
                : `${formatCurrency(summary.spent / summary.spendingTransactionCount)} average spent`
          }
        />
        <StatCard
          label="Last activity"
          value={
            summary.lastActivity === null || summary.lastActivity === undefined
              ? "—"
              : formatShortDate(new Date(`${summary.lastActivity}T00:00:00`))
          }
          caption="Latest transaction in this range"
        />
      </ResponsiveGrid>
      <LocationMonthlyChart months={months} />
      <ResponsiveGrid columns={{ xs: 1, md: 2 }}>
        <LocationPaymentBreakdown
          title="Paid From"
          shares={accounts}
          emptyMessage="Nothing was paid here from an account in this range."
        />
        <LocationPaymentBreakdown
          title="Paid With"
          shares={funds}
          emptyMessage="No fund paid for anything here in this range."
        />
      </ResponsiveGrid>
      <ContentSurface>
        <Stack spacing={1.5}>
          <Stack
            direction="row"
            spacing={2}
            sx={{ alignItems: "center", justifyContent: "space-between" }}
          >
            <Typography variant="h5">Recent Transactions</Typography>
            {transactions.totalCount > recentTransactionCount ? (
              <Link
                href={transactionRoutes.workspace({
                  locationIds: [locationId],
                  ...(range.mode === "date"
                    ? { dateRange: range.dateRange }
                    : { periodRange: range.periodRange }),
                  returnUrl: currentUrl,
                })}
                style={{ textDecoration: "none" }}
              >
                <Button component="span" variant="outlined">
                  View all {transactions.totalCount}
                </Button>
              </Link>
            ) : null}
          </Stack>
          {transactions.items.length === 0 ? (
            <Typography variant="body2" color="text.secondary">
              No transactions name this location.
            </Typography>
          ) : (
            <RowList
              rows={transactions.items.map((transaction) => ({
                key: transaction.id,
                href: transactionRoutes.workspaceDetail(transaction.id, {
                  returnUrl: currentUrl,
                }),
                leading: formatShortDate(
                  new Date(`${transaction.date}T00:00:00`),
                ),
                title: getOtherSideOfLocation(transaction, summary.name),
                detail: formatNamesAndNote(
                  getTransactionFundNames(transaction),
                  transaction.note,
                ),
                value: formatCurrency(transaction.amount),
              }))}
            />
          )}
        </Stack>
      </ContentSurface>
    </PageLayout>
  );
};

export default LocationWorkspaceDetailPage;
