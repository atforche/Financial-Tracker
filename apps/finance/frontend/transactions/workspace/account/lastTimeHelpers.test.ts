import { type AccountTransaction, TransactionType } from "@/transactions/types";
import {
  type AccountTransactionDraft,
  type TransactionParty,
  changeDestination,
  createEmptyAccountTransaction,
  createEmptyDestination,
} from "@/transactions/workspace/account/helpers";
import { AccountType, type AccountWithBalance } from "@/accounts/types";
import {
  applyLastTime,
  createInitialDraft,
  describeLastTime,
  findLastTime,
  findLastTimeLocation,
} from "@/transactions/workspace/account/lastTimeHelpers";
import { expect, test } from "@playwright/test";
import type { AccountingPeriod } from "@/accounting-periods/types";
import { BalanceEventTypeModel } from "@/framework/data/api";
import createOccurrence from "@/recurring-charges/testOccurrence";

/**
 * A side of a saved account transaction.
 */
type SavedParty = AccountTransaction["source"];

/**
 * A destination of a saved account transaction.
 */
type SavedDestination = AccountTransaction["destinations"][number];

/**
 * Creates an open accounting period in 2026.
 */
const createPeriod = function (month: number): AccountingPeriod {
  return {
    id: `period-${month}`,
    year: 2026,
    month,
    name: `2026-${month}`,
    isOpen: true,
  };
};

const july = createPeriod(7);
const atMarket = { locationId: "market", side: "destination" } as const;
const fromEmployer = { locationId: "employer", side: "source" } as const;

const event = {
  source: { displayName: "" },
  destinations: [],
  isPosted: true,
  eventDate: "2026-07-06",
  previousBalance: null,
  newBalance: null,
  accountingPeriod: july,
  transactionId: "transaction",
  transactionDate: "2026-07-05",
  transactionSequence: 1,
};

/**
 * Creates a posted account as one side of a saved transaction.
 */
const savedAccount = function (name: string): SavedParty {
  return {
    account: {
      ...event,
      type: BalanceEventTypeModel.Debit,
      amount: 10,
      fundNames: [],
      account: {
        id: name.toLowerCase(),
        name,
        type: AccountType.Standard,
        financialInstitution: null,
      },
    },
  };
};

/**
 * Creates a location as one side of a saved transaction.
 */
const savedLocation = function (name: string): SavedParty {
  return { location: { id: name.toLowerCase(), name, amount: 10 } };
};

/**
 * Creates a saved destination that is assigned to groceries.
 */
const savedDestination = function (
  party: SavedParty,
  amount: number,
): SavedDestination {
  return {
    ...party,
    amount,
    postedDate: "2026-07-06",
    fundAssignments: [
      {
        ...event,
        type: BalanceEventTypeModel.Debit,
        fund: { id: "groceries", name: "Groceries", description: "" },
        accountNames: [],
        amount,
      },
    ],
    fundGoals: [],
  };
};

/**
 * Creates a saved transaction, which is spending from checking at the market unless changed.
 */
const createSaved = function (
  amount: number,
  changes: Partial<AccountTransaction> = {},
): AccountTransaction {
  return {
    id: "transaction",
    transactionType: TransactionType.Spending,
    accountingPeriodId: "period",
    accountingPeriodName: "2026-7",
    date: "2026-07-05",
    sequence: 1,
    note: "Only about last time",
    amount,
    fullyPosted: true,
    source: savedAccount("Checking"),
    destinations: [savedDestination(savedLocation("Market"), amount)],
    incomeLines: [],
    incomeDeductions: [],
    expectedIncomeSourceId: null,
    recurringCharge: null,
    ...changes,
  };
};

const paycheck = createSaved(90, {
  transactionType: TransactionType.Income,
  source: savedLocation("Employer"),
  destinations: [
    savedDestination(savedAccount("Checking"), 60),
    savedDestination(savedAccount("Savings"), 30),
  ],
  incomeLines: [{ description: "Salary", amount: 100 }],
  incomeDeductions: [{ description: "Tax", amount: 10 }],
  expectedIncomeSourceId: "source-of-another-period",
});

const nobody: TransactionParty = {
  account: null,
  location: null,
  builtInParty: null,
};
const visa: TransactionParty = {
  account: {
    accountId: "visa",
    accountName: "Visa",
    accountType: AccountType.CreditCard,
    postedDate: null,
  },
  location: null,
  builtInParty: null,
};
const market: TransactionParty = {
  account: null,
  location: { id: "market", name: "Market" },
  builtInParty: null,
};
const employer: TransactionParty = {
  account: null,
  location: { id: "employer", name: "Employer" },
  builtInParty: null,
};

