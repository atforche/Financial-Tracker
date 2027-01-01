import { type AccountTransaction, TransactionType } from "@/transactions/types";
import {
  type AccountTransactionDestinationDraft,
  type AccountTransactionDraft,
  IncomingMoney,
  type ResolvedAccountTransaction,
  type TransactionParty,
  buildCreateRequest,
  buildUpdateRequest,
  changeDestination,
  changeSource,
  createAccountTransactionDraft,
  createEmptyAccountTransaction,
  createEmptyDestination,
  resolveAccountTransaction,
} from "@/transactions/workspace/account/helpers";
import {
  type FundAssignmentDraft,
  addFundAssignment,
  deleteFundAssignment,
} from "@/funds/assignmentPlanner/helpers";
import { expect, test } from "@playwright/test";
import { AccountType } from "@/accounts/types";
import type { AccountingPeriod } from "@/accounting-periods/types";
import { BalanceEventTypeModel } from "@/framework/data/api";
import { BuiltInParty } from "@/transactions/builtInParties";
import type { Fund } from "@/funds/types";
import createOccurrence from "@/recurring-charges/testOccurrence";
import dayjs from "dayjs";

/**
 * What an account transaction is resolved against.
 */
type ResolveOptions = Parameters<typeof resolveAccountTransaction>[1];

/**
 * Creates a fund whose ID is its name in lowercase.
 */
const createFund = function (name: string): Fund {
  return { id: name.toLowerCase(), name, description: "" };
};

/**
 * Creates a choice of account.
 */
const createAccount = function (
  name: string,
  accountType: AccountType,
): TransactionParty {
  return {
    account: {
      accountId: name.toLowerCase(),
      accountName: name,
      accountType,
      postedDate: null,
    },
    location: null,
    builtInParty: null,
  };
};

/**
 * Creates a choice of saved location.
 */
const createLocation = function (name: string): TransactionParty {
  return {
    account: null,
    location: { id: name.toLowerCase(), name },
    builtInParty: null,
  };
};

/**
 * Creates a choice of built-in party.
 */
const createBuiltIn = function (builtInParty: BuiltInParty): TransactionParty {
  return { account: null, location: null, builtInParty };
};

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

const nobody: TransactionParty = {
  account: null,
  location: null,
  builtInParty: null,
};
const checking = createAccount("Checking", AccountType.Standard);
const visa = createAccount("Visa", AccountType.CreditCard);
const mortgage = createAccount("Mortgage", AccountType.Debt);
const brokerage = createAccount("Brokerage", AccountType.Investment);
const market = createLocation("Market");
const cafe = createLocation("Cafe");
const kiosk = createLocation("Kiosk");
const employer = createLocation("Employer Inc");
const interest = createBuiltIn(BuiltInParty.InterestOrDividends);
const gift = createBuiltIn(BuiltInParty.Gift);
const fees = createBuiltIn(BuiltInParty.Fees);

const unassigned = createFund("Unassigned");
const groceries = createFund("Groceries");
const dining = createFund("Dining");
const funds = [unassigned, groceries, dining];
const june = createPeriod(6);
const july = createPeriod(7);

const options: ResolveOptions = {
  expectedIncomeSources: [
    {
      id: "employer-source",
      name: "Employer",
      incomeLines: [],
      incomeDeductions: [],
      expectedDates: [],
      netAmount: { total: 0, tracked: 0, untracked: 0 },
      expectedAmount: { total: 0, tracked: 0, untracked: 0 },
      receivedAmount: { total: 0, tracked: 0, untracked: 0 },
      untrackedTransfers: [],
    },
  ],
  funds,
  fundSuggestions: [
    {
      locationId: "market",
      suggestedFundId: groceries.id,
      suggestedFundStartDate: "2026-07-01",
      recentFundIds: [groceries.id],
    },
    {
      locationId: "cafe",
      suggestedFundId: dining.id,
      suggestedFundStartDate: null,
      recentFundIds: [dining.id],
    },
    {
      locationId: "kiosk",
      suggestedFundId: null,
      suggestedFundStartDate: null,
      recentFundIds: [dining.id, groceries.id],
    },
  ],
  accountingPeriod: july,
};

/**
 * Creates a fund assignment that the user chose.
 */
