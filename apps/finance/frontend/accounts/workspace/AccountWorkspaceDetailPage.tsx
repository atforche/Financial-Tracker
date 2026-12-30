import resolveEntityHistory, {
  dateTab,
  periodTab,
} from "@/balance-events/resolveEntityHistory";
import AccountDetailActions from "@/accounts/workspace/AccountDetailActions";
import AccountGoalHistory from "@/account-goals/AccountGoalHistory";
import { AccountType } from "@/accounts/types";
import type { AccountWorkspaceSearchParams } from "@/accounts/workspace/types";
import BalanceDateRangeFilter from "@/balance-events/BalanceDateRangeFilter";
import BalancePeriodList from "@/balance-events/BalancePeriodList";
import BalancePeriodRangeFilter from "@/balance-events/BalancePeriodRangeFilter";
import BalanceTrendChart from "@/framework/charts/BalanceTrendChart";
import EntityHistoryLayout from "@/balance-events/EntityHistoryLayout";
import EntityTransactionList from "@/balance-events/EntityTransactionList";
import type { JSX } from "react";
import OutstandingChargeList from "@/recurring-charges/OutstandingChargeList";
import accountingPeriodRoutes from "@/accounting-periods/routes";
import { buildBalanceTrendChartPoints } from "@/framework/charts/balanceTrendHelpers";
import { countDueSoon } from "@/recurring-charges/helpers";
import createApiClient from "@/framework/data/createApiClient";
import dayjs from "dayjs";
import { getCurrencyDifference } from "@/framework/currencyHelpers";
import getDateSummary from "@/balance-events/getDateSummary";
import getDetailViewParams from "@/balance-events/getDetailViewParams";
import getDueCharges from "@/accounts/workspace/getDueCharges";
import { isDebtAccountType } from "@/accounts/helpers";
import isEntityId from "@/framework/data/isEntityId";
import { redirect } from "next/navigation";
import routes from "@/accounts/routes";
import transactionRoutes from "@/transactions/routes";
import unwrapApiResponse from "@/framework/data/unwrapApiResponse";

/**
 * Props for the AccountWorkspaceDetailPage component.
 */
interface AccountWorkspaceDetailPageProps {
  readonly params: Promise<{
    accountId: string;
  }>;
  readonly searchParams: Promise<AccountWorkspaceSearchParams>;
}

/**
 * Displays one account across a range of dates or accounting periods. Only the period view shows goals.
 */
