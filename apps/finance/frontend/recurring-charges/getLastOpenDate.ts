import { compareAccountingPeriods } from "@/accounting-periods/helpers";
import createApiClient from "@/framework/data/createApiClient";
import dayjs from "dayjs";
import unwrapApiResponse from "@/framework/data/unwrapApiResponse";

/**
 * Fetches the last day of the latest open accounting period, or null when none is open.
 */
const getLastOpenDate = async function (): Promise<string | null> {
  const apiClient = await createApiClient();
  const { items } = unwrapApiResponse(
    await apiClient.GET("/accounting-periods", {
      params: { query: { "Filter.IsOpen": true } },
    }),
    "Failed to fetch accounting periods",
  );
  const latest = [...items].sort(compareAccountingPeriods).at(-1);
  return latest === undefined
    ? null
    : dayjs(new Date(latest.year, latest.month - 1))
        .endOf("month")
        .format("YYYY-MM-DD");
};

export default getLastOpenDate;