const assign = function (fund: Fund, amount: number): FundAssignmentDraft {
  return { fundId: fund.id, fundName: fund.name, amount };
};

/**
 * Creates a destination with everything that isn't provided left empty.
 */
const createDestination = function (
  party: TransactionParty,
  values: Partial<AccountTransactionDestinationDraft> = {},
): AccountTransactionDestinationDraft {
  return { ...createEmptyDestination(), ...party, ...values };
};

/**
 * Creates a draft with everything that isn't provided left empty.
 */
const createDraft = function (
  source: TransactionParty,
  destinations: AccountTransactionDestinationDraft[],
  values: Partial<AccountTransactionDraft> = {},
): AccountTransactionDraft {
  return {
    ...createEmptyAccountTransaction(),
    source,
    destinations,
    ...values,
  };
};

/**
 * Gets the names and amounts of the spending funds shown for a destination.
 */
const getSpendingFunds = function (
  { destinations }: ResolvedAccountTransaction,
  index = 0,
): [string, number][] {
  return (destinations[index]?.spendingFundAssignments ?? []).map(
    ({ fundName, amount }) => [fundName, amount],
  );
};

/**
 * Gets the first destination's spending funds after an edit to its fund rows, which starts from the rows on screen.
 */
const editSpendingFunds = function (
  draft: AccountTransactionDraft,
  edit: (fundAssignments: FundAssignmentDraft[]) => FundAssignmentDraft[],
): AccountTransactionDraft {
  const [destination] = resolveAccountTransaction(draft, options).destinations;
  return changeDestination(draft, 0, {
    spendingFundAssignments: edit(destination?.spendingFundAssignments ?? []),
  });
};

/**
 * Builds the request that creating the draft would send, or null while it is unfinished.
 */
const buildRequest = function (
  draft: AccountTransactionDraft,
): ReturnType<typeof buildCreateRequest> {
  return buildCreateRequest(
    draft,
    resolveAccountTransaction(draft, options),
    july,
    dayjs("2026-07-05"),
    "Note",
  );
};

test.describe("transaction type", () => {
  const cases: readonly {
    readonly name: string;
    readonly source: TransactionParty;
    readonly destinations: readonly TransactionParty[];
    readonly incomingMoney?: IncomingMoney;
    readonly type: TransactionType | null;
  }[] = [
    {
      name: "budgeted account to a location is spending",
      source: checking,
      destinations: [market],
      type: TransactionType.Spending,
    },
    {
      name: "budgeted account to an account outside the budget is spending",
      source: checking,
      destinations: [mortgage],
      type: TransactionType.Spending,
    },
    {
      name: "budgeted account to several places outside the budget is spending",
      source: checking,
      destinations: [mortgage, market],
      type: TransactionType.Spending,
    },
    {
      name: "between budgeted accounts is a transfer",
      source: checking,
      destinations: [visa],
      type: TransactionType.Transfer,
    },
    {
      name: "between accounts outside the budget is a transfer",
      source: brokerage,
      destinations: [mortgage],
      type: TransactionType.Transfer,
    },
    {
      name: "location to a budgeted account is unknown until answered",
      source: market,
      destinations: [checking],
      type: null,
    },
    {
      name: "location to a budgeted account is income when answered so",
      source: market,
      destinations: [checking],
      incomingMoney: IncomingMoney.Income,
      type: TransactionType.Income,
    },
    {
      name: "location to a budgeted account is a refund when answered so",
      source: market,
      destinations: [checking],
      incomingMoney: IncomingMoney.Refund,
      type: TransactionType.Refund,
    },
    {
      name: "expected income source to a budgeted account is income",
      source: employer,
      destinations: [checking],
      type: TransactionType.Income,
    },
    {
      name: "expected income source can still be answered as a refund",
      source: employer,
      destinations: [checking],
      incomingMoney: IncomingMoney.Refund,
      type: TransactionType.Refund,
    },
    {
      name: "income can also go to accounts outside the budget",
      source: employer,
      destinations: [checking, brokerage],
      type: TransactionType.Income,
    },
    {
      name: "a built-in source to a budgeted account is income without asking",
      source: gift,
      destinations: [checking],
      type: TransactionType.Income,
    },
    {
      name: "a built-in source ignores an answer that was given for a location",
      source: gift,
      destinations: [checking],
      incomingMoney: IncomingMoney.Refund,
      type: TransactionType.Income,
    },
    {
      name: "dividends to an account outside the budget are a transfer",
      source: interest,
      destinations: [brokerage],
      type: TransactionType.Transfer,
    },
    {
      name: "fees from a budgeted account are spending",
      source: checking,
      destinations: [fees],
      type: TransactionType.Spending,
    },
    {
      name: "fees from an account outside the budget are a transfer",
      source: brokerage,
      destinations: [fees],
      type: TransactionType.Transfer,
    },
    {
      name: "an unfinished destination doesn't change the type",
      source: checking,
      destinations: [market, nobody],
      type: TransactionType.Spending,
    },
    {
      name: "no destination has no type",
      source: checking,
      destinations: [nobody],
      type: null,
    },
  ];
  for (const { name, source, destinations, incomingMoney, type } of cases) {
    test(name, () => {
      const resolved = resolveAccountTransaction(
        createDraft(
          source,
          destinations.map((destination) => createDestination(destination)),
          { incomingMoney: incomingMoney ?? null },
        ),
        options,
      );

      expect(resolved.type).toBe(type);
      expect(resolved.problem).toBeNull();
    });
  }
});

