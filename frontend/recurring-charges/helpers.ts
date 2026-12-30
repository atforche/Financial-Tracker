import {
  IntervalUnit,
  type RecurringCharge,
  type RecurringChargeDestination,
  type RecurringChargeLink,
  type RecurringChargeOccurrence,
  type RecurringChargeSuggestion,
} from "@/recurring-charges/types";
import {
  type Transaction,
  TransactionType,
  asAccountTransaction,
} from "@/transactions/types";
import dayjs, { type Dayjs } from "dayjs";
import { formatCurrency, getCurrencyTotal } from "@/framework/currencyHelpers";

/**
 * How much an amount can differ from the expected one, as a share of it, and still look like the same charge.
 */
const similarAmountShare = 0.2;

/**
 * How many days a payment can be from when a charge is due and still look like it paid that charge.
 */
const maximumDaysApart = 14;

/**
 * How many dates of recurring charges the user can choose from.
 */
const maximumOptionCount = 6;

/**
 * The first and last dates that a recurring charge can be due next.
 */
const minimumNextDate = dayjs("2000-01-01");
const maximumNextDate = dayjs("2100-12-31");

/**
 * Describes how often a recurring charge happens.
 */
const formatInterval = function (count: number, unit: IntervalUnit): string {
  if (unit === IntervalUnit.Week) {
    return count === 1 ? "Weekly" : `Every ${count.toString()} weeks`;
  }
  if (count % 12 === 0) {
    return count === 12 ? "Yearly" : `Every ${(count / 12).toString()} years`;
  }
  return count === 1 ? "Monthly" : `Every ${count.toString()} months`;
};

/**
 * Describes what to expect a recurring charge to come to.
 */
const formatExpectedAmount = function ({
  amount,
  lastPayment,
}: Pick<RecurringCharge, "amount" | "lastPayment">): string {
  return amount !== null
    ? formatCurrency(amount)
    : lastPayment === null
      ? "Varies"
      : `${formatCurrency(lastPayment.amount)} last time`;
};

/**
 * Formats when a recurring charge is due next, with the year when it is far away.
 */
const formatNextDate = function (nextDate: string | null): string {
  if (nextDate === null) {
    return "Ended";
  }
  const date = dayjs(nextDate);
  return date.format(date.diff(dayjs(), "month") >= 11 ? "MMM YYYY" : "MMM D");
};

/**
 * The account that recurring charges are paid from, or the fund that they are assigned to.
 */
interface RecurringChargePayer {
  readonly type: "account" | "fund";
  readonly id: string;
}

/**
 * What a recurring charge takes from an account or fund, or null while its amount isn't known.
 */
interface PayerAmounts {
  readonly expectedAmount: number | null;
  readonly monthlyAmount: number | null;
}

/**
 * What recurring charges take from an account or fund.
 */
interface RecurringChargeSummary {
  readonly charges: (PayerAmounts & {
    readonly recurringCharge: RecurringCharge;
  })[];
  readonly monthlyAmount: number;

  /**
   * The dates that aren't entered yet, and what they come to.
   */
  readonly due: RecurringChargeOccurrence[];
  readonly dueAmount: number;
}

/**
 * Gets what a recurring charge takes from an account or fund, or null when it doesn't take anything from it.
 */
const getPayerAmounts = function (
  { accountId, averageMonthlyAmount, funds }: RecurringCharge,
  { type, id }: RecurringChargePayer,
): PayerAmounts | null {
  if (type === "fund") {
    return funds.find(({ fundId }) => fundId === id) ?? null;
  }
  const amounts = funds.map(({ expectedAmount }) => expectedAmount);
  return accountId === id
    ? {
        expectedAmount: amounts.includes(null)
          ? null
          : getCurrencyTotal(amounts),
        monthlyAmount: averageMonthlyAmount,
      }
    : null;
};

/**
 * Works out what ongoing recurring charges take from an account or fund, by when they are due next.
 */
