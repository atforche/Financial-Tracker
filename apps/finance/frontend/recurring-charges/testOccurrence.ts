import {
  IntervalUnit,
  type RecurringCharge,
  type RecurringChargeOccurrence,
} from "@/recurring-charges/types";

/**
 * Creates a date that a recurring charge is due for tests, which is monthly at the market unless changed.
 */
const createOccurrence = function (
  changes: Partial<RecurringCharge> = {},
  date = "2026-07-10",
): RecurringChargeOccurrence {
  return {
    date,
    recurringCharge: {
      id: "charge",
      destinations: [
        {
          accountId: null,
          locationId: "market",
          name: "Market",
          fundId: "groceries",
          fundName: "Groceries",
          amount: changes.amount === undefined ? 20 : changes.amount,
        },
      ],
      accountId: "checking",
      accountName: "Checking",
      amount: 20,
      averageMonthlyAmount: 20,
      funds: [{ fundId: "groceries", expectedAmount: 20, monthlyAmount: 20 }],
      intervalCount: 1,
      intervalUnit: IntervalUnit.Month,
      nextDate: date,
      lastPayment: null,
      ...changes,
    },
  };
};

export default createOccurrence;
