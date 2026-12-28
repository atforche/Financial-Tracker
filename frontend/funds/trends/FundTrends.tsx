import type {
  FundsInAccountingPeriodRange,
  FundsInDateRange,
} from "@/funds/types";
import { dateTab, periodTab } from "@/balance-events/resolveEntityHistory";
import { getDates, getPeriods } from "@/framework/routes/dateRange";
import {
  getPageOffset,
  normalizePageValue,
  rowsPerPage,
} from "@/framework/view/pagination";
import {
  matchesTrendRange,
  resolveTrendRange,
} from "@/framework/routes/trendRange";
import {
  normalizeRequestedFundNames,
  shouldPersistFundNames,
} from "@/funds/trends/fundNameFilter";
import BalanceTrendCharts from "@/framework/charts/BalanceTrendCharts";
import FundBalanceStatCards from "@/funds/FundBalanceStatCards";
import FundTrendsFilter from "@/funds/trends/FundTrendsFilter";
import FundTrendsListFrame from "@/funds/trends/FundTrendsListFrame";
import type { FundTrendsSearchParams } from "@/funds/trends/helpers";
import type { JSX } from "react";
import PageLayout from "@/framework/view/PageLayout";
import createApiClient from "@/framework/data/createApiClient";
import getTrendSnapshot from "@/framework/charts/getTrendSnapshot";
import { redirect } from "next/navigation";
import routes from "@/funds/routes";
import { toRepeatedSearchParams } from "@/framework/routes/helpers";
import unwrapApiResponse from "@/framework/data/unwrapApiResponse";

/**
 * Props for the FundTrends component.
 */
interface FundTrendsProps {
  readonly searchParams: Promise<FundTrendsSearchParams>;
}

/**
 * Component that displays the Funds view.
 */
const FundTrends = async function ({
  searchParams,
}: FundTrendsProps): Promise<JSX.Element> {
  const resolvedSearchParams = await searchParams;
  const { returnUrl, sort, page, fundName } = resolvedSearchParams;

  const apiClient = await createApiClient();
  const accountingPeriodsPromise = apiClient.GET("/accounting-periods", {
    params: {
      query: {
        Limit: 500,
        Offset: 0,
      },
    },
  });
  const accountingPeriods = unwrapApiResponse(
    await accountingPeriodsPromise,
    "Failed to fetch accounting periods",
  );
  const isInOnboardingMode = accountingPeriods.items.length === 0;
  const range = resolveTrendRange(
    resolvedSearchParams,
    accountingPeriods.items,
  );
  const currentMode = range.mode;
  const currentFundNames = normalizeRequestedFundNames(
    toRepeatedSearchParams(fundName),
  );
  const currentPage = normalizePageValue(page);

  const persistedFilters = {
    ...(typeof sort === "string" ? { sort } : {}),
    ...(shouldPersistFundNames(currentFundNames)
      ? { fundName: currentFundNames }
      : {}),
  };

  if (!matchesTrendRange(resolvedSearchParams, range)) {
    redirect(routes.trends({ returnUrl, ...persistedFilters, ...range }));
  }

  const filterQuery = {
    ...(shouldPersistFundNames(currentFundNames)
      ? { "Filter.Names": [...currentFundNames] }
      : {}),
  };
  const fundQuery = {
    ...(typeof sort === "string" ? { Sort: sort } : {}),
    ...filterQuery,
    Limit: rowsPerPage,
    Offset: getPageOffset(currentPage),
  };
  const trends = await (async function (): Promise<
    FundsInDateRange | FundsInAccountingPeriodRange
  > {
    if (range.mode === "date") {
      const dates = getDates(range.dateRange);
      const rangeQuery = {
        "Range.Start": dates.start,
        "Range.End": dates.end,
      };
      return unwrapApiResponse(
        await apiClient.GET("/funds/date-range", {
          params: { query: { ...fundQuery, ...rangeQuery } },
        }),
        "Failed to load fund trends",
      );
    }
    const periods = getPeriods(range.periodRange, accountingPeriods.items);
    const rangeQuery =
      periods === null
        ? {}
        : { "Range.Start": periods.start, "Range.End": periods.end };
    return unwrapApiResponse(
      await apiClient.GET("/funds/accounting-period-range", {
        params: { query: { ...fundQuery, ...rangeQuery } },
      }),
      "Failed to load fund trends",
    );
  })();
  const currentRange =
    range.mode === "date"
      ? { dateRange: range.dateRange }
      : { periodRange: range.periodRange };
  const trendsUrl = routes.trends({
    returnUrl,
    mode: currentMode,
    ...persistedFilters,
    ...currentRange,
  });

  const snapshot = getTrendSnapshot(
    "accountingPeriods" in trends ? trends.accountingPeriods : [],
    "dates" in trends ? trends.dates : [],
    "dates" in trends ? (trends.openingBalance ?? null) : null,
    range.mode === "date" ? getDates(range.dateRange).start : null,
    { totalBalance: 0, totalAssignedBalance: 0, totalUnassignedBalance: 0 },
  );

  return (
    <PageLayout>
      <FundTrendsFilter
        accountingPeriods={accountingPeriods.items}
        availableFundNames={trends.availableFundNames}
        returnUrl={returnUrl}
      />
      <FundBalanceStatCards
        startingBalance={snapshot.startingBalance}
        endingBalance={snapshot.endingBalance}
        changeDescription={`since ${snapshot.startLabel}`}
      />
      <BalanceTrendCharts trends={trends} />
      <FundTrendsListFrame
        detailParams={{
          ...currentRange,
          tab: range.mode === "date" ? dateTab : periodTab,
          returnUrl: trendsUrl,
        }}
        data={trends.funds.items}
        isInOnboardingMode={isInOnboardingMode}
        totalCount={trends.funds.totalCount}
      />
    </PageLayout>
  );
};

export default FundTrends;