/**
 * Creates a draft with no amounts yet.
 */
const createDraft = function (
  source: TransactionParty,
  destination: TransactionParty,
): AccountTransactionDraft {
  return {
    ...createEmptyAccountTransaction(),
    source,
    destinations: [{ ...createEmptyDestination(), ...destination }],
  };
};

test.describe("whether the last transaction is worth offering", () => {
  test("it is when its amount was the same as the time before", () => {
    const last = createSaved(20);
    expect(
      findLastTime([last, createSaved(20), createSaved(5)], atMarket, july),
    ).toBe(last);
  });

  test("it isn't when the amount changed or there was only one", () => {
    expect(
      findLastTime(
        [createSaved(20), createSaved(21), createSaved(20)],
        atMarket,
        july,
      ),
    ).toBeNull();
    expect(findLastTime([createSaved(20)], atMarket, july)).toBeNull();
    expect(findLastTime([], atMarket, july)).toBeNull();
  });

  test("it is for a paycheck with income lines, whatever the amount", () => {
    expect(findLastTime([paycheck], fromEmployer, july)).toBe(paycheck);
  });

  test("money the other way doesn't count", () => {
    const refund = createSaved(20, {
      transactionType: TransactionType.Refund,
      source: savedLocation("Market"),
      destinations: [savedDestination(savedAccount("Checking"), 20)],
    });
    const last = createSaved(20);
    expect(findLastTime([refund, last], atMarket, july)).toBeNull();
    expect(findLastTime([refund, last, createSaved(20)], atMarket, july)).toBe(
      last,
    );
  });

  test("spending that was split across places is never offered or compared", () => {
    const split = createSaved(20, {
      destinations: [
        savedDestination(savedLocation("Market"), 12),
        savedDestination(savedLocation("Pharmacy"), 8),
      ],
    });
    expect(
      findLastTime([split, createSaved(20), createSaved(20)], atMarket, july),
    ).toBeNull();
    expect(findLastTime([createSaved(20), split], atMarket, july)).toBeNull();
  });

  test("a later accounting period is ignored", () => {
    const transactions = [createSaved(20), createSaved(20)];
    expect(
      findLastTime(transactions, atMarket, createPeriod(8)),
    ).not.toBeNull();
    expect(findLastTime(transactions, atMarket, createPeriod(6))).toBeNull();
  });
});

test.describe("when to look for the last transaction", () => {
  test("once a saved location is chosen on either side", () => {
    expect(findLastTimeLocation(createDraft(visa, market))).toEqual({
      locationId: "market",
      side: "destination",
    });
    expect(findLastTimeLocation(createDraft(employer, nobody))).toEqual({
      locationId: "employer",
      side: "source",
    });
    expect(findLastTimeLocation(createDraft(visa, nobody))).toBeNull();
    expect(
      findLastTimeLocation(
        createDraft(visa, {
          account: null,
          location: { id: null, name: "New" },
          builtInParty: null,
        }),
      ),
    ).toBeNull();
  });

  test("not once there is something to lose", () => {
    const draft = createDraft(visa, market);
    const [destination = createEmptyDestination()] = draft.destinations;
    expect(
      findLastTimeLocation({
        ...draft,
        destinations: [{ ...destination, amount: 5 }],
      }),
    ).toBeNull();
    expect(
      findLastTimeLocation({
        ...draft,
        destinations: [destination, createEmptyDestination()],
      }),
    ).toBeNull();
    expect(
      findLastTimeLocation({
        ...draft,
        payDetails: { incomeLines: [], incomeDeductions: [] },
      }),
    ).toBeNull();
  });
});

