import type { Invitation, User } from "@/users/types";
import { InvitationStatusModel, UserStatusModel } from "@/framework/data/api";
import {
  buildUserRows,
  countActiveAdministrators,
  filterUserRows,
} from "@/users/userRows";
import { expect, test } from "@playwright/test";

/**
 * Returns a test user, active and without grants unless overridden.
 */
const user = function (overrides: Partial<User>): User {
  return {
    id: "00000000-0000-0000-0000-000000000001",
    email: "user@example.test",
    displayName: "User",
    isAdministrator: false,
    status: UserStatusModel.Active,
    createdAt: "2026-12-01T00:00:00Z",
    lastSignInAt: null,
    grants: [],
    ...overrides,
  };
};

/**
 * Returns a test invitation, pending with read-only finance access unless overridden.
 */
const invitation = function (overrides: Partial<Invitation>): Invitation {
  return {
    id: "00000000-0000-0000-0000-0000000000a1",
    email: "invited@example.test",
    isAdministrator: false,
    grants: [{ appId: "finance", role: "read-only" }],
    status: InvitationStatusModel.Pending,
    createdAt: "2026-12-01T00:00:00Z",
    expiresAt: null,
    ...overrides,
  };
};

test("users and pending invitations share one list, ordered by name", () => {
  const rows = buildUserRows(
    [
      user({
        id: "u1",
        displayName: "Zoe",
        grants: [{ appId: "finance", role: "standard" }],
      }),
      user({
        id: "u2",
        displayName: null,
        email: "anna@example.test",
        status: UserStatusModel.Disabled,
      }),
    ],
    [
      invitation({ id: "i1", email: "mia@example.test" }),
      invitation({ id: "i2", status: InvitationStatusModel.Accepted }),
      invitation({ id: "i3", status: InvitationStatusModel.Revoked }),
    ],
  );

  expect(rows.map((row) => [row.name, row.status])).toEqual([
    ["anna@example.test", "disabled"],
    ["mia@example.test", "invited"],
    ["Zoe", "active"],
  ]);
  expect(rows[2]?.roles).toEqual({ finance: "standard" });
});

test("rows are filtered by status and by access to an app", () => {
  const rows = buildUserRows(
    [
      user({
        id: "u1",
        displayName: "With finance",
        grants: [{ appId: "finance", role: "standard" }],
      }),
      user({ id: "u2", displayName: "Without" }),
    ],
    [invitation({ id: "i1" })],
  );

  expect(
    filterUserRows(rows, { status: "invited" }).map((row) => row.id),
  ).toEqual(["i1"]);
  expect(filterUserRows(rows, { app: "finance" }).map((row) => row.id)).toEqual(
    ["i1", "u1"],
  );
  expect(filterUserRows(rows, { status: "anything" })).toHaveLength(3);
  expect(
    filterUserRows(rows, { search: " INVITED@" }).map((row) => row.id),
  ).toEqual(["i1"]);
});

test("only active administrators are counted", () => {
  expect(
    countActiveAdministrators([
      user({ isAdministrator: true }),
      user({ isAdministrator: true, status: UserStatusModel.Disabled }),
      user({}),
    ]),
  ).toBe(1);
});