test.describe("unsupported combinations", () => {
  const cases: readonly {
    readonly name: string;
    readonly source: TransactionParty;
    readonly destinations: readonly TransactionParty[];
    readonly incomingMoney?: IncomingMoney;
    readonly problem: RegExp;
  }[] = [
    {
      name: "the same account twice",
      source: checking,
      destinations: [checking],
      problem: /same account/u,
    },
    {
      name: "one location to another",
      source: market,
      destinations: [cafe],
      problem: /one location to another/u,
    },
    {
      name: "a transfer combined with spending",
      source: checking,
      destinations: [visa, market],
      problem: /part of it spends money/u,
    },
    {
      name: "an account outside the budget to a budgeted account and a location",
      source: brokerage,
      destinations: [checking, market],
      problem: /part of it goes somewhere else/u,
    },
    {
      name: "a built-in source without an account",
      source: gift,
      destinations: [market],
      problem: /Choose one of your accounts/u,
    },
    {
      name: "interest into a loan",
      source: interest,
      destinations: [mortgage],
      problem: /can't go into a loan or credit card/u,
    },
    {
      name: "interest into a credit card",
      source: interest,
      destinations: [visa],
      problem: /can't go into a loan or credit card/u,
    },
    {
      name: "fees twice",
      source: checking,
      destinations: [fees, fees],
      problem: /Fees are used more than once/u,
    },
    {
      name: "a refund to an account outside the budget",
      source: market,
      destinations: [checking, brokerage],
      incomingMoney: IncomingMoney.Refund,
      problem: /refund can only go to your budgeted accounts/u,
    },
  ];
  for (const { name, source, destinations, incomingMoney, problem } of cases) {
    test(`explains ${name}`, () => {
      const draft = createDraft(
        source,
        destinations.map((destination) =>
          createDestination(destination, {
            amount: 10,
            spendingFundAssignments: [assign(groceries, 10)],
          }),
        ),
        { incomingMoney: incomingMoney ?? null },
      );
      const resolved = resolveAccountTransaction(draft, options);

      expect(resolved.type).toBeNull();
      expect(resolved.problem).toMatch(problem);
      expect(buildRequest(draft)).toBeNull();
    });
  }
});