const summarizeRecurringCharges = function (
  recurringCharges: readonly RecurringCharge[],
  outstanding: readonly RecurringChargeOccurrence[],
  payer: RecurringChargePayer,
): RecurringChargeSummary {
  const charges = recurringCharges.flatMap((recurringCharge) => {
    const amounts = getPayerAmounts(recurringCharge, payer);
    return amounts === null || recurringCharge.nextDate === null
      ? []
      : [
          {
            recurringCharge,
            expectedAmount: amounts.expectedAmount,
            monthlyAmount: amounts.monthlyAmount,
          },
        ];
  });
  const due = outstanding.filter(
    ({ recurringCharge }) => getPayerAmounts(recurringCharge, payer) !== null,
  );
  return {
    charges,
    monthlyAmount: getCurrencyTotal(
      charges.map(({ monthlyAmount }) => monthlyAmount),
    ),
    due,
    dueAmount: getCurrencyTotal(
      due.map(
        ({ recurringCharge }) =>
          getPayerAmounts(recurringCharge, payer)?.expectedAmount ?? null,
      ),
    ),
  };
};

/**
 * Names everywhere that a recurring charge sends money.
 */
const formatDestinationNames = function (
  destinations: readonly RecurringChargeDestination[],
): string {
  return new Intl.ListFormat("en-US").format(
    destinations.map(({ name }) => name),
  );
};

/**
 * Names the funds that pay for a recurring charge.
 */
const formatDestinationFunds = function (
  destinations: readonly RecurringChargeDestination[],
): string {
  return [...new Set(destinations.map(({ fundName }) => fundName))].join(", ");
};

/**
 * Gets the ID of the account or location that a recurring charge sends money to.
 */
const getPartyId = function ({
  accountId,
  locationId,
}: RecurringChargeDestination): string {
  return accountId ?? locationId ?? "";
};

/**
 * Determines whether two links are to the same date of the same recurring charge.
 */
const isSameLink = function (
  left: RecurringChargeLink | null,
  right: RecurringChargeLink | null,
): boolean {
  return (
    left?.recurringChargeId === right?.recurringChargeId &&
    left?.date === right?.date
  );
};

/**
 * Gets the link to a date that a recurring charge is due.
 */
const toLink = function ({
  recurringCharge,
  date,
}: RecurringChargeOccurrence): RecurringChargeLink {
  return { recurringChargeId: recurringCharge.id, date };
};

/**
 * Gets how many days there are between a date and when a recurring charge is due.
 */
const getDaysApart = function (
  { date }: RecurringChargeOccurrence,
  paidDate: Dayjs,
): number {
  return Math.abs(dayjs(date).diff(paidDate, "day"));
};

/**
 * Gets the dates of recurring charges that spending could pay, because it goes everywhere that they do, earliest first.
 * Leaves out those furthest from the date it was paid when there are many, but never the one that was chosen.
 */
const getPayableOccurrences = function (
  outstanding: readonly RecurringChargeOccurrence[],
  partyIds: readonly string[],
  paidDate: Dayjs,
  chosen: RecurringChargeLink | null = null,
): RecurringChargeOccurrence[] {
  return outstanding
    .filter(({ recurringCharge }) =>
      recurringCharge.destinations.every((destination) =>
        partyIds.includes(getPartyId(destination)),
      ),
    )
    .sort(
      (left, right) =>
        getDaysApart(left, paidDate) - getDaysApart(right, paidDate),
    )
    .filter(
      (occurrence, index) =>
        index < maximumOptionCount || isSameLink(toLink(occurrence), chosen),
    )
    .sort((left, right) => left.date.localeCompare(right.date));
};

/**
 * Finds the date of a recurring charge that spending most likely pays, or null when none is due around then for about
 * that amount.
 */
