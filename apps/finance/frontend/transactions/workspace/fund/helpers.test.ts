import {
  type FundDestinationDraft,
  type FundSourceDraft,
  buildCreateRequest,
  buildDestinationFundFilter,
  buildSourceFundFilter,
  buildUpdateRequest,
  getBalancesWithoutTransaction,
} from "@/transactions/workspace/fund/helpers";
import { expect, test } from "@playwright/test";
import type { AccountingPeriod } from "@/accounting-periods/types";
import dayjs from "dayjs";

const july: AccountingPeriod = {
  id: "july",
  year: 2026,
  month: 7,
  name: "July 2026",
  isOpen: true,
};
const date = dayjs("2026-07-05");

/**
 * Creates one side of a fund transaction.
 */
const createSide = function (
  fundId: string | null,
  amount: number | null = null,
): FundSourceDraft & FundDestinationDraft {
  return {
    fund: fundId === null ? null : { fundId, fundName: fundId },
    amount,
  };
};

test("creates a request for the total of every destination", () => {
  expect(
    buildCreateRequest(july, null, date, "Note", createSide("groceries"), [
      createSide("dining", 0.1),
      createSide("gas", 0.2),
    ]),
  ).toEqual({
    type: "Fund",
    accountingPeriodId: "july",
    date: "2026-07-05",
    note: "Note",
    amount: 0.3,
    source: { fundId: "groceries" },
    destinations: [
      { fundId: "dining", amount: 0.1 },
      { fundId: "gas", amount: 0.2 },
    ],
  });
});

test("isn't ready while anything is missing or a fund is repeated", () => {
  const source = createSide("groceries");
  const cases: readonly [FundSourceDraft, FundDestinationDraft[]][] = [
    [createSide(null), [createSide("dining", 5)]],
    [source, []],
    [source, [createSide(null, 5)]],
    [source, [createSide("dining")]],
    [source, [createSide("dining", 0)]],
    [source, [createSide("groceries", 5)]],
    [source, [createSide("dining", 5), createSide("dining", 5)]],
  ];

  for (const [from, to] of cases) {
    expect(buildCreateRequest(july, date, null, "", from, to)).toBeNull();
    expect(buildUpdateRequest(july, date, "", from, to)).toBeNull();
  }
});

test("needs a date when changing a saved transaction", () => {
  const source = createSide("groceries");
  const destinations = [createSide("dining", 5)];

  expect(buildUpdateRequest(july, null, "", source, destinations)).toBeNull();
  expect(
    buildUpdateRequest(july, date, "", source, destinations),
  ).toMatchObject({ date: "2026-07-05", amount: 5 });
});

test("offers only funds that aren't used elsewhere in the transaction", () => {
  const funds = ["groceries", "dining", "gas"].map((id) => ({
    id,
    name: id,
    description: "",
  }));
  const destinations = [createSide("dining"), createSide(null)];
  const getNames = (
    filter: (fund: (typeof funds)[number]) => boolean,
  ): string[] => funds.filter(filter).map(({ name }) => name);

  expect(getNames(buildSourceFundFilter(destinations))).toEqual([
    "groceries",
    "gas",
  ]);
  expect(
    getNames(
      buildDestinationFundFilter(destinations, 1, {
        fundId: "groceries",
        fundName: "groceries",
      }),
    ),
  ).toEqual(["gas"]);
  expect(getNames(buildDestinationFundFilter(destinations, 0, null))).toEqual([
    "groceries",
    "dining",
    "gas",
  ]);
});

test("takes the transaction being edited out of the balances it is posted in", () => {
  const transaction = {
    date: "2026-07-05",
    source: {
      fund: {
        fund: { id: "groceries" },
        previousBalance: { postedBalance: 100 },
        newBalance: { postedBalance: 89.9 },
      },
    },
    destinations: [
      {
        fund: {
          fund: { id: "dining" },
          previousBalance: { postedBalance: 20 },
          newBalance: { postedBalance: 30.1 },
        },
      },
    ],
  };
  const balances = { groceries: 89.9, dining: 40.1, gas: 5 };

  expect(getBalancesWithoutTransaction(balances, date, transaction)).toEqual({
    groceries: 100,
    dining: 30,
    gas: 5,
  });
  expect(
    getBalancesWithoutTransaction(
      balances,
      date.subtract(1, "day"),
      transaction,
    ),
  ).toEqual(balances);
  expect(getBalancesWithoutTransaction(balances, date, null)).toEqual(balances);
});