test.describe("using the last transaction", () => {
  test("spending copies the account, amount, and fund, but not that it posted", () => {
    const draft = createDraft(nobody, market);
    expect(describeLastTime(draft, createSaved(20))).toMatch(
      /^Last time: Jul 5, 2026, \$\s?20\.00 from Checking$/u,
    );
    expect(applyLastTime(draft, createSaved(20))).toMatchObject({
      source: { account: { accountId: "checking", postedDate: null } },
      destinations: [
        {
          location: { id: "market" },
          amount: 20,
          spendingFundAssignments: [{ fundId: "groceries", amount: 20 }],
        },
      ],
      incomingMoney: null,
      payDetails: null,
    });
  });

  test("the fund changes with the location unless the user chose another", () => {
    const filled = applyLastTime(createDraft(nobody, market), createSaved(20));
    const cafe = {
      account: null,
      location: { id: "cafe", name: "Cafe" },
      builtInParty: null,
    };
    const getFunds = ({ destinations }: AccountTransactionDraft): string[] =>
      destinations.flatMap(({ spendingFundAssignments }) =>
        spendingFundAssignments.map(({ fundId }) => fundId),
      );
    expect(getFunds(changeDestination(filled, 0, market))).toEqual([
      "groceries",
    ]);
    expect(getFunds(changeDestination(filled, 0, { amount: 5 }))).toEqual([
      "groceries",
    ]);
    expect(getFunds(changeDestination(filled, 0, cafe))).toEqual([]);

    const chosen = changeDestination(filled, 0, {
      spendingFundAssignments: [
        { fundId: "dining", fundName: "Dining", amount: 20 },
      ],
    });
    expect(getFunds(changeDestination(chosen, 0, cafe))).toEqual(["dining"]);
  });

  test("an account that was already chosen is kept and not described", () => {
    const draft = createDraft(visa, market);
    expect(describeLastTime(draft, createSaved(20))).toMatch(/20\.00$/u);
    expect(applyLastTime(draft, createSaved(20)).source).toEqual(visa);

    const deposit = createSaved(20, {
      transactionType: TransactionType.Refund,
      source: savedLocation("Market"),
      destinations: [savedDestination(savedAccount("Checking"), 20)],
    });
    const refundDraft = createDraft(market, visa);
    expect(describeLastTime(refundDraft, deposit)).toMatch(/20\.00$/u);
    expect(applyLastTime(refundDraft, deposit)).toMatchObject({
      incomingMoney: "Refund",
      destinations: [{ account: { accountId: "visa" }, amount: 20 }],
    });
    expect(describeLastTime(createDraft(market, nobody), deposit)).toMatch(
      / to Checking$/u,
    );
  });

  test("a paycheck copies its lines and accounts, but not its funds or income source", () => {
    const draft = createDraft(employer, nobody);
    expect(describeLastTime(draft, paycheck)).toMatch(/ to 2 accounts$/u);
    const applied = applyLastTime(draft, paycheck);
    expect(applied).toMatchObject({
      incomingMoney: "Income",
      payDetails: {
        incomeLines: [{ description: "Salary", amount: 100 }],
        incomeDeductions: [{ description: "Tax", amount: 10 }],
      },
      destinations: [
        {
          account: { accountId: "checking", postedDate: null },
          amount: 60,
          incomeFundAssignments: [],
        },
        {
          account: { accountId: "savings", postedDate: null },
          amount: 30,
          incomeFundAssignments: [],
        },
      ],
    });
    // Undefined matches the new period's sources by name
    expect(applied.expectedIncomeSourceId).toBeUndefined();
    expect(
      applyLastTime({ ...draft, expectedIncomeSourceId: "chosen" }, paycheck)
        .expectedIncomeSourceId,
    ).toBe("chosen");
  });
});

test.describe("what a new transaction starts with", () => {
  const visaAccount: AccountWithBalance = {
    id: "visa",
    name: "Visa",
    type: AccountType.CreditCard,
    financialInstitution: null,
    currentBalance: { postedBalance: 0 },
    pendingAmount: 0,
  };

  test("nothing, or the account that the user was looking at", () => {
    expect(createInitialDraft([visaAccount], null, null)).toEqual(
      createEmptyAccountTransaction(),
    );
    expect(createInitialDraft([visaAccount], "visa", null)).toEqual({
      ...createEmptyAccountTransaction(),
      source: visa,
    });
  });

  test("the details of a recurring charge being entered", () => {
    const occurrence = createOccurrence({ accountId: "visa", amount: 20 });
    expect(createInitialDraft([visaAccount], null, occurrence)).toMatchObject({
      source: { account: { accountId: "visa" } },
      destinations: [
        {
          location: { id: "market" },
          amount: 20,
          spendingFundAssignments: [{ fundId: "groceries", amount: 20 }],
        },
      ],
      recurringCharge: { recurringChargeId: "charge", date: "2026-07-10" },
    });
    expect(
      createInitialDraft(
        [visaAccount],
        null,
        createOccurrence({ amount: null }),
      ).destinations,
    ).toMatchObject([
      {
        amount: null,
        spendingFundAssignments: [{ fundId: "groceries", amount: 0 }],
      },
    ]);
  });
});
