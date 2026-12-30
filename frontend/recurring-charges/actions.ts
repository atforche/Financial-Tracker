"use server";

import type {
  CreateRecurringChargeRequest,
  RecurringChargeSuggestion,
  UpdateRecurringChargeRequest,
} from "@/recurring-charges/types";
import type { WorkspaceActionState } from "@/framework/forms/workspaceAction";
import createApiClient from "@/framework/data/createApiClient";
import describeActionFailure from "@/framework/forms/describeActionFailure";
import mapActionError from "@/framework/forms/mapActionError";
import { revalidatePath } from "next/cache";

/**
 * State of saving a recurring charge from its form.
 */
interface SaveRecurringChargeState extends WorkspaceActionState {
  readonly accountErrors?: string | null;
  readonly destinationErrors?: string | null;
  readonly intervalErrors?: string | null;
  readonly nextDateErrors?: string | null;
}

/**
 * What to save from the form: a new recurring charge, or changes to an existing one.
 */
type SaveRecurringChargePayload =
  | {
      readonly recurringChargeId: null;
      readonly request: CreateRecurringChargeRequest;
    }
  | {
      readonly recurringChargeId: string;
      readonly request: UpdateRecurringChargeRequest;
    };

/**
 * A change to one date of a recurring charge.
 */
type RecurringChargeDateAction = "skip" | "unskip" | "resume";

/**
 * Refreshes every page, since recurring charges are listed on several.
 */
const revalidateAll = function (): void {
  revalidatePath("/", "layout");
};

/**
 * Creates or updates a recurring charge from its form.
 */
const saveRecurringCharge = async function (
  _: SaveRecurringChargeState,
  { recurringChargeId, request }: SaveRecurringChargePayload,
): Promise<SaveRecurringChargeState> {
  const client = await createApiClient();
  const { error } =
    recurringChargeId === null
      ? await client.POST("/recurring-charges", { body: request })
      : await client.POST("/recurring-charges/{recurringChargeId}", {
          params: { path: { recurringChargeId } },
          body: request,
        });
  if (error !== undefined) {
    return mapActionError(error, {
      account: "accountErrors",
      accountId: "accountErrors",
      destinations: "destinationErrors",
      interval: "intervalErrors",
      nextDate: "nextDateErrors",
    });
  }
  revalidateAll();
  return { success: true };
};

/**
 * Sets up a suggested recurring charge as it is, returning why it failed or null on success.
 */
const setUpSuggestion = async function (
  suggestion: RecurringChargeSuggestion,
): Promise<string | null> {
  const client = await createApiClient();
  const {
    accountId,
    destinations,
    intervalCount,
    intervalUnit,
    nextDate,
    transactionIds,
  } = suggestion;
  const { error } = await client.POST("/recurring-charges", {
    body: {
      accountId,
      destinations: destinations.map(
        ({ locationId, accountId: destinationId, fundId, amount }) => ({
          accountId: destinationId,
          location: locationId === null ? null : { locationId },
          fundId,
          amount,
        }),
      ),
      intervalCount,
      intervalUnit,
      nextDate,
      transactionIds,
    },
  });
  if (error !== undefined) {
    return describeActionFailure(
      error,
      "Unable to set up this recurring charge.",
    );
  }
  revalidateAll();
  return null;
};

/**
 * Stops suggesting that money goes to the same places regularly, returning why it failed or null on success.
 */
const dismissSuggestion = async function ({
  destinations,
}: RecurringChargeSuggestion): Promise<string | null> {
  const client = await createApiClient();
  const { error } = await client.POST(
    "/recurring-charges/suggestions/dismiss",
    {
      body: {
        accountIds: destinations.flatMap(({ accountId }) => accountId ?? []),
        locationIds: destinations.flatMap(({ locationId }) => locationId ?? []),
      },
    },
  );
  if (error !== undefined) {
    return describeActionFailure(error, "Unable to dismiss this suggestion.");
  }
  revalidateAll();
  return null;
};

/**
 * Skips a date of a recurring charge, expects a skipped one again, or resumes the charge from a date. Returns why it
 * failed or null on success.
 */
const changeRecurringChargeDate = async function (
  recurringChargeId: string,
  action: RecurringChargeDateAction,
  date: string,
): Promise<string | null> {
  const client = await createApiClient();
  const { error } = await client.POST(
    `/recurring-charges/{recurringChargeId}/${action}`,
    { params: { path: { recurringChargeId } }, body: { date } },
  );
  if (error !== undefined) {
    return describeActionFailure(
      error,
      "Unable to change this recurring charge.",
    );
  }
  revalidateAll();
  return null;
};

/**
 * Ends a recurring charge, returning why it failed or null on success.
 */
const endRecurringCharge = async function (
  recurringChargeId: string,
): Promise<string | null> {
  const client = await createApiClient();
  const { error } = await client.POST(
    "/recurring-charges/{recurringChargeId}/end",
    { params: { path: { recurringChargeId } } },
  );
  if (error !== undefined) {
    return describeActionFailure(error, "Unable to end this recurring charge.");
  }
  revalidateAll();
  return null;
};

/**
 * Deletes a recurring charge, returning why it failed or null on success.
 */
const deleteRecurringCharge = async function (
  recurringChargeId: string,
): Promise<string | null> {
  const client = await createApiClient();
  const { error } = await client.DELETE(
    "/recurring-charges/{recurringChargeId}",
    { params: { path: { recurringChargeId } } },
  );
  if (error !== undefined) {
    return describeActionFailure(
      error,
      "Unable to delete this recurring charge.",
    );
  }
  revalidateAll();
  return null;
};

export {
  changeRecurringChargeDate,
  deleteRecurringCharge,
  dismissSuggestion,
  endRecurringCharge,
  saveRecurringCharge,
  setUpSuggestion,
};
