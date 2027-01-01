import {
  AccountTypeModel,
  CreateTransactionModelCreateAccountTransactionModelType,
  RecurringChargeIntervalUnitModel,
  type components,
  type paths,
} from "@/framework/data/api";
import { type Locator, type Page, expect, test } from "@playwright/test";
import {
  administratorSubject,
  createTestApiClient,
  openPage,
  signInAs,
  transactionSubjects,
  unwrap,
} from "@/e2e/helpers";
import type { Client } from "openapi-fetch";

/**
 * The models that the API sends and receives.
 */
type Schemas = components["schemas"];

/**
 * The records that every transaction form test chooses from.
 */
interface TestData {
  readonly checking: Schemas["AccountModel"];
  readonly brokerage: Schemas["AccountModel"];
  readonly groceries: Schemas["FundModel"];
  readonly dining: Schemas["FundModel"];

  /**
   * A location whose past spending used groceries.
   */
  readonly market: string;

  /**
   * A location whose past spending used dining.
   */
  readonly cafe: string;

  /**
   * Makes a name unique, so a retry doesn't clash with what an earlier attempt created.
   */
  readonly suffix: string;
}

/**
 * Gets the latest open accounting period, creating one for this month when there is none.
 */
const getAccountingPeriod = async function (
  api: Client<paths>,
): Promise<Schemas["AccountingPeriodModel"]> {
  const { items } = unwrap(
    await api.GET("/accounting-periods", {
      params: { query: { "Filter.IsOpen": true } },
    }),
  );
  const [latest] = [...items].sort(
    (left, right) =>
      right.year * 12 + right.month - (left.year * 12 + left.month),
  );
  const today = new Date();
  return (
    latest ??
    unwrap(
      await api.POST("/accounting-periods", {
        body: { year: today.getFullYear(), month: today.getMonth() + 1 },
      }),
    )
  );
};

/**
 * Lists every charge that is due on an account's page, because the ones more than a week away start out hidden.
 */
const showAllDue = async function (page: Page): Promise<void> {
  const heading = page.getByText(/^Due (?:this|in) /u);
  await expect(heading).toBeVisible();
  const showAll = heading
    .locator("..")
    .getByRole("button", { name: /^Show all/u });
  if (await showAll.isVisible()) {
    await showAll.click();
    await expect(showAll).toBeHidden();
  }
};

/**
 * Gets the first day of the accounting period.
 */
const getFirstDate = function (
  period: Schemas["AccountingPeriodModel"],
): string {
  return `${period.year}-${String(period.month).padStart(2, "0")}-01`;
};

/**
 * Creates records on behalf of the tests. Requests are limited per user, so the browser is signed in as another one.
 */
const setupApi = createTestApiClient(administratorSubject);

/**
 * Creates a spending transaction from the account without using the form.
 */
const createSpending = async function (
  account: Schemas["AccountModel"],
  destination: Pick<
    Schemas["CreateAccountTransactionDestinationModel"],
    "accountId" | "location"
  >,
  fund: Schemas["FundModel"],
  amount: number,
  day = 1,
): Promise<{ readonly id: string; readonly date: string }> {
  const period = await getAccountingPeriod(setupApi);
  const date = `${getFirstDate(period).slice(0, 8)}${String(day).padStart(2, "0")}`;
  const { id } = unwrap(
    await setupApi.POST("/transactions", {
      body: {
        type: CreateTransactionModelCreateAccountTransactionModelType.Account,
        accountingPeriodId: period.id,
        date,
        amount,
        details: {
          source: { accountId: account.id },
          destinations: [
            {
              ...destination,
              amount,
              fundAssignments: [{ fundId: fund.id, amount }],
            },
          ],
          incomingMoney: null,
          incomeLines: [],
          incomeDeductions: [],
          expectedIncomeSourceId: null,
        },
      },
    }),
  );
  return { id, date };
};

/**
 * Creates accounts, funds, and past spending for the tests to use.
 */
