import type {
  AccountsInAccountingPeriodRange,
  AccountsInDateRange,
} from "@/accounts/types";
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
  normalizeAccountTypes,
  shouldPersistAccountTypes,
} from "@/accounts/accountTypeFilterHelpers";
import {
  normalizeRequestedAccountNames,
  shouldPersistAccountNames,
} from "@/accounts/accountNameFilterHelpers";
import AccountTrendsFilter from "@/accounts/trends/AccountTrendsFilter";
import AccountTrendsListFrame from "@/accounts/trends/AccountTrendsListFrame";
import type { AccountTrendsSearchParams } from "@/accounts/trends/helpers";
import BalanceStatCards from "@/accounts/BalanceStatCards";
import BalanceTrendCharts from "@/framework/charts/BalanceTrendCharts";
import type { JSX } from "react";
import PageLayout from "@/framework/view/PageLayout";
import createApiClient from "@/framework/data/createApiClient";
import getTrendSnapshot from "@/framework/charts/getTrendSnapshot";
import { periodTab } from "@/balance-events/resolveEntityHistory";
import { redirect } from "next/navigation";
import routes from "@/accounts/routes";
import { toRepeatedSearchParams } from "@/framework/routes/helpers";
import unwrapApiResponse from "@/framework/data/unwrapApiResponse";

/**
 * Props for the AccountTrends component.
 */
interface AccountTrendsProps {
  readonly searchParams: Promise<AccountTrendsSearchParams>;
}

/**
 * Component that displays the Accounts view.
 */
const AccountTrends = async function ({
  searchParams,
}: AccountTrendsProps): Promise<JSX.Element> {
  const resolvedSearchParams = await searchParams;
  const { returnUrl, sort, page, accountType, accountName } =
    resolvedSearchParams;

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
  const currentAccountTypes = normalizeAccountTypes(
    toRepeatedSearchParams(accountType),
  );
  const currentAccountNames = normalizeRequestedAccountNames(
    toRepeatedSearchParams(accountName),
  );
  const currentPage = normalizePageValue(page);

  const persistedFilters = {
    ...(typeof sort === "string" ? { sort } : {}),
    ...(shouldPersistAccountTypes(currentAccountTypes)
      ? { accountType: currentAccountTypes }
      : {}),
    ...(shouldPersistAccountNames(currentAccountNames)
      ? { accountName: currentAccountNames }
      : {}),
  };

  if (!matchesTrendRange(resolvedSearchParams, range)) {
    redirect(routes.trends({ returnUrl, ...persistedFilters, ...range }));
  }

  const filterQuery = {
    ...(shouldPersistAccountTypes(currentAccountTypes)
      ? { "Filter.Types": [...currentAccountTypes] }
      : {}),
    ...(shouldPersistAccountNames(currentAccountNames)
      ? { "Filter.Names": [...currentAccountNames] }
      : {}),
  };
  const accountQuery = {
    ...(typeof sort === "string" ? { Sort: sort } : {}),
    ...filterQuery,
    Limit: rowsPerPage,
    Offset: getPageOffset(currentPage),
  };
  const trends = await (async function (): Promise<
    AccountsInDateRange | AccountsInAccountingPeriodRange
  > {
    if (range.mode === "date") {
      const dates = getDates(range.dateRange);
      const rangeQuery = {
        "Range.Start": dates.start,
        "Range.End": dates.end,
      };
      return unwrapApiResponse(
        await apiClient.GET("/accounts/date-range", {
          params: { query: { ...accountQuery, ...rangeQuery } },
        }),
        "Failed to load account trends",
      );
    }
    const periods = getPeriods(range.periodRange, accountingPeriods.items);
    const rangeQuery =
      periods === null
        ? {}
        : { "Range.Start": periods.start, "Range.End": periods.end };
    return unwrapApiResponse(
      await apiClient.GET("/accounts/accounting-period-range", {
        params: { query: { ...accountQuery, ...rangeQuery } },
      }),
      "Failed to load account trends",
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
    {
      totalBalance: 0,
      totalTrackedBalance: 0,
      totalUntrackedBalance: 0,
      balanceByAccountType: [],
    },
  );

  return (
    <PageLayout>
      <AccountTrendsFilter
        accountingPeriods={accountingPeriods.items}
        availableAccountNames={trends.availableAccountNames}
        returnUrl={returnUrl}
      />
      <BalanceStatCards
        openingBalance={snapshot.startingBalance}
        closingBalance={snapshot.endingBalance}
        totalLabel="Total balance"
        changeDescription={`since ${snapshot.startLabel}`}
      />
      <BalanceTrendCharts trends={trends} />
      <AccountTrendsListFrame
        detailParams={{
          ...currentRange,
          ...(range.mode === "date" ? {} : { tab: periodTab }),
          returnUrl: trendsUrl,
        }}
        data={trends.accounts.items}
        isInOnboardingMode={isInOnboardingMode}
        totalCount={trends.accounts.totalCount}
      />
    </PageLayout>
  );
};

export default AccountTrends;
