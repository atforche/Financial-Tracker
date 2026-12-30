import type { RecurringChargeSuggestion } from "@/recurring-charges/types";
import createApiClient from "@/framework/data/createApiClient";
import dayjs from "dayjs";
import unwrapApiResponse from "@/framework/data/unwrapApiResponse";

/**
 * Fetches the charges that recent spending looks like but that aren't set up yet.
 */
const getRecurringChargeSuggestions = async function (): Promise<
  RecurringChargeSuggestion[]
> {
  const apiClient = await createApiClient();
  return unwrapApiResponse(
    await apiClient.GET("/recurring-charges/suggestions", {
      params: { query: { today: dayjs().format("YYYY-MM-DD") } },
    }),
    "Failed to fetch suggested recurring charges",
  );
};

export default getRecurringChargeSuggestions;
