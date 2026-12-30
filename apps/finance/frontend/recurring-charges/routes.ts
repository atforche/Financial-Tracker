import { buildUrl, objectToSearchParams } from "@/framework/routes/helpers";
import type { Route } from "next";

/**
 * Search parameters for the page that sets up a recurring charge.
 */
interface RecurringChargeCreateSearchParams {
  /**
   * A payment to start from, along with the others that it looks recurring with.
   */
  transactionId?: string;

  /**
   * The page to go back to afterwards, if not the list of recurring charges.
   */
  returnUrl?: string;
}

/**
 * App routes related to recurring charges.
 */
const routes = {
  workspace: (): Route => "/recurring-charges",
  create: (searchParams: RecurringChargeCreateSearchParams): Route =>
    buildUrl("/recurring-charges/create", objectToSearchParams(searchParams)),
  detail: (recurringChargeId: string): Route =>
    `/recurring-charges/${recurringChargeId}`,
  edit: (recurringChargeId: string): Route =>
    `/recurring-charges/${recurringChargeId}/edit`,
};

export type { RecurringChargeCreateSearchParams };
export default routes;
