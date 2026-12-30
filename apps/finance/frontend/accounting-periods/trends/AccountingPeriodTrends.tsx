import { getPeriods, parsePeriodRange } from "@/framework/routes/dateRange";
import AccountingPeriodCard from "@/accounting-periods/workspace/AccountingPeriodCard";
import AccountingPeriodProgressCard from "@/accounting-periods/workspace/AccountingPeriodProgressCard";
import AccountingPeriodTrendsFilter from "@/accounting-periods/trends/AccountingPeriodTrendsFilter";
import BalanceStatCards from "@/accounts/BalanceStatCards";
import BalanceTrendCharts from "@/framework/charts/BalanceTrendCharts";
import CardResponsiveGrid from "@/framework/view/CardResponsiveGrid";
import type { JSX } from "react";
import PageLayout from "@/framework/view/PageLayout";
import SignedChange from "@/framework/view/SignedChange";
import createApiClient from "@/framework/data/createApiClient";
import { getCurrencyDifference } from "@/framework/currencyHelpers";
import routes from "@/accounting-periods/routes";
import { sumProgress } from "@/accounting-periods/trends/helpers";
import unwrapApiResponse from "@/framework/data/unwrapApiResponse";

/**
 * Search parameters for the AccountingPeriodTrends component.
 */
interface AccountingPeriodTrendsSearchParams {
  periodRange?: string;
}

/**
 * Props for the AccountingPeriodTrends component.
 */
interface AccountingPeriodTrendsProps {
  readonly searchParams: Promise<AccountingPeriodTrendsSearchParams>;
}

/**
 * Displays how balances, income, Fund Goal contributions, and spending went across a range of accounting periods,
 * along with each period in the range.
 */
const AccountingPeriodTrends = async function ({
  searchParams,
}: AccountingPeriodTrendsProps): Promise<JSX.Element> {
  const periodRange = parsePeriodRange((await searchParams).periodRange);
  const apiClient = await createApiClient();
  const accountingPeriods = unwrapApiResponse(
    await apiClient.GET("/accounting-periods", {
      params: {
        query: { Limit: 500 },
      },
    }),
    "Failed to fetch accounting periods",
  ).items;

  const periods = getPeriods(periodRange, accountingPeriods);
  const filter = (
    <AccountingPeriodTrendsFilter
      periodRange={periodRange}
      hasPeriods={periods !== null}
    />
  );
  if (periods === null) {
    return <PageLayout>{filter}</PageLayout>;
  }

  const query = { "Range.Start": periods.start, "Range.End": periods.end };
  const [rangeResponse, accountsResponse, fundsResponse] = await Promise.all([
    apiClient.GET("/accounting-periods/range", { params: { query } }),
    apiClient.GET("/accounts/accounting-period-range", {
      params: { query: { ...query, Limit: 1 } },
    }),
    apiClient.GET("/funds/accounting-period-range", {
      params: { query: { ...query, Limit: 1 } },
    }),
  ]);
  const range = unwrapApiResponse(
    rangeResponse,
    "Failed to fetch accounting period range",
  );
  const accountBalances = unwrapApiResponse(
    accountsResponse,
    "Failed to fetch account balance trends",
  ).accountingPeriods;
  const fundBalances = unwrapApiResponse(
    fundsResponse,
    "Failed to fetch fund balance trends",
  ).accountingPeriods;
  const firstAccounts = accountBalances.at(0);
  const lastAccounts = accountBalances.at(-1);
  const firstFunds = fundBalances.at(0);
  const lastFunds = fundBalances.at(-1);

  return (
    <PageLayout>
      {filter}
      {firstAccounts === undefined ||
      lastAccounts === undefined ||
      firstFunds === undefined ||
      lastFunds === undefined ? null : (
        <BalanceStatCards
          openingBalance={firstAccounts.openingBalance}
          closingBalance={lastAccounts.closingBalance}
          unassignedBalance={lastFunds.closingBalance.totalUnassignedBalance}
          unassignedCaption={
            <>
              <SignedChange
                amount={getCurrencyDifference(
                  lastFunds.closingBalance.totalUnassignedBalance,
                  firstFunds.openingBalance.totalUnassignedBalance,
                )}
              />{" "}
              over this range
            </>
          }
          changeDescription="over this range"
        />
      )}
      <AccountingPeriodProgressCard
        accountingPeriod={sumProgress(range.accountingPeriods)}
        totalSpending={range.totalSpending}
      />
      <BalanceTrendCharts trends={{ accountingPeriods: accountBalances }} />
      <CardResponsiveGrid minimumColumnWidth={280} spacing={2}>
        {range.accountingPeriods.toReversed().map((period) => (
          <AccountingPeriodCard
            key={period.id}
            period={period}
            returnUrl={routes.trends({ periodRange })}
          />
        ))}
      </CardResponsiveGrid>
    </PageLayout>
  );
};

export type { AccountingPeriodTrendsSearchParams };
export default AccountingPeriodTrends;