const createTestData = async function (): Promise<TestData> {
  const suffix = Date.now().toString(36);
  const period = await getAccountingPeriod(setupApi);
  const createAccount = async (
    name: string,
    type: AccountTypeModel,
  ): Promise<Schemas["AccountModel"]> =>
    unwrap(
      await setupApi.POST("/accounts", {
        body: {
          name: `${name} ${suffix}`,
          type,
          openingAccountingPeriodId: period.id,
          dateOpened: getFirstDate(period),
        },
      }),
    );
  const createFund = async (name: string): Promise<Schemas["FundModel"]> =>
    unwrap(
      await setupApi.POST("/funds", {
        body: {
          name: `${name} ${suffix}`,
          description: "",
          accountingPeriodId: period.id,
        },
      }),
    );
  const checking = await createAccount("Checking", AccountTypeModel.Standard);
  const brokerage = await createAccount(
    "Brokerage",
    AccountTypeModel.Investment,
  );
  const groceries = await createFund("Groceries");
  const dining = await createFund("Dining");
  const market = `Market ${suffix}`;
  const cafe = `Cafe ${suffix}`;
  await createSpending(
    checking,
    { location: { newLocationName: market } },
    groceries,
    5,
  );
  await createSpending(
    checking,
    { location: { newLocationName: cafe } },
    dining,
    5,
  );
  return { checking, brokerage, groceries, dining, market, cafe, suffix };
};

/**
 * Chooses an option of a searchable field.
 */
const choose = async function (
  page: Page,
  field: string,
  option: string,
  index = 0,
): Promise<void> {
  const input = page
    .getByRole("combobox", { name: field, exact: true })
    .nth(index);
  await input.fill(option);
  await page.getByRole("option", { name: option }).first().click();
  await expect(input).toHaveValue(option);
};

/**
 * Enters an amount.
 */
const enterAmount = async function (
  page: Page,
  field: string,
  amount: string,
  index = 0,
): Promise<void> {
  const input = page
    .getByRole("textbox", { name: field, exact: true })
    .nth(index);
  await input.fill(amount);
  await input.press("Tab");
};

/**
 * Expects these funds to be chosen, in order.
 */
const expectFunds = async function (
  page: Page,
  names: readonly string[],
): Promise<void> {
  await expect
    .poll(async () =>
      page
        .getByRole("combobox", { name: "Fund Assignment" })
        .evaluateAll((fields: HTMLInputElement[]) =>
          fields.map((field) => field.value),
        ),
    )
    .toEqual(names);
};

/**
 * Gets a transaction as it is saved.
 */
const getTransaction = async function (
  transactionId: string,
): Promise<Schemas["TransactionModel"]> {
  return unwrap(
    await setupApi.GET("/transactions/{transactionId}", {
      params: { path: { transactionId } },
    }),
  );
};

/**
 * Submits the form and gets the transaction as it was saved.
 */
const save = async function (
  page: Page,
  button: string,
): Promise<Schemas["TransactionModel"]> {
  await page.getByRole("button", { name: button, exact: true }).click();
  await expect(page).toHaveURL(/\/transactions\/workspace\/[0-9a-f-]{36}\?/u);
  return getTransaction(new URL(page.url()).pathname.split("/").at(-1) ?? "");
};

/**
 * Opens the menu of the transaction page.
 */
const openActions = async function (page: Page): Promise<void> {
  await page.getByRole("button", { name: "Transaction actions" }).click();
};

/**
 * Opens the edit form from the transaction page.
 */
