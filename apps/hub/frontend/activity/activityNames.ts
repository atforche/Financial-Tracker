import type { App, Invitation, User } from "@/users/types";

/**
 * Returns display names for the activity log: each user's name or email, and each invitation's email, by id.
 */
const activityNames = function (
  users: readonly User[],
  invitations: readonly Invitation[],
): Record<string, string> {
  return Object.fromEntries([
    ...invitations.map((invitation): [string, string] => [
      invitation.id,
      invitation.email,
    ]),
    ...users.map((user): [string, string] => [
      user.id,
      user.displayName === null || user.displayName === ""
        ? user.email
        : user.displayName,
    ]),
  ]);
};

/**
 * Returns each app's name, by id.
 */
const appNames = function (apps: readonly App[]): Record<string, string> {
  return Object.fromEntries(apps.map((app) => [app.id, app.name]));
};

export { activityNames, appNames };
