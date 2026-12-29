import type { UsualSpending } from "@/locations/types";
import createApiClient from "@/framework/data/createApiClient";
import unwrapApiResponse from "@/framework/data/unwrapApiResponse";

/**
 * Fetches the payments that an accounting period will likely have but that aren't entered yet. A closed period has none,
 * because nothing can be entered in it.
 */
const getUsualSpending = async function (accountingPeriod: {
  readonly id: string;
  readonly isOpen: boolean;
}): Promise<UsualSpending[]> {
  if (!accountingPeriod.isOpen) {
    return [];
  }
  const apiClient = await createApiClient();
  return unwrapApiResponse(
    await apiClient.GET("/locations/usual-spending", {
      params: { query: { accountingPeriodId: accountingPeriod.id } },
    }),
    "Failed to fetch usual spending",
  );
};

export default getUsualSpending;