const openEdit = async function (page: Page): Promise<void> {
  await openActions(page);
  await page.getByRole("menuitem", { name: "Edit", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Update", exact: true }),
  ).toBeVisible();
};

/**
 * Confirms the action of the open confirmation dialog.
 */
const confirm = async function (
  page: Page,
  title: string,
  button: string,
): Promise<void> {
  const dialog = page.getByRole("dialog", { name: title });
  await dialog.getByRole("button", { name: button, exact: true }).click();
  await expect(dialog).toBeHidden();
};

/**
 * Gets the balances of an account, without and with its pending transactions.
 */
const getBalances = async function (
  accountId: string,
): Promise<{ readonly posted: number; readonly pending: number }> {
  const { items } = unwrap(await setupApi.GET("/accounts/with-balances"));
  const account = items.find(({ id }) => id === accountId);
  if (account === undefined) {
    throw new Error(`There is no account ${accountId}.`);
  }
  return {
    posted: account.currentBalance.postedBalance,
    pending: account.pendingAmount,
  };
};

let testData: Promise<TestData> | null = null;

/**
 * Gets the records shared by the tests, creating them the first time.
 */
const getTestData = async function (): Promise<TestData> {
  testData ??= createTestData();
  return testData;
};

let testCount = 0;

test.beforeEach(async ({ page }) => {
  await getTestData();
  await signInAs(
    page,
    transactionSubjects[testCount % transactionSubjects.length] ?? "",
  );
  testCount += 1;
  await openPage(page, "/transactions/workspace/create");
});

test("spending fills in the location's fund, and editing it changes only what the user changes", async ({
  page,
}) => {
  const { checking, groceries, dining, market, cafe } = await getTestData();
  await choose(page, "From", checking.name);
  await choose(page, "To", market);
  await expectFunds(page, [groceries.name]);
  await enterAmount(page, "Amount", "12.50");

  // Adding and deleting a fund isn't choosing one, so the suggestion still follows the location
  await page
    .getByRole("button", { name: "Add another fund assignment" })
    .click();
  await expectFunds(page, [groceries.name, ""]);
  await page.getByRole("button", { name: "Delete item" }).last().click();
  await choose(page, "To", cafe);
  await expectFunds(page, [dining.name]);

  expect(await save(page, "Create")).toMatchObject({
    transactionType: "Spending",
    amount: 12.5,
    source: { account: { account: { id: checking.id } } },
    destinations: [
      {
        location: { name: cafe },
        fundAssignments: [{ fund: { id: dining.id }, amount: 12.5 }],
      },
    ],
  });

  await openEdit(page);
  await enterAmount(page, "Amount", "15");
  await choose(page, "To", market);
  await expectFunds(page, [dining.name]);
  await choose(page, "Fund Assignment", groceries.name);
  expect(await save(page, "Update")).toMatchObject({
    amount: 15,
    destinations: [
      {
        location: { name: market },
        fundAssignments: [{ fund: { id: groceries.id }, amount: 15 }],
      },
    ],
  });
});

test("spending can be split across funds and destinations, and edited", async ({
  page,
}) => {
  const { checking, groceries, dining, market, suffix } = await getTestData();
  const create = page.getByRole("button", { name: "Create", exact: true });
  await choose(page, "From", checking.name);
  await page
    .getByRole("combobox", { name: "To", exact: true })
    .fill(`Kiosk ${suffix}`);
  await page.getByRole("option", { name: /^Add new location/u }).click();
  await enterAmount(page, "Amount", "10");
  await expectFunds(page, [""]);
  await page
    .getByRole("button", { name: "Add another fund assignment" })
    .click();
  await choose(page, "Fund Assignment", groceries.name);
  await choose(page, "Fund Assignment", dining.name, 1);
  await enterAmount(page, "Assigned Amount", "6");
  await enterAmount(page, "Assigned Amount", "3", 1);
  await expect(create).toBeDisabled();
  await enterAmount(page, "Assigned Amount", "4", 1);
  await expect(create).toBeEnabled();

  await page.getByRole("button", { name: "Add another destination" }).click();
  await expect(create).toBeDisabled();
  await choose(page, "To", market, 1);
  await enterAmount(page, "Amount", "2.50", 1);
  await expectFunds(page, [groceries.name, dining.name, groceries.name]);

  expect(await save(page, "Create")).toMatchObject({
    transactionType: "Spending",
    amount: 12.5,
    destinations: [
      {
        location: { name: `Kiosk ${suffix}` },
        fundAssignments: [
          { fund: { id: groceries.id }, amount: 6 },
          { fund: { id: dining.id }, amount: 4 },
        ],
      },
      {
        location: { name: market },
        fundAssignments: [{ fund: { id: groceries.id }, amount: 2.5 }],
      },
    ],
  });

  await openEdit(page);
  await expectFunds(page, [groceries.name, dining.name, groceries.name]);
  await enterAmount(page, "Amount", "4", 1);
  expect(await save(page, "Update")).toMatchObject({
    transactionType: "Spending",
    amount: 14,
    source: { account: { account: { id: checking.id } } },
    destinations: [
      {
        location: { name: `Kiosk ${suffix}` },
        amount: 10,
        fundAssignments: [
          { fund: { id: groceries.id }, amount: 6 },
          { fund: { id: dining.id }, amount: 4 },
        ],
      },
      {
        location: { name: market },
        amount: 4,
        fundAssignments: [{ fund: { id: groceries.id }, amount: 4 }],
      },
    ],
  });
});

test("income keeps its lines and deductions when it is edited", async ({
  page,
}) => {
  const { checking, market } = await getTestData();
  await choose(page, "From", market);
  await page.getByRole("button", { name: "Income", exact: true }).click();
  await choose(page, "To", checking.name);
  await enterAmount(page, "Amount", "100");
  await page
    .getByRole("button", { name: "Add Income Lines and Deductions" })
    .click();
  await page.getByRole("textbox", { name: "Description" }).fill("Salary");
  await page.getByRole("button", { name: "Add Deduction" }).click();
  await page.getByRole("textbox", { name: "Description" }).last().fill("Tax");
  await enterAmount(page, "Amount", "20", 1);
  expect(await save(page, "Create")).toMatchObject({
    transactionType: "Income",
    amount: 80,
    incomeLines: [{ description: "Salary", amount: 100 }],
    incomeDeductions: [{ description: "Tax", amount: 20 }],
  });

  await openEdit(page);
  await enterAmount(page, "Amount", "25", 1);
  expect(await save(page, "Update")).toMatchObject({
    transactionType: "Income",
    amount: 75,
    source: { location: { name: market } },
    destinations: [{ account: { account: { id: checking.id } }, amount: 75 }],
    incomeLines: [{ description: "Salary", amount: 100 }],
    incomeDeductions: [{ description: "Tax", amount: 25 }],
  });
});

test("money with no real location comes from or goes to a built-in choice", async ({
  page,
}) => {
  const { checking, brokerage, groceries } = await getTestData();
  await choose(page, "From", "Gift");
  await choose(page, "To", checking.name);
  await expect(page.getByText("What is this money?")).toBeHidden();
  await enterAmount(page, "Amount", "20");
  expect(await save(page, "Create")).toMatchObject({
    transactionType: "Income",
    source: { builtInParty: "Gift" },
    destinations: [{ account: { account: { id: checking.id } } }],
  });
  await expect(page.getByText("Gift", { exact: true }).first()).toBeVisible();

  await openEdit(page);
  await choose(page, "From", "Interest or dividends");
  await choose(page, "To", brokerage.name);
  expect(await save(page, "Update")).toMatchObject({
    transactionType: "Transfer",
    source: { builtInParty: "InterestOrDividends" },
  });

  await openEdit(page);
  await choose(page, "From", checking.name);
  await choose(page, "To", "Fees");
  await choose(page, "Fund Assignment", groceries.name);
  expect(await save(page, "Update")).toMatchObject({
    transactionType: "Spending",
    destinations: [
      {
        builtInParty: "Fees",
        fundAssignments: [{ fund: { id: groceries.id }, amount: 20 }],
      },
    ],
  });
});

test("a refund is still a refund when it is edited", async ({ page }) => {
  const { checking, groceries, market } = await getTestData();
  await choose(page, "From", market);
  await page.getByRole("button", { name: "Refund", exact: true }).click();
  await choose(page, "To", checking.name);
  await enterAmount(page, "Amount", "7");
  await expectFunds(page, [groceries.name]);
  expect(await save(page, "Create")).toMatchObject({
    transactionType: "Refund",
    amount: 7,
    destinations: [{ fundAssignments: [{ fund: { id: groceries.id } }] }],
  });

  await openEdit(page);
  await enterAmount(page, "Amount", "9");
  expect(await save(page, "Update")).toMatchObject({
    transactionType: "Refund",
    amount: 9,
    source: { location: { name: market } },
    destinations: [
      {
        account: { account: { id: checking.id } },
        fundAssignments: [{ fund: { id: groceries.id }, amount: 9 }],
      },
    ],
  });
});

test("reassigned funds can be edited", async ({ page }) => {
  const { groceries, dining } = await getTestData();
  await page.getByRole("button", { name: "Reassign funds" }).click();
  await choose(page, "From", groceries.name);
  await choose(page, "To", dining.name);
  await enterAmount(page, "Amount", "3");
  const funds = {
    transactionType: "Fund",
    source: { fund: { fund: { id: groceries.id } } },
    destinations: [{ fund: { fund: { id: dining.id } } }],
  };
  expect(await save(page, "Create")).toMatchObject({ ...funds, amount: 3 });

  await openEdit(page);
  await enterAmount(page, "Amount", "4");
  expect(await save(page, "Update")).toMatchObject({ ...funds, amount: 4 });
});

test("a balance adjustment can be edited", async ({ page }) => {
  const { brokerage } = await getTestData();
  await page.getByRole("button", { name: "Adjust balance" }).click();
  await choose(page, "Account", brokerage.name);
  await enterAmount(page, "Balance at institution", "250");
  const adjustment = {
    transactionType: "BalanceAdjustment",
    account: { account: { id: brokerage.id } },
  };
  expect(await save(page, "Create")).toMatchObject({
    ...adjustment,
    amount: 250,
  });

  await openEdit(page);
  await expect(
    page.getByRole("textbox", { name: "Balance at institution" }),
  ).toHaveValue(/250/u);
  await enterAmount(page, "Balance at institution", "300");
  expect(await save(page, "Update")).toMatchObject({
    ...adjustment,
    amount: 300,
  });
  expect((await getBalances(brokerage.id)).posted).toBe(300);
});

test("a transaction is posted to each account from its page, and can't be changed until it is unposted", async ({
  page,
}) => {
  const { checking, brokerage, groceries } = await getTestData();
  const transaction = await createSpending(
    checking,
    { accountId: brokerage.id },
    groceries,
    40,
  );
  const checkingBefore = await getBalances(checking.id);
  const brokerageBefore = await getBalances(brokerage.id);
  await openPage(page, `/transactions/workspace/${transaction.id}`);
  const post = page.getByRole("button", { name: "Post", exact: true });
  await expect(post).toHaveCount(2);
  await post.first().click();
  await expect(post).toHaveCount(1);
  expect((await getBalances(checking.id)).posted).toBe(
    checkingBefore.posted - 40,
  );
  expect(await getBalances(brokerage.id)).toEqual(brokerageBefore);
  await post.click();
  await expect(post).toHaveCount(0);
  expect((await getBalances(brokerage.id)).posted).toBe(
    brokerageBefore.posted + 40,
  );

  await openActions(page);
  await expect(
    page.getByRole("menuitem", { name: "Edit (unpost first)" }),
  ).toBeDisabled();
  await expect(
    page.getByRole("menuitem", { name: "Delete (unpost first)" }),
  ).toBeDisabled();
  await page.getByRole("menuitem", { name: "Unpost All" }).click();
  await confirm(page, "Unpost Transaction", "Unpost");
  await expect(post).toHaveCount(2);
  expect(await getBalances(checking.id)).toEqual(checkingBefore);
  expect(await getBalances(brokerage.id)).toEqual(brokerageBefore);
  await openEdit(page);
});

test("a transaction is posted from the account page and unposted from its own", async ({
  page,
}) => {
  const { checking, groceries, suffix } = await getTestData();
  const location = `Garage ${suffix}`;
  const transaction = await createSpending(
    checking,
    { location: { newLocationName: location } },
    groceries,
    30,
  );
  const before = await getBalances(checking.id);
  await openPage(page, `/accounts/workspace/${checking.id}`);
  const post = page.getByRole("button", {
    name: `Post ${location}, $ 30.00`,
    exact: true,
  });
  await post.click();
  const dialog = page.getByRole("dialog", { name: `Post to ${checking.name}` });
  await dialog.getByRole("button", { name: "Post", exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(post).toHaveCount(0);
  await expect(page.getByText(location).first()).toBeVisible();
  expect((await getBalances(checking.id)).posted).toBe(before.posted - 30);

  await openPage(page, `/transactions/workspace/${transaction.id}`);
  await page.getByRole("button", { name: "Unpost", exact: true }).click();
  await confirm(page, "Unpost Transaction", "Unpost");
  await expect(
    page.getByRole("button", { name: "Post", exact: true }),
  ).toBeVisible();
  expect(await getBalances(checking.id)).toEqual(before);
});

test("the last transaction at a location is offered when its amount repeats", async ({
  page,
}) => {
  const { checking, brokerage, dining, suffix } = await getTestData();
  const location = `Gym ${suffix}`;
  const destination = { location: { newLocationName: location } };
  await createSpending(checking, destination, dining, 45);
  await createSpending(checking, destination, dining, 45);
  await openPage(page, "/transactions/workspace/create");
  const offer = page.getByRole("button", { name: "Use these details" });
  await choose(page, "To", location);
  await expect(page.getByText(/^Last time: .*45\.00 from /u)).toContainText(
    checking.name,
  );
  await offer.click();
  await expect(offer).toHaveCount(0);
  await expectFunds(page, [dining.name]);
  expect(await save(page, "Create")).toMatchObject({
    transactionType: "Spending",
    amount: 45,
    source: { account: { account: { id: checking.id }, isPosted: false } },
    destinations: [
      {
        location: { name: location },
        fundAssignments: [{ fund: { id: dining.id }, amount: 45 }],
      },
    ],
  });

  // Entering an amount first means there is something to lose
  await openPage(page, "/transactions/workspace/create");
  await choose(page, "From", brokerage.name);
  await choose(page, "To", location);
  await expect(page.getByText(/^Last time: .*45\.00$/u)).toBeVisible();
  await enterAmount(page, "Amount", "50");
  await expect(offer).toHaveCount(0);
});

test("adding a transaction from an account's page moves money from that account", async ({
  page,
}) => {
  const { checking } = await getTestData();
  await openPage(page, `/accounts/workspace/${checking.id}`);
  await page.getByRole("link", { name: "Add transaction" }).click();
  const from = page.getByRole("combobox", { name: "From", exact: true });
  await expect(from).toHaveValue(checking.name);
});

test("a recurring charge is entered from the account's page, or skipped when it didn't happen", async ({
  page,
}) => {
  const { checking, dining, suffix } = await getTestData();
  const name = `Lessons ${suffix}`;
  const [year = "", month = "", day = ""] = getFirstDate(
    await getAccountingPeriod(setupApi),
  ).split("-");
  await openPage(page, "/recurring-charges/create");
  await page.getByRole("combobox", { name: "To", exact: true }).fill(name);
  await page.getByRole("option", { name }).click();
  await enterAmount(page, "Amount", "62");
  await choose(page, "Unit", "Weeks");
  await page
    .getByRole("group", { name: "Next Date" })
    .getByRole("spinbutton", { name: "Month" })
    .click();
  await page.keyboard.type(`${month}${day}${year}`);
  await choose(page, "From", checking.name);
  await choose(page, "Fund", dining.name);
  await page.getByRole("button", { name: "Create", exact: true }).click();
  await expect(page).toHaveURL(/\/recurring-charges$/u);
  await expect(page.getByRole("link", { name })).toContainText("Weekly");

  // Every week of the month is due until it is entered or skipped
  const accountUrl = `/accounts/workspace/${checking.id}`;
  await openPage(page, accountUrl);
  await showAllDue(page);
  const due = page.getByRole("link", {
    name: new RegExp(`${name}.*62\\.00`, "u"),
  });
  const skips = page.getByRole("button", { name: `Skip ${name}` });
  await expect(skips.first()).toBeVisible();
  const dueCount = await skips.count();
  expect(dueCount).toBeGreaterThanOrEqual(4);
  await skips.nth(1).click();
  await expect(skips).toHaveCount(dueCount - 1);

  await due.first().click();
  await expect(
    page.getByRole("combobox", { name: "Recurring Charge" }),
  ).toHaveValue(/^Due .*62\.00$/u);
  await expectFunds(page, [dining.name]);
  expect(await save(page, "Create")).toMatchObject({
    amount: 62,
    source: { account: { account: { id: checking.id }, isPosted: false } },
    destinations: [
      {
        location: { name },
        fundAssignments: [{ fund: { id: dining.id }, amount: 62 }],
      },
    ],
  });
  await openPage(page, accountUrl);
  await showAllDue(page);
  await expect(skips).toHaveCount(dueCount - 2);

  await openPage(page, "/recurring-charges");
  await page.getByRole("link", { name }).click();
  await expect(page.getByRole("heading", { name: "Payments" })).toBeVisible();
  const skipped = page.getByRole("button", { name: /^Undo skipping/u });
  await expect(skipped).toHaveCount(1);
  await skipped.press("Delete");
  await expect(skipped).toHaveCount(0);
  await expect(skips).toHaveCount(dueCount - 1);
});

test("a recurring charge that is split fills in every part of the payment", async ({
  page,
}) => {
  const { checking, brokerage, groceries, dining, cafe } = await getTestData();
  await openPage(page, "/recurring-charges/create");
  await choose(page, "From", checking.name);
  await page
    .getByRole("group", { name: "Next Date" })
    .getByRole("spinbutton", { name: "Month" })
    .click();
  const [year = "", month = "", day = ""] = getFirstDate(
    await getAccountingPeriod(setupApi),
  ).split("-");
  await page.keyboard.type(`${month}${day}${year}`);
  await choose(page, "To", brokerage.name);
  await enterAmount(page, "Amount", "270");
  await choose(page, "Fund", dining.name);
  const create = page.getByRole("button", { name: "Create", exact: true });
  await expect(create).toBeEnabled();
  await page.getByRole("button", { name: "Add another destination" }).click();
  await expect(create).toBeDisabled();
  await choose(page, "To", cafe, 1);
  await enterAmount(page, "Amount", "90", 1);
  await choose(page, "Fund", groceries.name, 1);
  await create.click();
  await expect(page).toHaveURL(/\/recurring-charges$/u);

  const name = `${brokerage.name} and ${cafe}`;

  // The fund's goal only counts the part that the fund pays
  const { id: periodId } = await getAccountingPeriod(setupApi);
  await openPage(
    page,
    `/accounting-periods/workspace/${periodId}/funds/${groceries.id}`,
  );
  const getFigure = (label: string): Locator =>
    page.getByText(label).locator("..");
  await expect(getFigure("Monthly average")).toContainText("90.00");
  await expect(getFigure("Still due this period")).toContainText("90.00");
  await page.getByRole("button", { name: "Edit fund goal" }).click();
  await expect(
    page.getByText(/^Recurring charges: .*90\.00 per month$/u),
  ).toBeVisible();

  // The account's page counts all of it, and lists it to be entered
  await openPage(
    page,
    `/accounting-periods/workspace/${periodId}/accounts/${checking.id}`,
  );
  await expect(
    page.getByRole("link", { name }).filter({ hasText: "Monthly" }),
  ).toContainText("360.00");
  await showAllDue(page);
  await expect(
    page.getByRole("button", { name: `Skip ${name}` }).first(),
  ).toBeVisible();
  await openPage(page, "/recurring-charges");
  await page.getByRole("link", { name }).click();
  await expect(page.getByRole("heading", { name })).toBeVisible();
  await page
    .getByRole("link", { name: new RegExp(`${name}.*360\\.00`, "u") })
    .first()
    .click();
  await expect(
    page.getByRole("combobox", { name: "Recurring Charge" }),
  ).toHaveValue(/^Due .*360\.00$/u);
  await expectFunds(page, [dining.name, groceries.name]);
  expect(await save(page, "Create")).toMatchObject({
    amount: 360,
    recurringCharge: { date: `${year}-${month}-${day}` },
    destinations: [
      { account: { account: { id: brokerage.id } }, amount: 270 },
      { location: { name: cafe }, amount: 90 },
    ],
  });
});

test("spending pays the recurring charge that is due, unless the user says that it doesn't", async ({
  page,
}) => {
  const { checking, dining, suffix } = await getTestData();
  const name = `Power ${suffix}`;
  const period = await getAccountingPeriod(setupApi);
  const today = new Date();
  // What the form starts with
  const date =
    period.year === today.getFullYear() && period.month === today.getMonth() + 1
      ? `${getFirstDate(period).slice(0, 8)}${String(today.getDate()).padStart(2, "0")}`
      : getFirstDate(period);
  const { response } = await setupApi.POST("/recurring-charges", {
    body: {
      accountId: checking.id,
      destinations: [
        {
          location: { newLocationName: name },
          fundId: dining.id,
          amount: 80,
        },
      ],
      intervalCount: 1,
      intervalUnit: RecurringChargeIntervalUnitModel.Month,
      nextDate: date,
      transactionIds: [],
    },
  });
  expect(response.status).toBe(204);
  const id =
    unwrap(await setupApi.GET("/recurring-charges")).find(
      ({ destinations }) => destinations[0]?.name === name,
    )?.id ?? "";
  await openPage(page, "/transactions/workspace/create");
  await choose(page, "From", checking.name);
  await choose(page, "To", name);
  const field = page.getByRole("combobox", { name: "Recurring Charge" });
  await expect(field).toHaveValue("Not a recurring charge");
  await enterAmount(page, "Amount", "85");
  await expect(field).toHaveValue(/^Due /u);
  // The location has no past spending to suggest a fund from
  await choose(page, "Fund Assignment", dining.name);
  expect(await save(page, "Create")).toMatchObject({
    recurringCharge: { recurringChargeId: id, date },
  });

  // It expects the latest amount from now on, and is due again once the transaction doesn't pay it
  const getCharge = async (): Promise<Schemas["RecurringChargeDetailModel"]> =>
    unwrap(
      await setupApi.GET("/recurring-charges/{recurringChargeId}", {
        params: { path: { recurringChargeId: id }, query: { through: date } },
      }),
    );
  expect(await getCharge()).toMatchObject({ amount: 85, outstandingDates: [] });
  await openEdit(page);
  await choose(page, "Recurring Charge", "Not a recurring charge");
  expect(await save(page, "Update")).toMatchObject({ recurringCharge: null });
  expect(await getCharge()).toMatchObject({ outstandingDates: [date] });
});

test("spending that looks recurring can be set up from its own page", async ({
  page,
}) => {
  const { checking, dining, suffix } = await getTestData();
  const name = `Class ${suffix}`;
  const pay = async (day: number): ReturnType<typeof createSpending> =>
    createSpending(
      checking,
      { location: { newLocationName: name } },
      dining,
      24,
      day,
    );
  await pay(1);
  await pay(8);
  await pay(15);
  const { id: latestId, date } = await pay(22);
  await openPage(page, `/transactions/workspace/${latestId}`);
  const prompt = page.getByRole("heading", { name: "This looks recurring" });
  await expect(prompt).toBeVisible();
  await expect(page.getByText(/^Weekly · /u)).toBeVisible();
  await page.getByRole("button", { name: `Set up ${name}` }).click();
  await expect(prompt).toBeHidden();
  await expect(
    page.getByText("Recurring Charge", { exact: true }),
  ).toBeVisible();
  expect(await getTransaction(latestId)).toMatchObject({
    recurringCharge: { date },
  });
});

test("a single payment can be made recurring from its menu", async ({
  page,
}) => {
  const { checking, dining, suffix } = await getTestData();
  const name = `Membership ${suffix}`;
  const { id, date } = await createSpending(
    checking,
    { location: { newLocationName: name } },
    dining,
    139,
  );
  await openPage(page, `/transactions/workspace/${id}`);
  await openActions(page);
  await page.getByRole("menuitem", { name: "Make Recurring" }).click();
  await expect(
    page.getByRole("combobox", { name: "To", exact: true }),
  ).toHaveValue(name);
  await choose(page, "Unit", "Years");
  await page.getByRole("button", { name: "Create", exact: true }).click();
  await expect(page).toHaveURL(
    (url) => url.pathname === `/transactions/workspace/${id}`,
  );
  await expect(
    page.getByText("Recurring Charge", { exact: true }),
  ).toBeVisible();

  // The next date followed the change from months to years
  const charge = unwrap(await setupApi.GET("/recurring-charges")).find(
    ({ destinations }) => destinations[0]?.name === name,
  );
  expect(charge).toMatchObject({
    amount: 139,
    accountId: checking.id,
    destinations: [{ fundId: dining.id }],
    intervalCount: 12,
    nextDate: `${Number(date.slice(0, 4)) + 1}${date.slice(4)}`,
    lastPayment: { transactionId: id },
  });
});

test("deleting a transaction removes it from the balances", async ({
  page,
}) => {
  const { checking, groceries, market } = await getTestData();
  const before = await getBalances(checking.id);
  await choose(page, "From", checking.name);
  await choose(page, "To", market);
  await expectFunds(page, [groceries.name]);
  await enterAmount(page, "Amount", "11");
  const { id } = await save(page, "Create");
  expect(await getBalances(checking.id)).not.toEqual(before);

  await openActions(page);
  await page.getByRole("menuitem", { name: "Delete", exact: true }).click();
  await confirm(page, "Delete Transaction", "Delete");
  await expect(page).toHaveURL(
    (url) => url.pathname === "/transactions/workspace",
  );
  expect(await getBalances(checking.id)).toEqual(before);
  const { response } = await setupApi.GET("/transactions/{transactionId}", {
    params: { path: { transactionId: id } },
  });
  expect(response.status).toBe(404);
});

test("a rejected save explains why and keeps what was entered", async ({
  page,
}) => {
  const { checking, groceries, suffix } = await getTestData();
  const transaction = await createSpending(
    checking,
    { location: { newLocationName: `Bakery ${suffix}` } },
    groceries,
    8,
  );
  await openPage(page, `/transactions/workspace/${transaction.id}`);
  await openEdit(page);
  await enterAmount(page, "Amount", "9");

  // As if it had been posted in another tab
  const params = { path: { transactionId: transaction.id } };
  unwrap(
    await setupApi.POST("/transactions/{transactionId}/post", {
      params,
      body: { accountId: checking.id, date: transaction.date },
    }),
  );
  await page.getByRole("button", { name: "Update", exact: true }).click();
  await expect(
    page.getByText("Transaction has already been posted and cannot be updated"),
  ).toBeVisible();
  await expect(
    page.getByRole("textbox", { name: "Amount", exact: true }),
  ).toHaveValue(/9/u);
  await expectFunds(page, [groceries.name]);
  expect(await getTransaction(transaction.id)).toMatchObject({ amount: 8 });
});