test.describe("suggested fund", () => {
  const atMarket = createDraft(checking, [
    createDestination(market, { amount: 10 }),
  ]);

  test("fills in the fund usually used at the location for the whole amount", () => {
    const resolved = resolveAccountTransaction(atMarket, options);

    expect(getSpendingFunds(resolved)).toEqual([["Groceries", 10]]);
    expect(buildRequest(atMarket)).toMatchObject({
      details: {
        destinations: [{ fundAssignments: [{ fundId: "groceries" }] }],
      },
    });
  });

  test("fills in the fund of the location that a refund comes from", () => {
    const resolved = resolveAccountTransaction(
      createDraft(cafe, [createDestination(checking, { amount: 10 })], {
        incomingMoney: IncomingMoney.Refund,
      }),
      options,
    );

    expect(getSpendingFunds(resolved)).toEqual([["Dining", 10]]);
  });

  test("gives each destination its own fund", () => {
    const resolved = resolveAccountTransaction(
      createDraft(checking, [
        createDestination(market, { amount: 10 }),
        createDestination(cafe, { amount: 5 }),
      ]),
      options,
    );

    expect(getSpendingFunds(resolved, 0)).toEqual([["Groceries", 10]]);
    expect(getSpendingFunds(resolved, 1)).toEqual([["Dining", 5]]);
  });

  test("leaves the fund blank without a clear favorite, but offers recent ones", () => {
    const draft = changeDestination(atMarket, 0, kiosk);
    const resolved = resolveAccountTransaction(draft, options);

    expect(getSpendingFunds(resolved)).toEqual([["", 10]]);
    expect(resolved.destinations[0]?.recentFundIds).toEqual([
      "dining",
      "groceries",
    ]);
    expect(buildRequest(draft)).toBeNull();
  });

  test("leaves the fund blank for a new location or an account", () => {
    for (const party of [
      {
        account: null,
        location: { id: null, name: "Market" },
        builtInParty: null,
      },
      mortgage,
    ]) {
      const resolved = resolveAccountTransaction(
        changeDestination(atMarket, 0, party),
        options,
      );
      expect(getSpendingFunds(resolved)).toEqual([["", 10]]);
    }
  });

  test("leaves the fund blank in a period before the fund existed", () => {
    const resolved = resolveAccountTransaction(atMarket, {
      ...options,
      accountingPeriod: june,
    });

    expect(getSpendingFunds(resolved)).toEqual([["", 10]]);
  });

  test("never suggests the unassigned fund or one that isn't available", () => {
    for (const suggestedFundId of [unassigned.id, "deleted"]) {
      const resolved = resolveAccountTransaction(atMarket, {
        ...options,
        fundSuggestions: [
          {
            locationId: "market",
            suggestedFundId,
            suggestedFundStartDate: null,
            recentFundIds: [],
          },
        ],
      });
      expect(getSpendingFunds(resolved)).toEqual([["", 10]]);
    }
  });

  test("suggests nothing for a saved transaction", () => {
    expect(
      getSpendingFunds(
        resolveAccountTransaction(atMarket, {
          expectedIncomeSources: [],
          funds,
        }),
      ),
    ).toEqual([["", 10]]);
  });

  test("follows the location until the user chooses a fund", () => {
    const moved = changeDestination(atMarket, 0, cafe);
    expect(getSpendingFunds(resolveAccountTransaction(moved, options))).toEqual(
      [["Dining", 10]],
    );

    const chosen = changeDestination(atMarket, 0, {
      spendingFundAssignments: [assign(groceries, 10)],
    });
    expect(
      getSpendingFunds(
        resolveAccountTransaction(changeDestination(chosen, 0, cafe), options),
      ),
    ).toEqual([["Groceries", 10]]);
  });

  test("still follows the location after another fund row is added and deleted", () => {
    const added = editSpendingFunds(atMarket, (rows) =>
      addFundAssignment(unassigned, 10, rows, false),
    );
    expect(getSpendingFunds(resolveAccountTransaction(added, options))).toEqual(
      expect.arrayContaining([
        ["Groceries", 10],
        ["", 0],
      ]),
    );

    const deleted = editSpendingFunds(added, (rows) =>
      deleteFundAssignment(unassigned, 10, rows, 1),
    );
    expect(
      getSpendingFunds(
        resolveAccountTransaction(changeDestination(deleted, 0, cafe), options),
      ),
    ).toEqual([["Dining", 10]]);
  });

  test("keeps a split when the location changes before its funds are chosen", () => {
    const blank = { fundId: "", fundName: "" };
    const split = changeDestination(atMarket, 0, {
      ...kiosk,
      spendingFundAssignments: [
        { ...blank, amount: 6, isSuggested: true },
        { ...blank, amount: 4 },
      ],
    });

    expect(
      getSpendingFunds(
        resolveAccountTransaction(changeDestination(split, 0, cafe), options),
      ),
    ).toEqual([
      ["Dining", 6],
      ["", 4],
    ]);
  });

  test("doesn't suggest a fund the user already chose for another part", () => {
    const split = changeDestination(atMarket, 0, {
      spendingFundAssignments: [
        { fundId: "", fundName: "", amount: 6, isSuggested: true },
        assign(dining, 4),
      ],
    });

    expect(
      getSpendingFunds(
        resolveAccountTransaction(changeDestination(split, 0, cafe), options),
      ),
    ).toEqual([
      ["", 6],
      ["Dining", 4],
    ]);
  });

  test("keeps a cleared fund blank until another location is chosen", () => {
    const cleared = changeDestination(atMarket, 0, {
      spendingFundAssignments: [
        assign(unassigned, 0),
        { fundId: "", fundName: "", amount: 10 },
      ],
    });
    const getFundNames = (draft: AccountTransactionDraft): string[] =>
      getSpendingFunds(resolveAccountTransaction(draft, options)).map(
        ([name]) => name,
      );

    expect(getFundNames(cleared)).toEqual([""]);
    expect(getFundNames(changeDestination(cleared, 0, { amount: 12 }))).toEqual(
      [""],
    );
    expect(getFundNames(changeSource(cleared, visa, []))).toEqual([""]);
    expect(getFundNames(changeDestination(cleared, 0, cafe))).toEqual([
      "Dining",
    ]);
  });
});

