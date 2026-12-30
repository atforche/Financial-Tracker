import type { components } from "@/framework/data/api";

/**
 * Type representing spending that happens on a regular schedule.
 */
type RecurringCharge = components["schemas"]["RecurringChargeModel"];

/**
 * Type representing a recurring charge with its history.
 */
type RecurringChargeDetail =
  components["schemas"]["RecurringChargeDetailModel"];

/**
 * Type representing one date that a recurring charge is still expected on.
 */
type RecurringChargeOccurrence =
  components["schemas"]["RecurringChargeOccurrenceModel"];

/**
 * Type representing which of a recurring charge's dates a transaction pays.
 */
type RecurringChargeLink = components["schemas"]["RecurringChargeLinkModel"];

/**
 * Type representing payments that look like a recurring charge which isn't set up yet.
 */
type RecurringChargeSuggestion =
  components["schemas"]["RecurringChargeSuggestionModel"];

/**
 * Type representing an account or location that a recurring charge sends money to.
 */
type RecurringChargeDestination =
  components["schemas"]["RecurringChargeDestinationModel"];

/**
 * Request to create a recurring charge.
 */
type CreateRecurringChargeRequest =
  components["schemas"]["CreateRecurringChargeModel"];

/**
 * Request to update a recurring charge.
 */
type UpdateRecurringChargeRequest =
  components["schemas"]["UpdateRecurringChargeModel"];

export { RecurringChargeIntervalUnitModel as IntervalUnit } from "@/framework/data/api";
export type {
  CreateRecurringChargeRequest,
  RecurringCharge,
  RecurringChargeDestination,
  RecurringChargeDetail,
  RecurringChargeLink,
  RecurringChargeOccurrence,
  RecurringChargeSuggestion,
  UpdateRecurringChargeRequest,
};
