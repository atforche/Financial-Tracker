"use server";

import type { Grant } from "@/users/types";
import { UserStatusModel } from "@/framework/data/api";
import createApiClient from "@/framework/data/createApiClient";
import describeActionFailure from "@shared/ui/forms/describeActionFailure";
import mapActionError from "@shared/ui/forms/mapActionError";
import { revalidatePath } from "next/cache";

/**
 * What creating an invitation returns: nothing on success, or why it failed, by field where the API says which.
 */
interface InvitationResult {
  readonly succeeded: boolean;
  readonly errorTitle?: string | null;
  readonly unmappedErrors?: string | null;
  readonly email?: string | null;
  readonly expiresAt?: string | null;
}

/**
 * Invites someone by email, with the apps and roles they start with. The hub sends no email.
 */
const createInvitation = async function (invitation: {
  readonly email: string;
  readonly isAdministrator: boolean;
  readonly grants: readonly Grant[];
  readonly expiresAt: string | null;
}): Promise<InvitationResult> {
  const client = await createApiClient();
  const { error } = await client.POST("/invitations", {
    body: {
      email: invitation.email.trim(),
      isAdministrator: invitation.isAdministrator,
      grants: [...invitation.grants],
      expiresAt: invitation.expiresAt,
    },
  });
  if (error !== undefined) {
    return {
      succeeded: false,
      ...mapActionError(error, { email: "email", expiresAt: "expiresAt" }),
    };
  }
  revalidatePath("/users", "layout");
  return { succeeded: true };
};

/**
 * Revokes a pending invitation, returning why it failed or null on success.
 */
const revokeInvitation = async function (
  invitationId: string,
): Promise<string | null> {
  const client = await createApiClient();
  const { error } = await client.DELETE("/invitations/{invitationId}", {
    params: { path: { invitationId } },
  });
  if (error !== undefined) {
    return describeActionFailure(error, "Unable to revoke this invitation.");
  }
  revalidatePath("/users", "layout");
  return null;
};

/**
 * Gives a user a role in an app, or with a null role removes their access, returning why it failed or null.
 */
const setGrant = async function (
  userId: string,
  appId: string,
  role: string | null,
): Promise<string | null> {
  const client = await createApiClient();
  const params = { path: { userId, appId } };
  const { error } =
    role === null
      ? await client.DELETE("/users/{userId}/grants/{appId}", { params })
      : await client.PUT("/users/{userId}/grants/{appId}", {
          params,
          body: { role },
        });
  if (error !== undefined) {
    return describeActionFailure(error, "Unable to change this user's access.");
  }
  revalidatePath("/users", "layout");
  return null;
};

/**
 * Adds or removes a user's administrator flag, returning why it failed or null on success.
 */
const setAdministrator = async function (
  userId: string,
  isAdministrator: boolean,
): Promise<string | null> {
  const client = await createApiClient();
  const { error } = await client.PUT("/users/{userId}/administrator", {
    params: { path: { userId } },
    body: { isAdministrator },
  });
  if (error !== undefined) {
    return describeActionFailure(
      error,
      "Unable to change this user's administrator access.",
    );
  }
  revalidatePath("/users", "layout");
  return null;
};

/**
 * Disables a user, who can then no longer sign in, or enables them again, returning why it failed or null.
 */
const setUserEnabled = async function (
  userId: string,
  enabled: boolean,
): Promise<string | null> {
  const client = await createApiClient();
  const { error } = await client.PUT("/users/{userId}/status", {
    params: { path: { userId } },
    body: {
      status: enabled ? UserStatusModel.Active : UserStatusModel.Disabled,
    },
  });
  if (error !== undefined) {
    return describeActionFailure(error, "Unable to change this user's status.");
  }
  revalidatePath("/users", "layout");
  return null;
};

export type { InvitationResult };
export {
  createInvitation,
  revokeInvitation,
  setAdministrator,
  setGrant,
  setUserEnabled,
};
