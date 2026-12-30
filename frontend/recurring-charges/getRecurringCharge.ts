import type { RecurringChargeDetail } from "@/recurring-charges/types";
import createApiClient from "@/framework/data/createApiClient";
import dayjs from "dayjs";
import isEntityId from "@/framework/data/isEntityId";
import unwrapApiResponse from "@/framework/data/unwrapApiResponse";

/**
 * Fetches a recurring charge with the dates that aren't entered yet up to the end of this month, or null when it doesn't
 * exist.
 */
const getRecurringCharge = async function (
  recurringChargeId: string,
): Promise<RecurringChargeDetail | null> {
  if (!isEntityId(recurringChargeId)) {
    return null;
  }
  const apiClient = await createApiClient();
  const response = await apiClient.GET(
    "/recurring-charges/{recurringChargeId}",
    {
      params: {
        path: { recurringChargeId },
        query: { through: dayjs().endOf("month").format("YYYY-MM-DD") },
      },
    },
  );
  return response.response.status === 404
    ? null
    : unwrapApiResponse(response, "Failed to fetch the recurring charge");
};

export default getRecurringCharge;
