import createApiClient from "@/framework/data/createApiClient";
import dayjs from "dayjs";
import getDueByPeriod from "@/recurring-charges/getDueByPeriod";
import getPeriodsToEnter from "@/accounts/workspace/getPeriodsToEnter";
import unwrapApiResponse from "@/framework/data/unwrapApiResponse";

/**
 * Fetches the recurring charges that aren't entered yet in each accounting period that the user is likely still
 * entering.
 */
const getDueCharges = async function (): ReturnType<typeof getDueByPeriod> {
  const apiClient = await createApiClient();
  const { items: openPeriods } = unwrapApiResponse(
    await apiClient.GET("/accounting-periods", {
      params: { query: { "Filter.IsOpen": true } },
    }),
    "Failed to fetch accounting periods",
  );
  return getDueByPeriod(getPeriodsToEnter(openPeriods, dayjs()));
};

export default getDueCharges;