const AccountWorkspaceDetailPage = async function ({
  params,
  searchParams,
}: AccountWorkspaceDetailPageProps): Promise<JSX.Element> {
  const { accountId } = await params;
  const resolvedSearchParams = await searchParams;
  const { search, accountType, institution } = resolvedSearchParams;
  const workspaceUrl = routes.workspace({
    ...(search === undefined ? {} : { search }),
    ...(accountType === undefined ? {} : { accountType }),
    ...(institution === undefined ? {} : { institution }),
  });
  if (!isEntityId(accountId)) {
    redirect(workspaceUrl);
  }
  const apiClient = await createApiClient();
  // Only the By Period view needs the accounting periods
  const [periodsResponse, accountsResponse, dueCharges] = await Promise.all([
    resolvedSearchParams.tab === periodTab
      ? apiClient.GET("/accounting-periods", {
          params: {
            query: { Limit: 500 },
          },
        })
      : null,
    apiClient.GET("/accounts/with-balances", {
      params: { query: { "Filter.Ids": [accountId] } },
    }),
    // Only the By Period view doesn't list transactions
    resolvedSearchParams.tab === periodTab ? [] : getDueCharges(),
  ]);
  const periods =
    periodsResponse === null
      ? []
      : unwrapApiResponse(periodsResponse, "Failed to fetch accounting periods")
          .items;
  const [account] = unwrapApiResponse(
    accountsResponse,
    "Failed to fetch accounts",
  ).items;
  if (account === undefined) {
    redirect(workspaceUrl);
  }

  const currentUrl = routes.workspaceDetail(accountId, {
    ...(search === undefined ? {} : { search }),
    ...(accountType === undefined ? {} : { accountType }),
    ...(institution === undefined ? {} : { institution }),
    ...getDetailViewParams(resolvedSearchParams),
  });
  const {
    view,
    dateRange,
    dates,
    periodRange,
    periods: selectedPeriods,
  } = resolveEntityHistory(resolvedSearchParams, periods, dateTab);
  const isIncreaseGood = !isDebtAccountType(account.type);
  // Range summaries are net balances for adding accounts together, where debt is negative. One account shows what it holds.
  const toAccountBalance = (balance: number): number =>
    isIncreaseGood ? balance : 0 - balance;
  const hasGoals = account.type === AccountType.Standard;
  const dateActivity =
    view === "date"
      ? unwrapApiResponse(
          await apiClient.GET(
            "/accounts/{accountId}/balance-events/with-totals",
            {
              params: {
                path: { accountId },
                query: {
                  "Range.Start": dates.start,
                  "Range.End": dates.end,
                  IncludePending: true,
                },
              },
            },
          ),
          "Failed to fetch account activity",
        )
      : null;
  // Kept apart from the range's activity so the chart and totals still end today
  const laterActivity =
    view === "date"
      ? unwrapApiResponse(
          await apiClient.GET(
            "/accounts/{accountId}/balance-events/with-totals",
            {
              params: {
                path: { accountId },
                query: { "Range.Start": dates.afterEnd },
              },
            },
          ),
          "Failed to fetch later account activity",
        )
      : null;
  const events = [
    ...(laterActivity?.events ?? []),
    ...(dateActivity?.events ?? []),
  ];
  const netTotals =
    dateActivity?.totals ??
    (selectedPeriods === null
      ? null
      : unwrapApiResponse(
          await apiClient.GET("/accounts/{accountId}/balance-events/totals", {
            params: {
              path: { accountId },
              query: { AccountingPeriodIds: [...selectedPeriods.ids] },
            },
          }),
          "Failed to fetch account activity totals",
        ));
  const totals =
    netTotals === null
      ? null
      : {
          ...netTotals,
          openingBalance:
            netTotals.openingBalance === null ||
            netTotals.openingBalance === undefined
              ? null
              : toAccountBalance(netTotals.openingBalance),
          dates: (netTotals.dates ?? []).map((item) => ({
            ...item,
            totalBalance: toAccountBalance(item.totalBalance),
          })),
        };

  const [balancesResponse, goalsResponse] =
    view === "date" || selectedPeriods === null
      ? [null, null]
      : await Promise.all([
          apiClient.GET("/accounts/accounting-period-range", {
            params: {
              query: {
                "Range.Start": selectedPeriods.start,
                "Range.End": selectedPeriods.end,
                "Filter.Ids": [accountId],
              },
            },
          }),
          hasGoals
            ? apiClient.GET("/account-goals/account/{accountId}/history", {
                params: {
                  path: { accountId },
                  query: {
                    "Range.Start": selectedPeriods.start,
                    "Range.End": selectedPeriods.end,
                  },
                },
              })
            : null,
        ]);
  const periodBalances =
    balancesResponse === null
      ? []
      : unwrapApiResponse(
          balancesResponse,
          "Failed to fetch account periods",
        ).accountingPeriods.map((item) => ({
          ...item,
          openingBalance: {
            ...item.openingBalance,
            totalBalance: toAccountBalance(item.openingBalance.totalBalance),
          },
          closingBalance: {
            ...item.closingBalance,
            totalBalance: toAccountBalance(item.closingBalance.totalBalance),
          },
        }));
  const goalEntries =
    goalsResponse === null
      ? null
      : unwrapApiResponse(
          goalsResponse,
          "Failed to fetch account goal history",
        );
  const firstPeriod = periodBalances.at(0);
  const lastPeriod = periodBalances.at(-1);
  const summary =
    totals === null
      ? null
      : view === "date"
        ? getDateSummary(totals, account.currentBalance.postedBalance)
        : firstPeriod === undefined || lastPeriod === undefined
          ? null
          : {
              openingBalance: firstPeriod.openingBalance.totalBalance,
              closingBalance: lastPeriod.closingBalance.totalBalance,
              totals,
              ...(goalEntries === null
                ? {}
                : {
                    goalsMet: {
                      met: goalEntries.filter(
                        ({ progress }) => progress.isSatisfied,
                      ).length,
                      total: goalEntries.length,
                    },
                  }),
            };

  const accountDueCharges = dueCharges.map((period) => ({
    ...period,
    occurrences: period.occurrences.filter(
      ({ recurringCharge }) => recurringCharge.accountId === account.id,
    ),
  }));
  return (
    <EntityHistoryLayout
      entityName="account"
      name={account.name}
      subtitle={account.financialInstitution ?? null}
      back={{ href: workspaceUrl, label: "Back to Accounts" }}
      returnUrl={resolvedSearchParams.returnUrl}
      isIncreaseGood={isIncreaseGood}
      actions={
        <AccountDetailActions
          account={account}
          redirectUrl={currentUrl}
          deleteRedirectUrl={workspaceUrl}
        />
      }
      view={view}
      defaultView={dateTab}
      dateFilter={<BalanceDateRangeFilter value={dateRange} />}
      periodFilter={
        selectedPeriods === null ? null : (
          <BalancePeriodRangeFilter value={periodRange} />
        )
      }
      summary={summary}
    >
      {view === "date" ? (
        <BalanceTrendChart
          chartPoints={buildBalanceTrendChartPoints({
            mode: "Date",
            accountingPeriods: null,
            dates: totals?.dates ?? [],
            ...(totals?.granularity === null ||
            totals?.granularity === undefined
              ? {}
              : { granularity: totals.granularity }),
          })}
          title="Balance"
          emptyMessage="No posted balance movement is available in this range."
          xAxisLabel="Date"
          yAxisLabel="Posted Balance"
        />
      ) : goalEntries === null ? (
        <>
          <BalanceTrendChart
            chartPoints={buildBalanceTrendChartPoints({
              mode: "AccountingPeriod",
              accountingPeriods: periodBalances.map((item) => ({
                accountingPeriodId: item.accountingPeriod.id,
                accountingPeriodName: item.accountingPeriod.name,
                year: item.accountingPeriod.year,
                month: item.accountingPeriod.month,
                totalOpeningBalance: item.openingBalance.totalBalance,
                totalClosingBalance: item.closingBalance.totalBalance,
              })),
              dates: null,
            })}
            title="Balance"
            emptyMessage="No accounting periods are available in this range."
            xAxisLabel="Accounting Period"
            yAxisLabel="Closing Balance"
          />
          <BalancePeriodList
            isIncreaseGood={isIncreaseGood}
            periods={periodBalances.toReversed().map((item) => ({
              id: item.accountingPeriod.id,
              name: item.accountingPeriod.name,
              href: accountingPeriodRoutes.accountDetail(
                item.accountingPeriod.id,
                accountId,
                { returnUrl: currentUrl },
              ),
              openingBalance: item.openingBalance.totalBalance,
              closingBalance: item.closingBalance.totalBalance,
            }))}
          />
        </>
      ) : (
        <AccountGoalHistory
          entries={goalEntries}
          changes={
            new Map(
              periodBalances.map((item) => [
                item.accountingPeriod.id,
                getCurrencyDifference(
                  item.closingBalance.totalBalance,
                  item.openingBalance.totalBalance,
                ),
              ]),
            )
          }
          redirectUrl={currentUrl}
        />
      )}
      {view === "date" ? (
        <EntityTransactionList
          entityName="account"
          events={events}
          returnUrl={currentUrl}
          addTransactionHref={transactionRoutes.workspaceCreate({
            accountIds: [account.id],
            returnUrl: currentUrl,
          })}
        >
          {accountDueCharges.map(
            ({ accountingPeriodId, title, occurrences }) => (
              <OutstandingChargeList
                key={accountingPeriodId}
                title={title}
                occurrences={occurrences}
                initialCount={countDueSoon(occurrences, dayjs())}
                returnUrl={currentUrl}
              />
            ),
          )}
        </EntityTransactionList>
      ) : null}
    </EntityHistoryLayout>
  );
};

export default AccountWorkspaceDetailPage;