const findPaidOccurrence = function (
  payable: readonly RecurringChargeOccurrence[],
  paidAmounts: ReadonlyMap<string, number | null>,
  paidDate: Dayjs,
): RecurringChargeOccurrence | null {
  const candidates = payable.flatMap((occurrence) => {
    const {
      amount: expected,
      destinations,
      intervalCount,
      intervalUnit,
    } = occurrence.recurringCharge;
    // Other places can be paid at the same time
    const amounts = destinations.map(
      (destination) => paidAmounts.get(getPartyId(destination)) ?? null,
    );
    const amount = amounts.includes(null) ? null : getCurrencyTotal(amounts);
    const daysApart = getDaysApart(occurrence, paidDate);
    // Closer to this date than to the one before or after it
    const limit =
      intervalUnit === IntervalUnit.Week
        ? Math.min(3 * intervalCount, maximumDaysApart)
        : maximumDaysApart;
    const difference =
      expected === null ? 0 : Math.abs((amount ?? 0) - expected);
    return daysApart > limit ||
      (expected !== null &&
        (amount === null || difference > expected * similarAmountShare))
      ? []
      : [{ occurrence, difference, daysApart }];
  });
  const [closest] = candidates.sort(
    (left, right) =>
      left.difference - right.difference || left.daysApart - right.daysApart,
  );
  return closest?.occurrence ?? null;
};

/**
 * Starts a recurring charge from one payment, as if it were monthly, or returns null when the transaction isn't spending
 * or already pays a recurring charge.
 */
const createSuggestionFromTransaction = function (
  transaction: Transaction,
): RecurringChargeSuggestion | null {
  const payment = asAccountTransaction(transaction);
  const account = payment?.source.account?.account;
  if (
    payment?.transactionType !== TransactionType.Spending ||
    payment.recurringCharge !== null ||
    account === undefined
  ) {
    return null;
  }
  const destinations = payment.destinations.flatMap((destination) => {
    const party = destination.account?.account ?? destination.location;
    const [largest] = [...destination.fundAssignments].sort(
      (left, right) => right.amount - left.amount,
    );
    return party === null || party === undefined || largest === undefined
      ? []
      : [
          {
            accountId: destination.account?.account.id ?? null,
            locationId: destination.location?.id ?? null,
            name: party.name,
            fundId: largest.fund.id,
            fundName: largest.fund.name,
            amount: destination.amount,
          },
        ];
  });
  return {
    destinations,
    accountId: account.id,
    accountName: account.name,
    amount: payment.amount,
    lastAmount: payment.amount,
    lastDate: payment.date,
    intervalCount: 1,
    intervalUnit: IntervalUnit.Month,
    nextDate: dayjs(payment.date).add(1, "month").format("YYYY-MM-DD"),
    transactionIds: [payment.id],
  };
};

/**
 * Determines whether a recurring charge can be due next on a date. A mistyped year would make it due on every date
 * since.
 */
const isNextDateValid = function (date: Dayjs | null): date is Dayjs {
  return (
    date?.isValid() === true &&
    !date.isBefore(minimumNextDate, "day") &&
    !date.isAfter(maximumNextDate, "day")
  );
};

/**
 * Counts the dates that are past due or come up within a week.
 */
const countDueSoon = function (
  occurrences: readonly RecurringChargeOccurrence[],
  today: Dayjs,
): number {
  const lastDay = today.add(7, "day");
  return occurrences.filter(({ date }) => !dayjs(date).isAfter(lastDay, "day"))
    .length;
};

export {
  countDueSoon,
  createSuggestionFromTransaction,
  findPaidOccurrence,
  formatDestinationFunds,
  formatDestinationNames,
  formatExpectedAmount,
  formatInterval,
  formatNextDate,
  getPartyId,
  getPayableOccurrences,
  isNextDateValid,
  isSameLink,
  maximumNextDate,
  minimumNextDate,
  summarizeRecurringCharges,
  toLink,
};
export type { RecurringChargePayer, RecurringChargeSummary };
