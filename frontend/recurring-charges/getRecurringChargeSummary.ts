import {
  type RecurringChargePayer,
  type RecurringChargeSummary,
  summarizeRecurringCharges,
} from "@/recurring-charges/helpers";
import type { AccountingPeriod } from "@/accounting-periods/types";
import createApiClient from "@/framework/data/createApiClient";
import getDueByPeriod from "@/recurring-charges/getDueByPeriod";
import unwrapApiResponse from "@/framework/data/unwrapApiResponse";

/**
 * Fetches what recurring charges take from an account or fund, and what is still due in an accounting period. Returns
 * null when there are none, or when the period is closed, because they say nothing about how the past went.
 */
const getRecurringChargeSummary = async function (
  payer: RecurringChargePayer,
  accountingPeriod: AccountingPeriod,
): Promise<RecurringChargeSummary | null> {
  if (!accountingPeriod.isOpen) {
    return null;
  }
  const apiClient = await createApiClient();
  const [response, [due]] = await Promise.all([
    apiClient.GET("/recurring-charges"),
    getDueByPeriod([accountingPeriod]),
  ]);
  const summary = summarizeRecurringCharges(
    unwrapApiResponse(response, "Failed to fetch recurring charges"),
    due?.occurrences ?? [],
    payer,
  );
  return summary.charges.length === 0 ? null : summary;
};

export default getRecurringChargeSummary;
