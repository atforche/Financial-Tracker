import type { AccountingPeriod } from "@/accounting-periods/types";
import type { UsualSpending } from "@/locations/types";
import createApiClient from "@/framework/data/createApiClient";
import dayjs from "dayjs";
import getPeriodsToEnter from "@/accounts/workspace/getPeriodsToEnter";
import getUsualSpending from "@/locations/getUsualSpending";
import unwrapApiResponse from "@/framework/data/unwrapApiResponse";

/**
 * The payments that aren't entered yet in an accounting period.
 */
interface PeriodUsualSpending {
  readonly accountingPeriod: AccountingPeriod;
  readonly items: UsualSpending[];
}

/**
 * Fetches the payments that aren't entered yet in each accounting period that the user is likely still entering.
 */
const getUsualSpendingByPeriod = async function (): Promise<
  PeriodUsualSpending[]
> {
  const apiClient = await createApiClient();
  const { items: openPeriods } = unwrapApiResponse(
    await apiClient.GET("/accounting-periods", {
      params: { query: { "Filter.IsOpen": true } },
    }),
    "Failed to fetch accounting periods",
  );
  return Promise.all(
    getPeriodsToEnter(openPeriods, dayjs()).map(async (accountingPeriod) => ({
      accountingPeriod,
      items: await getUsualSpending(accountingPeriod),
    })),
  );
};

export default getUsualSpendingByPeriod;
