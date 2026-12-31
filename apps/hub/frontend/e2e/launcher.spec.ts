import { expect, test } from "@playwright/test";
import { signInAs, subjects } from "@/e2e/helpers";

test("a member sees their apps, and no administration", async ({ page }) => {
  await signInAs(page, subjects.member);
  await expect(
    page.getByRole("heading", { name: "Apps" }).first(),
  ).toBeVisible();
  await expect(
    page.getByText("Financial Tracker", { exact: true }),
  ).toBeVisible();
  await expect(page.getByText("Users", { exact: true })).toHaveCount(0);

  await page.goto("/users");
  await expect(page.getByText("Administrators Only")).toBeVisible();
});

test("an administrator invites someone, sees them as invited, and revokes the invitation", async ({
  page,
}) => {
  const email = `invitee-${Date.now().toString()}@example.test`;
  await signInAs(page, subjects.administrator, "/users");

  await page.getByRole("button", { name: "Invite user" }).click();
  await page.getByRole("textbox", { name: "Email" }).fill(email);
  await page.getByRole("combobox", { name: "Financial Tracker" }).click();
  await page.getByRole("option", { name: "Read-only" }).click();
  await page.getByRole("button", { name: "Invite", exact: true }).click();

  const row = page.getByRole("button", { name: new RegExp(email, "u") });
  await expect(row).toContainText("Invited");
  await expect(row).toContainText("Read-only");

  await row.click();
  await page.getByRole("button", { name: "Revoke" }).click();
  await expect(row).toHaveCount(0);
});

test("an administrator changes a user's role, which the activity log records", async ({
  page,
}) => {
  await signInAs(page, subjects.administrator, "/users");
  await page.getByRole("button", { name: /read-only user/iu }).click();
  await expect(
    page.getByRole("heading", { name: "Read-only user" }),
  ).toBeVisible();

  const setRole = async function (role: string): Promise<void> {
    await page.getByRole("button", { name: "Edit access" }).click();
    await page.getByRole("combobox", { name: "Financial Tracker" }).click();
    await page.getByRole("option", { name: role }).click();
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
  };
  const roleCard = page.getByText("Role in this app").locator("..");

  await setRole("Standard");
  await expect(roleCard).toContainText("Standard");
  await page.reload();
  await expect(roleCard).toContainText("Standard");
  await setRole("Read-only");
  await expect(roleCard).toContainText("Read-only");

  await page.goto("/activity");
  await expect(page.getByText("Role changed").first()).toBeVisible();
  await expect(page.getByText("Read-only → Standard").first()).toBeVisible();
});

test("the color scheme chosen in settings is kept for every app", async ({
  page,
  context,
}) => {
  await signInAs(page, subjects.member, "/settings");
  await page.getByRole("button", { name: "Use dark color scheme" }).click();
  await expect
    .poll(async () => {
      const cookies = await context.cookies();
      return cookies.find((cookie) => cookie.name === "forche-color-scheme")
        ?.value;
    })
    .toBe("dark");

  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-dark", "");

  await page.goto("/settings");
  await page.getByRole("button", { name: "Use system color scheme" }).click();
});
