import {
  countDueSoon,
  findPaidOccurrence,
  formatDestinationFunds,
  formatDestinationNames,
  formatInterval,
  getPayableOccurrences,
  isNextDateValid,
  summarizeRecurringCharges,
} from "@/recurring-charges/helpers";
import { expect, test } from "@playwright/test";
import { IntervalUnit } from "@/recurring-charges/types";
import createOccurrence from "@/recurring-charges/testOccurrence";
import dayjs from "dayjs";

const july10 = dayjs("2026-07-10");

/**
 * Creates the amount that was paid at the market.
 */
const paid = function (
  amount: number | null,
): ReadonlyMap<string, number | null> {
  return new Map([["market", amount]]);
};
const mortgage = [
  { accountId: "mortgage", name: "Mortgage", amount: 270 },
  { accountId: "escrow", name: "Escrow", amount: 90 },
].map((destination) => ({
  ...destination,
  locationId: null,
  fundId: "home",
  fundName: "Home",
}));

test("intervals read as people say them", () => {
  const week = [1, 4].map((count) => formatInterval(count, IntervalUnit.Week));
  const month = [1, 3, 12, 18, 36].map((count) =>
    formatInterval(count, IntervalUnit.Month),
  );
  expect(week).toEqual(["Weekly", "Every 4 weeks"]);
  expect(month).toEqual([
    "Monthly",
    "Every 3 months",
    "Yearly",
    "Every 18 months",
    "Every 3 years",
  ]);
});

test.describe("which recurring charge spending pays", () => {
  test("it is one due around then for about that amount", () => {
    const occurrence = createOccurrence();
    const find = (amount: number | null, date: string): unknown =>
      findPaidOccurrence([occurrence], paid(amount), dayjs(date));
    expect(find(20, "2026-07-10")).toBe(occurrence);
    expect(find(23, "2026-07-24")).toBe(occurrence);
    expect(find(16, "2026-06-26")).toBe(occurrence);
    expect(find(20, "2026-07-25")).toBeNull();
    expect(find(25, "2026-07-10")).toBeNull();
    expect(find(null, "2026-07-10")).toBeNull();
  });

  test("any amount can pay one that varies", () => {
    const occurrence = createOccurrence({ amount: null });
    expect(findPaidOccurrence([occurrence], paid(93), july10)).toBe(occurrence);
    expect(findPaidOccurrence([occurrence], paid(null), july10)).toBe(
      occurrence,
    );
  });

  test("a location's charges are told apart by their amounts", () => {
    const small = createOccurrence({ amount: 9 }, "2026-07-08");
    const large = createOccurrence({ amount: 83 }, "2026-07-20");
    expect(findPaidOccurrence([small, large], paid(83), july10)).toBe(large);
    expect(findPaidOccurrence([small, large], paid(9), july10)).toBe(small);
    expect(findPaidOccurrence([small, large], paid(40), july10)).toBeNull();
  });

  test("weekly spending pays the week it is closest to", () => {
    const [last, next] = ["2026-07-07", "2026-07-14"].map((date) =>
      createOccurrence({ intervalUnit: IntervalUnit.Week }, date),
    );
    const both = [last ?? createOccurrence(), next ?? createOccurrence()];
    expect(findPaidOccurrence(both, paid(20), july10)).toBe(last);
    expect(findPaidOccurrence(both, paid(20), dayjs("2026-07-11"))).toBe(next);
    expect(findPaidOccurrence(both, paid(20), dayjs("2026-07-18"))).toBeNull();
  });
});

