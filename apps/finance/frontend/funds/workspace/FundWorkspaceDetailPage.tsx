import type {
  FundBalanceEvent,
  FundsInAccountingPeriodRange,
} from "@/funds/types";
import type { FundGoal, FundGoalProgress } from "@/fund-goals/types";
import resolveEntityHistory, {
  dateTab,
  periodTab,
} from "@/balance-events/resolveEntityHistory";
import BalanceDateRangeFilter from "@/balance-events/BalanceDateRangeFilter";
import type { BalanceEventTotals } from "@/balance-events/types";
import BalancePeriodRangeFilter from "@/balance-events/BalancePeriodRangeFilter";
import BalanceTrendChart from "@/framework/charts/BalanceTrendChart";
import EntityHistoryLayout from "@/balance-events/EntityHistoryLayout";
import EntityTransactionList from "@/balance-events/EntityTransactionList";
import FundDetailActions from "@/funds/workspace/FundDetailActions";
import FundGoalHistory from "@/fund-goals/FundGoalHistory";
import type { FundWorkspaceSearchParams } from "@/funds/workspace/types";
import type { JSX } from "react";
import { buildBalanceTrendChartPoints } from "@/framework/charts/balanceTrendHelpers";
import createApiClient from "@/framework/data/createApiClient";
import { getCurrencyDifference } from "@/framework/currencyHelpers";
import getDateSummary from "@/balance-events/getDateSummary";
import getDetailViewParams from "@/balance-events/getDetailViewParams";
import isEntityId from "@/framework/data/isEntityId";
import isFundGoalMet from "@/fund-goals/isFundGoalMet";
import { redirect } from "next/navigation";
import routes from "@/funds/routes";
import transactionRoutes from "@/transactions/routes";
import unwrapApiResponse from "@/framework/data/unwrapApiResponse";

/**
 * Props for the FundWorkspaceDetailPage component.
 */
interface FundWorkspaceDetailPageProps {
  readonly params: Promise<{ fundId: string }>;
  readonly searchParams: Promise<FundWorkspaceSearchParams>;
}

/**
 * The API client used to fetch a fund's activity.
 */
type ApiClient = Awaited<ReturnType<typeof createApiClient>>;

/**
 * A fund's activity across a date range.
 */
interface DateActivity {
  readonly events: FundBalanceEvent[];
  readonly totals: BalanceEventTotals;
}

/**
 * A fund's totals, balances, and goals across an accounting period range.
 */
interface PeriodActivity {
  readonly totals: Pick<
    BalanceEventTotals,
    "totalInflow" | "totalOutflow" | "accountingPeriods"
  >;
  readonly balances: FundsInAccountingPeriodRange["accountingPeriods"];
  readonly entries: readonly {
    readonly goal: FundGoal;
    readonly progress: FundGoalProgress;
  }[];
}

/**
 * Fetches a fund's activity across a date range.
 */
const getDateActivity = async function (
  apiClient: ApiClient,
  fundId: string,
  dates: {
    readonly start: string;
    readonly end: string;
    readonly afterEnd: string;
  },
): Promise<DateActivity> {
  const query = { "Filter.Ids": [fundId] };
  // Later activity is kept apart so the chart and totals still end today
  const [response, laterResponse] = await Promise.all([
    apiClient.GET("/funds/balance-events/date-range/with-totals", {
      params: {
        query: {
          ...query,
          "Range.Start": dates.start,
          "Range.End": dates.end,
          IncludePending: true,
        },
      },
    }),
    apiClient.GET("/funds/balance-events/date-range/with-totals", {
      params: { query: { ...query, "Range.Start": dates.afterEnd } },
    }),
  ]);
  const { events, totals } = unwrapApiResponse(
    response,
    "Failed to fetch fund activity",
  );
  const { events: laterEvents } = unwrapApiResponse(
    laterResponse,
    "Failed to fetch later fund activity",
  );
  return { events: [...laterEvents, ...events], totals };
};

/**
 * Fetches a fund's totals, balances, and goals across an accounting period range.
 */
const getPeriodActivity = async function (
  apiClient: ApiClient,
  fund: { readonly id: string },
  periods: { readonly start: string; readonly end: string },
): Promise<PeriodActivity> {
  const range = { "Range.Start": periods.start, "Range.End": periods.end };
  const eventQuery = { ...range, "Filter.FundIds": [fund.id] };
  const [totalsResponse, balancesResponse, goalsResponse] = await Promise.all([
    apiClient.GET("/fund-goals/balance-events/accounting-period-range/totals", {
      params: { query: eventQuery },
    }),
    apiClient.GET("/funds/accounting-period-range", {
      params: { query: { ...range, "Filter.Ids": [fund.id] } },
    }),
    apiClient.GET("/fund-goals/fund/{fundId}/history", {
      params: { path: { fundId: fund.id }, query: range },
    }),
  ]);
  const entries = unwrapApiResponse(
    goalsResponse,
    "Failed to fetch fund goal history",
  );
  return {
    totals: unwrapApiResponse(
      totalsResponse,
      "Failed to fetch fund activity totals",
    ),
    balances: unwrapApiResponse(
      balancesResponse,
      "Failed to fetch fund periods",
    ).accountingPeriods,
    entries,
  };
};