test.describe("fund assignments", () => {
  /**
   * Determines whether spending 10.00 with the funds is ready to save.
   */
  const canSave = (
    ...spendingFundAssignments: FundAssignmentDraft[]
  ): boolean =>
    buildRequest(
      createDraft(checking, [
        createDestination(kiosk, { amount: 10, spendingFundAssignments }),
      ]),
    ) !== null;

  test("must cover all of the spending", () => {
    expect(canSave(assign(groceries, 6), assign(dining, 4))).toBe(true);
    expect(canSave(assign(groceries, 6), assign(dining, 3.99))).toBe(false);
    expect(canSave(assign(groceries, 6), assign(dining, 4.01))).toBe(false);
  });

  test("give a single fund the whole amount, whatever it had before", () => {
    expect(canSave(assign(groceries, 3))).toBe(true);
  });

  test("add up without rounding errors", () => {
    const request = buildRequest(
      createDraft(checking, [
        createDestination(kiosk, {
          amount: 0.3,
          spendingFundAssignments: [
            assign(groceries, 0.1),
            assign(dining, 0.2),
          ],
        }),
      ]),
    );

    expect(request).toMatchObject({ amount: 0.3 });
  });

  test("leave the rest of income unassigned", () => {
    const createIncome = (amount: number): AccountTransactionDraft =>
      createDraft(employer, [
        createDestination(checking, {
          amount: 100,
          incomeFundAssignments: [assign(groceries, amount)],
        }),
      ]);
    const [destination] = resolveAccountTransaction(
      createIncome(60),
      options,
    ).destinations;

    expect(destination?.incomeFundAssignments).toEqual([
      assign(unassigned, 40),
      assign(groceries, 60),
    ]);
    expect(buildRequest(createIncome(60))).toMatchObject({
      details: {
        destinations: [
          { fundAssignments: [{ fundId: "groceries", amount: 60 }] },
        ],
      },
    });
    expect(buildRequest(createIncome(100.01))).toBeNull();
  });

  test("don't apply to transfers", () => {
    const request = buildRequest(
      createDraft(checking, [
        createDestination(visa, {
          amount: 10,
          spendingFundAssignments: [assign(groceries, 10)],
        }),
      ]),
    );

    expect(request).toMatchObject({
      details: { destinations: [{ fundAssignments: [] }], incomingMoney: null },
    });
  });
});