test("a split charge is only paid by everything that it goes to", () => {
  const occurrence = createOccurrence({ destinations: mortgage, amount: 360 });
  const getPayable = (...partyIds: string[]): unknown[] =>
    getPayableOccurrences([occurrence], partyIds, july10);
  expect(formatDestinationNames(mortgage)).toBe("Mortgage and Escrow");
  expect(formatDestinationFunds(mortgage)).toBe("Home");
  expect(getPayable("escrow", "market", "mortgage")).toEqual([occurrence]);
  expect(getPayable("mortgage")).toEqual([]);

  // An extra payment to one of them at the same time doesn't count
  const amounts = new Map([
    ["mortgage", 270],
    ["market", 500],
    ["escrow", 130],
  ]);
  expect(findPaidOccurrence([occurrence], amounts, july10)).toBe(occurrence);
  amounts.set("mortgage", 533);
  expect(findPaidOccurrence([occurrence], amounts, july10)).toBeNull();
});

test("only the closest dates at the location can be chosen", () => {
  const weeks = Array.from({ length: 10 }, (_, index) =>
    createOccurrence(
      { intervalUnit: IntervalUnit.Week },
      dayjs("2026-06-02").add(index, "week").format("YYYY-MM-DD"),
    ),
  );
  const elsewhere = createOccurrence({
    destinations: [
      {
        accountId: null,
        locationId: "cafe",
        name: "Cafe",
        fundId: "dining",
        fundName: "Dining",
        amount: 20,
      },
    ],
  });
  expect(
    getPayableOccurrences([...weeks, elsewhere], ["market"], july10).map(
      ({ date }) => date,
    ),
  ).toEqual([
    "2026-06-23",
    "2026-06-30",
    "2026-07-07",
    "2026-07-14",
    "2026-07-21",
    "2026-07-28",
  ]);
});

test("the chosen date stays payable however many are closer", () => {
  const weeks = Array.from({ length: 10 }, (_, week) =>
    createOccurrence({}, july10.add(week, "week").format("YYYY-MM-DD")),
  );
  const chosen = { recurringChargeId: "charge", date: "2026-09-11" };
  const getDates = (link: typeof chosen | null): string[] =>
    getPayableOccurrences(weeks, ["market"], july10, link).map(
      ({ date }) => date,
    );
  expect(getDates(null)).toHaveLength(6);
  expect(getDates(chosen)).toEqual([...getDates(null), "2026-09-11"]);
});

test("a mistyped year can't be the next date", () => {
  const dates = ["0202-07-10", "2026-07-10", "2202-07-10"].map((date) =>
    dayjs(date),
  );
  expect([null, ...dates].map(isNextDateValid)).toEqual([
    false,
    false,
    true,
    false,
  ]);
});

test("only past dates and those within a week are due soon", () => {
  const occurrences = ["2026-06-30", "2026-07-10", "2026-07-17", "2026-07-18"];
  expect(
    countDueSoon(
      occurrences.map((date) => ({ ...createOccurrence(), date })),
      july10.hour(20),
    ),
  ).toBe(3);
});

test("a fund counts its share of ongoing charges, and an account all of each", () => {
  const split = createOccurrence({
    id: "split",
    funds: [
      { fundId: "groceries", expectedAmount: 90, monthlyAmount: 30 },
      { fundId: "home", expectedAmount: 270, monthlyAmount: 90 },
    ],
  });
  const varying = createOccurrence({
    funds: [{ fundId: "groceries", expectedAmount: null, monthlyAmount: null }],
  });
  const ended = createOccurrence({ nextDate: null });
  const charges = [createOccurrence(), split, varying, ended].map(
    ({ recurringCharge }) => recurringCharge,
  );
  expect(
    summarizeRecurringCharges(charges, [split, split, varying], {
      type: "fund",
      id: "groceries",
    }),
  ).toMatchObject({
    monthlyAmount: 50,
    dueAmount: 180,
    charges: [{ expectedAmount: 20 }, { expectedAmount: 90 }, {}],
  });
  expect(
    summarizeRecurringCharges(charges, [split, varying], {
      type: "account",
      id: "checking",
    }),
  ).toMatchObject({
    dueAmount: 360,
    charges: [{ expectedAmount: 20 }, { expectedAmount: 360 }, {}],
  });
  expect(
    summarizeRecurringCharges(charges, [split], { type: "fund", id: "travel" }),
  ).toMatchObject({ charges: [], due: [], dueAmount: 0 });
});