/**
 * Displays one fund across a range of dates or accounting periods. Only the period view shows goals.
 */
const FundWorkspaceDetailPage = async function ({
  params,
  searchParams,
}: FundWorkspaceDetailPageProps): Promise<JSX.Element> {
  const { fundId } = await params;
  const resolvedSearchParams = await searchParams;
  const { search } = resolvedSearchParams;
  const workspaceParams = search === undefined ? {} : { search };
  const workspaceUrl = routes.workspace(workspaceParams);
  if (!isEntityId(fundId)) {
    redirect(workspaceUrl);
  }
  const apiClient = await createApiClient();
  // Only the By Period view needs the accounting periods
  const [periodsResponse, fundsResponse] = await Promise.all([
    resolvedSearchParams.tab === dateTab
      ? null
      : apiClient.GET("/accounting-periods", {
          params: {
            query: { Limit: 500 },
          },
        }),
    apiClient.GET("/funds/with-balances", {
      params: { query: { "Filter.Ids": [fundId] } },
    }),
  ]);
  const periods =
    periodsResponse === null
      ? []
      : unwrapApiResponse(periodsResponse, "Failed to fetch accounting periods")
          .items;
  const [fund] = unwrapApiResponse(
    fundsResponse,
    "Failed to fetch funds",
  ).items;
  if (fund === undefined) {
    redirect(workspaceUrl);
  }

  const currentUrl = routes.workspaceDetail(fundId, {
    ...workspaceParams,
    ...getDetailViewParams(resolvedSearchParams),
  });
  const {
    view,
    dateRange,
    dates,
    periodRange,
    periods: selectedPeriods,
  } = resolveEntityHistory(resolvedSearchParams, periods, periodTab);
  const dateActivity =
    view === "date" ? await getDateActivity(apiClient, fundId, dates) : null;
  const periodActivity =
    view === "period" && selectedPeriods !== null
      ? await getPeriodActivity(apiClient, fund, selectedPeriods)
      : null;
  const firstPeriod = periodActivity?.balances.at(0);
  const lastPeriod = periodActivity?.balances.at(-1);
  const summary =
    dateActivity !== null
      ? getDateSummary(dateActivity.totals, fund.currentBalance.postedBalance)
      : periodActivity === null ||
          firstPeriod === undefined ||
          lastPeriod === undefined
        ? null
        : {
            openingBalance: firstPeriod.openingBalance.totalBalance,
            closingBalance: lastPeriod.closingBalance.totalBalance,
            totals: periodActivity.totals,
            goalsMet: {
              met: periodActivity.entries.filter(({ progress }) =>
                isFundGoalMet(progress),
              ).length,
              total: periodActivity.entries.length,
            },
          };

  return (
    <EntityHistoryLayout
      entityName="fund"
      name={fund.name}
      subtitle={fund.description === "" ? null : fund.description}
      back={{ href: workspaceUrl, label: "Back to Funds" }}
      returnUrl={resolvedSearchParams.returnUrl}
      actions={
        <FundDetailActions
          fund={fund}
          redirectUrl={currentUrl}
          deleteRedirectUrl={workspaceUrl}
        />
      }
      view={view}
      defaultView={periodTab}
      dateFilter={<BalanceDateRangeFilter value={dateRange} />}
      periodFilter={
        selectedPeriods === null ? null : (
          <BalancePeriodRangeFilter value={periodRange} />
        )
      }
      summary={summary}
    >
      {dateActivity === null ? null : (
        <BalanceTrendChart
          chartPoints={buildBalanceTrendChartPoints({
            mode: "Date",
            accountingPeriods: null,
            dates: dateActivity.totals.dates ?? [],
            ...(dateActivity.totals.granularity === null ||
            dateActivity.totals.granularity === undefined
              ? {}
              : { granularity: dateActivity.totals.granularity }),
          })}
          title="Balance"
          emptyMessage="No posted balance movement is available in this range."
          xAxisLabel="Date"
          yAxisLabel="Fund Balance"
        />
      )}
      {periodActivity === null ? null : (
        <FundGoalHistory
          entries={periodActivity.entries}
          totals={periodActivity.totals.accountingPeriods ?? []}
          changes={
            new Map(
              periodActivity.balances.map((item) => [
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
      {dateActivity === null ? null : (
        <EntityTransactionList
          entityName="fund"
          events={dateActivity.events}
          returnUrl={currentUrl}
          addTransactionHref={transactionRoutes.workspaceCreate({
            fundIds: [fund.id],
            returnUrl: currentUrl,
          })}
        />
      )}
    </EntityHistoryLayout>
  );
};

export default FundWorkspaceDetailPage;
