import type { Grant, Invitation, User } from "@/users/types";
import { InvitationStatusModel, UserStatusModel } from "@/framework/data/api";

/**
 * Whether a row is a user who may sign in, one who may not, or someone invited who hasn't signed in yet.
 */
type RowStatus = "active" | "disabled" | "invited";

/**
 * One row of the users table: a user, or a pending invitation.
 */
interface UserRow {
  readonly key: string;
  readonly kind: "user" | "invitation";
  readonly id: string;
  readonly name: string;
  readonly email: string;
  readonly status: RowStatus;
  readonly isAdministrator: boolean;
  readonly roles: Readonly<Record<string, string>>;
}

/**
 * The filters the users table offers: a status, and an app the row must have access to.
 */
interface UserRowFilters {
  readonly status?: string | undefined;
  readonly app?: string | undefined;

  /**
   * Text to find in a name or email, ignoring case.
   */
  readonly search?: string | undefined;
}

/**
 * Returns each app's role in a list of grants, by app.
 */
const rolesByApp = function (
  grants: readonly Grant[],
): Readonly<Record<string, string>> {
  return Object.fromEntries(grants.map((grant) => [grant.appId, grant.role]));
};

/**
 * Combines users and pending invitations into one list, ordered by name. Accepted invitations are left out, since
 * their user is listed, and so are revoked and expired ones.
 */
const buildUserRows = function (
  users: readonly User[],
  invitations: readonly Invitation[],
): UserRow[] {
  const userRows = users.map((user): UserRow => ({
    key: `user:${user.id}`,
    kind: "user",
    id: user.id,
    name:
      user.displayName === null || user.displayName === ""
        ? user.email
        : user.displayName,
    email: user.email,
    status: user.status === UserStatusModel.Active ? "active" : "disabled",
    isAdministrator: user.isAdministrator,
    roles: rolesByApp(user.grants),
  }));
  const invitationRows = invitations
    .filter((invitation) => invitation.status === InvitationStatusModel.Pending)
    .map((invitation): UserRow => ({
      key: `invitation:${invitation.id}`,
      kind: "invitation",
      id: invitation.id,
      name: invitation.email,
      email: invitation.email,
      status: "invited",
      isAdministrator: invitation.isAdministrator,
      roles: rolesByApp(invitation.grants),
    }));
  return [...userRows, ...invitationRows].sort((first, second) =>
    first.name.localeCompare(second.name, undefined, { sensitivity: "base" }),
  );
};

/**
 * Keeps the rows that match the filters. An unknown status or app filters nothing out.
 */
const filterUserRows = function (
  rows: readonly UserRow[],
  filters: UserRowFilters,
): UserRow[] {
  const statuses: readonly string[] = ["active", "disabled", "invited"];
  const { status, app } = filters;
  const search = (filters.search ?? "").trim().toLowerCase();
  return rows.filter(
    (row) =>
      (search === "" ||
        row.name.toLowerCase().includes(search) ||
        row.email.toLowerCase().includes(search)) &&
      (status === undefined ||
        !statuses.includes(status) ||
        row.status === status) &&
      (app === undefined || app === "" || row.roles[app] !== undefined),
  );
};

/**
 * Counts the active administrators, to tell whether a change would leave the suite without one.
 */
const countActiveAdministrators = function (users: readonly User[]): number {
  return users.filter(
    (user) => user.isAdministrator && user.status === UserStatusModel.Active,
  ).length;
};

export type { RowStatus, UserRow };
export { buildUserRows, countActiveAdministrators, filterUserRows };