test.describe("income", () => {
  const payDetails = {
    incomeLines: [{ description: " Salary ", amount: 1000 }],
    incomeDeductions: [{ description: "Tax", amount: 200.5 }],
  };

  test("asks what incoming money is as soon as the location is chosen", () => {
    const asks = (
      source: TransactionParty,
      destination: TransactionParty,
    ): boolean =>
      resolveAccountTransaction(
        createDraft(source, [createDestination(destination)]),
        options,
      ).asksIncomingMoney;

    expect(asks(market, nobody)).toBe(true);
    expect(asks(market, checking)).toBe(true);
    expect(asks(brokerage, checking)).toBe(true);
    expect(asks(market, mortgage)).toBe(false);
    expect(asks(checking, market)).toBe(false);
    expect(asks(nobody, nobody)).toBe(false);
  });

  test("takes a single destination's amount from the pay details", () => {
    const draft = createDraft(employer, [createDestination(checking)], {
      payDetails,
    });
    const resolved = resolveAccountTransaction(draft, options);

    expect(resolved.isAmountFromPayDetails).toBe(true);
    expect(resolved.total).toBe(799.5);
    expect(buildRequest(draft)).toMatchObject({
      amount: 799.5,
      details: {
        incomingMoney: IncomingMoney.Income,
        incomeLines: [{ description: "Salary", amount: 1000 }],
        incomeDeductions: [{ description: "Tax", amount: 200.5 }],
        expectedIncomeSourceId: "employer-source",
      },
    });
  });

  test("must add up to the pay details across several destinations", () => {
    const createIncome = (brokerageAmount: number): AccountTransactionDraft =>
      createDraft(
        employer,
        [
          createDestination(checking, { amount: 700 }),
          createDestination(brokerage, { amount: brokerageAmount }),
        ],
        { payDetails },
      );

    expect(buildRequest(createIncome(99.5))).toMatchObject({ amount: 799.5 });
    expect(buildRequest(createIncome(99))).toBeNull();
  });

  test("needs a description and amount on every line", () => {
    for (const line of [
      { description: " ", amount: 10 },
      { description: "Bonus", amount: null },
      { description: "Bonus", amount: 0 },
    ]) {
      expect(
        buildRequest(
          createDraft(employer, [createDestination(checking)], {
            payDetails: {
              ...payDetails,
              incomeLines: [...payDetails.incomeLines, line],
            },
          }),
        ),
      ).toBeNull();
    }
  });

  test("leaves out pay details and the income source once it is a refund", () => {
    const request = buildRequest(
      createDraft(
        employer,
        [
          createDestination(checking, {
            amount: 10,
            spendingFundAssignments: [assign(groceries, 10)],
          }),
        ],
        { payDetails, incomingMoney: IncomingMoney.Refund },
      ),
    );

    expect(request).toMatchObject({
      amount: 10,
      details: {
        incomingMoney: IncomingMoney.Refund,
        incomeLines: [],
        incomeDeductions: [],
        expectedIncomeSourceId: null,
      },
    });
  });
});

test.describe("expected income source", () => {
  /**
   * Gets the expected income source of income from a source, after the user's own choice, if any.
   */
  const getSourceId = (
    source: TransactionParty,
    expectedIncomeSourceId: string | null | undefined,
    savedExpectedIncomeSourceId: string | null = null,
  ): string | null =>
    resolveAccountTransaction(
      createDraft(source, [createDestination(checking)], {
        expectedIncomeSourceId,
      }),
      { ...options, savedExpectedIncomeSourceId },
    ).expectedIncomeSourceId;

  test("matches the location by name unless the user chose one", () => {
    expect(getSourceId(employer, undefined)).toBe("employer-source");
    expect(getSourceId(market, undefined)).toBeNull();
    expect(getSourceId(market, "employer-source")).toBe("employer-source");
    expect(getSourceId(employer, null)).toBeNull();
  });

  test("drops a source of another period, but keeps the saved one", () => {
    expect(getSourceId(market, "other-source")).toBeNull();
    expect(getSourceId(market, "other-source", "other-source")).toBe(
      "other-source",
    );
  });

  test("goes by name again once a matching location is chosen", () => {
    const draft = createDraft(market, [createDestination(checking)], {
      expectedIncomeSourceId: null,
    });

    expect(
      changeSource(draft, employer, options.expectedIncomeSources)
        .expectedIncomeSourceId,
    ).toBeUndefined();
    expect(
      changeSource(draft, cafe, options.expectedIncomeSources)
        .expectedIncomeSourceId,
    ).toBeNull();
  });
});

