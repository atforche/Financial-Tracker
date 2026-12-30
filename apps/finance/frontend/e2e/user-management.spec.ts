import { type Locator, type Page, expect, test } from "@playwright/test";
import { UserRoleModel, UserStatusModel } from "@/framework/data/api";
import {
  administratorSubject,
  createTestApiClient,
  openPage,
  signIn,
  signInAs,
  standardSubject,
  unwrap,
  waitUntilInteractive,
} from "@/e2e/helpers";

const standardEmail = `${standardSubject}@example.test`;

/**
 * Gets the list row for the user with the provided email. Each row is a button that opens its details.
 */
const getRow = function (page: Page, email: string): Locator {
  return page.getByRole("button").filter({ hasText: email });
};

/**
 * Expects a column of the row to have exactly this value, rather than another column that happens to contain it.
 */
const expectColumn = async function (
  row: Locator,
  value: string,
): Promise<void> {
  await expect(row.getByText(value, { exact: true })).toBeVisible();
};

/**
 * Opens the dialog for managing the standard user.
 */
const openStandardUser = async function (page: Page): Promise<Locator> {
  await getRow(page, standardEmail).click();
  const dialog = page.getByRole("dialog", { name: /^Manage /u });
  await expect(dialog).toBeVisible();
  return dialog;
};

/**
 * Clicks a button that asks for confirmation, and confirms it.
 */
const confirmAction = async function (
  page: Page,
  trigger: Locator,
  title: string,
  confirmLabel: string,
): Promise<void> {
  await trigger.click();
  const dialog = page.getByRole("dialog", { name: title });
  await dialog.getByRole("button", { name: confirmLabel }).click();
  await expect(dialog).toBeHidden();
};

/**
 * Makes the standard user active with the standard role, whatever an earlier test or attempt left behind.
 */
const restoreStandardUser = async function (): Promise<void> {
  const api = createTestApiClient(administratorSubject);
  const user = unwrap(await api.GET("/users")).items.find(
    ({ email }) => email === standardEmail,
  );
  if (user === undefined) {
    throw new Error(`There is no user with the email ${standardEmail}.`);
  }
  const params = { path: { userId: user.id } };
  if (user.status !== UserStatusModel.Active) {
    unwrap(await api.POST("/users/{userId}/enable", { params }));
  }
  if (user.role !== UserRoleModel.Standard) {
    unwrap(
      await api.POST("/users/{userId}/role", {
        params,
        body: { role: UserRoleModel.Standard },
      }),
    );
  }
};

test.beforeEach(restoreStandardUser);
test.afterAll(restoreStandardUser);

test("an administrator invites someone and revokes the invitation", async ({
  page,
}) => {
  // Unique, so that a retry doesn't find the invitation of an earlier attempt
  const email = `invite-${Date.now()}@example.test`;
  await signIn(page, "/");
  await page.getByLabel("Open navigation").click();
  await page.getByRole("link", { name: "Manage users" }).click();
  await expect(page).toHaveURL((url) => url.pathname === "/admin/users");
  await waitUntilInteractive(page);
  await page.getByRole("button", { name: "Invite user" }).click();
  const inviteDialog = page.getByRole("dialog", { name: "Invite User" });
  await inviteDialog
    .getByRole("textbox", { name: "Email address" })
    .fill(email);
  await inviteDialog.getByRole("button", { name: "Send invitation" }).click();

  const row = getRow(page, email);
  await expectColumn(row, "Pending");
  await row.click();
  await confirmAction(
    page,
    page
      .getByRole("dialog", { name: "Invitation Details" })
      .getByRole("button", { name: "Revoke invitation" }),
    "Revoke Invitation",
    "Revoke",
  );
  await expectColumn(row, "Revoked");
});

test("a user made read only can still look at everything, but can't change anything", async ({
  browser,
  page,
}) => {
  await signIn(page, "/admin/users");
  const row = getRow(page, standardEmail);
  await expectColumn(row, "Standard");

  // Fills in the form while the user can still write, so that submitting it is stale after the role change
  const userContext = await browser.newContext();
  const userPage = await userContext.newPage();
  await signInAs(userPage, standardSubject);
  await userPage.goto("/accounts/workspace");
  await userPage.getByRole("link", { name: "Onboard Account" }).click();
  await userPage
    .getByRole("textbox", { name: "Name" })
    .fill("Denied stale account");
  await userPage.getByRole("combobox", { name: "Type" }).click();
  await userPage.getByRole("option", { name: "Standard" }).click();
  await userPage.getByRole("textbox", { name: "Starting Balance" }).fill("1");

  const dialog = await openStandardUser(page);
  await dialog.getByRole("combobox", { name: "Role" }).click();
  await page.getByRole("option", { name: "Read only", exact: true }).click();
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toBeHidden();
  await expectColumn(row, "Read only");

  await userPage.getByRole("button", { name: "Onboard Account" }).click();
  await expect(userPage.getByText("Request failed")).toBeVisible();

  await openPage(userPage, "/accounts/workspace");
  await expect(userPage.getByText("Denied stale account")).toHaveCount(0);
  await expect(
    userPage.getByRole("link", { name: "Onboard Account" }),
  ).toHaveCount(0);
  await userPage.getByLabel("Open navigation").click();
  await expect(
    userPage.getByRole("link", { name: "Transactions" }).last(),
  ).toBeVisible();
  await expect(
    userPage.getByRole("link", { name: "Manage users" }),
  ).toHaveCount(0);
  await userPage.goto("/admin/users");
  await expect(
    userPage.getByText("Administrator access required"),
  ).toBeVisible();

  await openPage(userPage, "/");
  await openPage(userPage, "/accounting-periods/workspace");
  await openPage(userPage, "/accounting-periods/trends");
  await openPage(userPage, "/accounts/trends");
  await openPage(userPage, "/funds/workspace");
  await openPage(userPage, "/funds/trends");
  await openPage(userPage, "/locations");
  await openPage(userPage, "/recurring-charges");
  await openPage(userPage, "/transactions/workspace");
  await userContext.close();
});

test("an administrator disables and enables a user", async ({ page }) => {
  await signIn(page, "/admin/users");
  const row = getRow(page, standardEmail);
  await expectColumn(row, "Active");

  const activeDialog = await openStandardUser(page);
  await confirmAction(
    page,
    activeDialog.getByRole("button", { name: "Disable" }),
    "Disable User",
    "Disable",
  );
  await expectColumn(row, "Disabled");

  const disabledDialog = await openStandardUser(page);
  await confirmAction(
    page,
    disabledDialog.getByRole("button", { name: "Enable" }),
    "Enable User",
    "Enable",
  );
  await expectColumn(row, "Active");
});
