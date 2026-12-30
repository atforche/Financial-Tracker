import {
  autoAssignIncomeFundAssignments,
  getSuggestedAmount,
} from "@/funds/assignmentPlanner/helpers";
import { expect, test } from "@playwright/test";
import type { FundWithBalance } from "@/funds/types";

/**
 * Creates a fund whose ID is its name.
 */
const createFund = function (name: string): FundWithBalance {
  return {
    id: name,
    name,
    description: "",
    currentBalance: { postedBalance: 0 },
    pendingAmount: 0,
  };
};

const unassigned = createFund("Unassigned");
const funds = [
  unassigned,
  createFund("Gas"),
  createFund("Groceries"),
  createFund("Savings"),
];

test.describe("auto-assigning income", () => {
  /**
   * Gets the name and amount of each fund that income is assigned to.
   */
  const autoAssign = (
    amount: number | null,
    contributions: readonly [string, number][],
  ): [string, number][] =>
    autoAssignIncomeFundAssignments(
      amount,
      funds,
      new Map(contributions),
      unassigned,
    ).map((assignment) => [assignment.fundName, assignment.amount]);

  test("fills the funds that need the most first", () => {
    expect(
      autoAssign(100, [
        ["Gas", 30],
        ["Groceries", 80],
        ["Savings", 50],
      ]),
    ).toEqual([
      ["Unassigned", 0],
      ["Groceries", 80],
      ["Savings", 20],
    ]);
  });

  test("leaves what no fund needs unassigned", () => {
    expect(
      autoAssign(100, [
        ["Gas", 30],
        ["Savings", 0],
      ]),
    ).toEqual([
      ["Unassigned", 70],
      ["Gas", 30],
    ]);
  });

  test("assigns nothing without an amount", () => {
    expect(autoAssign(null, [["Gas", 30]])).toEqual([]);
    expect(autoAssign(0, [["Gas", 30]])).toEqual([["Unassigned", 0]]);
  });
});

test("suggests what is left over by the other funds, but never less than nothing", () => {
  const assignments = [
    { fundId: "Gas", fundName: "Gas", amount: 30 },
    { fundId: "", fundName: "", amount: 0 },
  ];

  expect(getSuggestedAmount(100, assignments, 1)).toBe(70);
  expect(getSuggestedAmount(100, assignments, 1, 50)).toBe(50);
  expect(getSuggestedAmount(20, assignments, 1)).toBe(0);
});