test.describe("create request", () => {
  test("has everything the user entered", () => {
    const request = buildRequest(
      createDraft(checking, [
        createDestination(
          {
            account: null,
            location: { id: null, name: " Bakery " },
            builtInParty: null,
          },
          { amount: 4.5, spendingFundAssignments: [assign(dining, 4.5)] },
        ),
        createDestination(mortgage, {
          amount: 100,
          spendingFundAssignments: [assign(groceries, 60), assign(dining, 40)],
        }),
      ]),
    );

    expect(request).toEqual({
      type: "Account",
      accountingPeriodId: july.id,
      date: "2026-07-05",
      note: "Note",
      amount: 104.5,
      details: {
        source: { accountId: "checking", location: null, builtInParty: null },
        destinations: [
          {
            accountId: null,
            location: { newLocationName: "Bakery" },
            builtInParty: null,
            amount: 4.5,
            fundAssignments: [{ fundId: "dining", amount: 4.5 }],
          },
          {
            accountId: "mortgage",
            location: null,
            builtInParty: null,
            amount: 100,
            fundAssignments: [
              { fundId: "groceries", amount: 60 },
              { fundId: "dining", amount: 40 },
            ],
          },
        ],
        incomingMoney: null,
        incomeLines: [],
        incomeDeductions: [],
        expectedIncomeSourceId: null,
        recurringCharge: null,
      },
    });
  });

  test("has the built-in party that money comes from", () => {
    const draft = createDraft(gift, [
      createDestination(checking, { amount: 20 }),
    ]);

    expect(resolveAccountTransaction(draft, options)).toMatchObject({
      asksIncomingMoney: false,
      showsIncomeDetails: true,
    });
    expect(buildRequest(draft)).toMatchObject({
      details: {
        source: { accountId: null, location: null, builtInParty: "Gift" },
        incomingMoney: "Income",
      },
    });
  });

  test("isn't built while anything is missing", () => {
    const complete = createDraft(checking, [
      createDestination(market, { amount: 10 }),
    ]);
    const resolved = resolveAccountTransaction(complete, options);
    const date = dayjs("2026-07-05");

    expect(
      buildCreateRequest(complete, resolved, july, date, ""),
    ).not.toBeNull();
    expect(buildCreateRequest(complete, resolved, null, date, "")).toBeNull();
    expect(buildCreateRequest(complete, resolved, july, null, "")).toBeNull();
    for (const unfinished of [
      changeSource(complete, nobody, []),
      changeDestination(complete, 0, { amount: null }),
      changeDestination(complete, 0, { amount: 0 }),
      changeDestination(complete, 0, nobody),
      {
        ...complete,
        destinations: [...complete.destinations, createEmptyDestination()],
      },
    ]) {
      expect(buildRequest(unfinished)).toBeNull();
    }
  });
});

test.describe("recurring charge", () => {
  const spend = (
    recurringCharge: AccountTransactionDraft["recurringCharge"],
    location = market,
    source = checking,
  ): AccountTransactionDraft =>
    createDraft(source, [createDestination(location, { amount: 20 })], {
      recurringCharge,
    });
  const resolve = (
    draft: AccountTransactionDraft,
  ): ResolvedAccountTransaction =>
    resolveAccountTransaction(draft, {
      ...options,
      outstandingCharges: [
        createOccurrence({}, "2026-07-10"),
        createOccurrence({}, "2026-08-10"),
      ],
      paidDate: dayjs("2026-07-11"),
    });
  const due = { recurringChargeId: "charge", date: "2026-07-10" };
  const later = { recurringChargeId: "charge", date: "2026-08-10" };

  test("is the one that is due unless the user chose another or none", () => {
    expect(resolve(spend(undefined))).toMatchObject({
      recurringCharge: due,
      recurringChargeIndex: 0,
    });
    expect(resolve(spend(later)).recurringCharge).toEqual(later);
    expect(resolve(spend(null))).toMatchObject({
      recurringCharge: null,
      recurringChargeIndex: 0,
    });
    const draft = spend(undefined);
    expect(
      buildCreateRequest(draft, resolve(draft), july, dayjs(), "")?.type,
    ).toBe("Account");
    expect(
      buildCreateRequest(draft, resolve(draft), july, dayjs(), ""),
    ).toMatchObject({ details: { recurringCharge: due } });
  });

  test("is dropped once the money goes elsewhere or isn't spending", () => {
    expect(resolve(spend(due, cafe))).toMatchObject({
      recurringCharge: null,
      recurringChargeIndex: null,
    });
    expect(resolve(spend(due, checking, market)).recurringCharge).toBeNull();
  });

  test("a saved one stays available while the payment still covers it", () => {
    const { recurringCharge } = createOccurrence();
    const [atMarket] = recurringCharge.destinations;
    const saved = { recurringChargeId: "charge", date: "2026-06-10" };
    const split = [market, cafe].map((place) =>
      createDestination(place, { amount: 20 }),
    );
    const resolveSaved = (
      choice: typeof saved | null,
      destinations: typeof split,
      chargePlaces: readonly string[],
    ): ResolvedAccountTransaction =>
      resolveAccountTransaction(
        createDraft(checking, destinations, { recurringCharge: choice }),
        {
          ...options,
          savedPayment: {
            occurrence: createOccurrence(
              {
                destinations: chargePlaces.flatMap((locationId) =>
                  atMarket === undefined ? [] : [{ ...atMarket, locationId }],
                ),
              },
              saved.date,
            ),
            partyIds: ["market", "cafe"],
          },
          paidDate: dayjs("2026-06-10"),
        },
      );

    // Choosing none leaves it to be chosen again
    expect(resolveSaved(null, split, ["market", "cafe"])).toMatchObject({
      recurringCharge: null,
      payableCharges: [{ date: saved.date }],
      recurringChargeIndex: 0,
    });
    // Only the part that the charge doesn't cover can go
    const marketOnly = split.slice(0, 1);
    expect(resolveSaved(saved, marketOnly, ["market"])).toMatchObject({
      recurringCharge: saved,
    });
    expect(resolveSaved(saved, marketOnly, ["market", "cafe"])).toMatchObject({
      recurringCharge: null,
      payableCharges: [],
      recurringChargeIndex: null,
    });
    // The charge goes elsewhere now, but the payment hasn't changed
    expect(resolveSaved(saved, split, ["elsewhere"])).toMatchObject({
      recurringCharge: saved,
      recurringChargeIndex: 0,
    });
  });
});

