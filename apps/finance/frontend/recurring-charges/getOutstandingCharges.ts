import type { RecurringChargeOccurrence } from "@/recurring-charges/types";
import createApiClient from "@/framework/data/createApiClient";
import unwrapApiResponse from "@/framework/data/unwrapApiResponse";

/**
 * Fetches the dates of recurring charges that aren't entered yet, up to and including the provided one, earliest first.
 */
const getOutstandingCharges = async function (
  through: string,
): Promise<RecurringChargeOccurrence[]> {
  const apiClient = await createApiClient();
  return unwrapApiResponse(
    await apiClient.GET("/recurring-charges/outstanding", {
      params: { query: { through } },
    }),
    "Failed to fetch recurring charges",
  );
};

export default getOutstandingCharges;