test("saving a transaction without changing it keeps everything", () => {
  const event = {
    source: { displayName: "Employer Inc" },
    destinations: [],
    isPosted: false,
    previousBalance: null,
    newBalance: null,
    accountingPeriod: july,
    transactionId: "transaction",
    transactionDate: "2026-07-05",
    transactionSequence: 1,
  };
  const income: AccountTransaction = {
    id: "transaction",
    transactionType: TransactionType.Income,
    accountingPeriodId: july.id,
    accountingPeriodName: july.name,
    date: "2026-07-05",
    sequence: 1,
    note: "Paycheck",
    amount: 90,
    fullyPosted: false,
    source: { location: { id: "employer", name: "Employer Inc", amount: -90 } },
    destinations: [
      {
        account: {
          ...event,
          type: BalanceEventTypeModel.Credit,
          amount: 90,
          fundNames: [],
          account: {
            id: "checking",
            name: "Checking",
            type: AccountType.Standard,
            financialInstitution: null,
          },
        },
        amount: 90,
        postedDate: null,
        fundAssignments: [
          {
            ...event,
            type: BalanceEventTypeModel.Credit,
            fund: groceries,
            accountNames: [],
            amount: 30,
          },
        ],
        fundGoals: [],
      },
    ],
    incomeLines: [{ description: "Salary", amount: 100 }],
    incomeDeductions: [{ description: "Tax", amount: 10 }],
    expectedIncomeSourceId: "deleted-source",
    recurringCharge: null,
  };
  const draft = createAccountTransactionDraft(income);

  expect(
    buildUpdateRequest(
      draft,
      resolveAccountTransaction(draft, {
        expectedIncomeSources: [],
        savedExpectedIncomeSourceId: income.expectedIncomeSourceId,
        funds,
      }),
      dayjs(income.date),
      "Paycheck",
    ),
  ).toEqual({
    type: "Account",
    date: "2026-07-05",
    note: "Paycheck",
    amount: 90,
    details: {
      source: {
        accountId: null,
        location: { locationId: "employer" },
        builtInParty: null,
      },
      destinations: [
        {
          accountId: "checking",
          location: null,
          builtInParty: null,
          amount: 90,
          fundAssignments: [{ fundId: "groceries", amount: 30 }],
        },
      ],
      incomingMoney: IncomingMoney.Income,
      incomeLines: [{ description: "Salary", amount: 100 }],
      incomeDeductions: [{ description: "Tax", amount: 10 }],
      expectedIncomeSourceId: "deleted-source",
      recurringCharge: null,
    },
  });
});
