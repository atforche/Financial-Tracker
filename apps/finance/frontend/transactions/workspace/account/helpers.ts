import { type AccountBalanceEventDraft, AccountType } from "@/accounts/types";
import {
  type AccountTransaction,
  type CreateTransactionRequest,
  type IncomeItem,
  TransactionType,
  type UpdateTransactionRequest,
} from "@/transactions/types";
import type {
  AccountingPeriod,
  ExpectedIncomeSource,
} from "@/accounting-periods/types";
import {
  CreateTransactionModelCreateAccountTransactionModelType,
  IncomingMoneyModel as IncomingMoney,
  UpdateTransactionModelUpdateAccountTransactionModelType,
  type components,
} from "@/framework/data/api";
import {
  type FundAssignmentDraft,
  createFundAssignmentDraft,
  getExplicitFundAssignments,
  getFullyAssignedFundAssignments,
  updateUnassignedFundAmount,
} from "@/funds/assignmentPlanner/helpers";
import {
  type LocationDraft,
  type LocationFundSuggestion,
  toLocationDraft,
  toLocationInput,
} from "@/locations/types";
import type {
  RecurringChargeLink,
  RecurringChargeOccurrence,
} from "@/recurring-charges/types";
import {
  compareCurrencyAmounts,
  getCurrencyDifference,
  getCurrencyTotal,
} from "@shared/ui/currencyHelpers";
import dayjs, { type Dayjs } from "dayjs";
import {
  findPaidOccurrence,
  getPartyId,
  getPayableOccurrences,
  isSameLink,
  toLink,
} from "@/recurring-charges/helpers";
import {
  getUnassignedFund,
  hasIncompleteFundAssignments,
  isUnassignedFund,
} from "@/funds/helpers";
import { BuiltInParty } from "@/transactions/builtInParties";
import type { Fund } from "@/funds/types";
import { getTransactionAccountDraftFromTransactionAccount } from "@/transactions/workspace/accountBalanceEventDraft";
import { isTrackedAccount } from "@/accounts/helpers";
import { validateDetails } from "@/transactions/workspace/helpers";

/**
 * An account, location, or built-in party that money moves from or to.
 */
interface TransactionParty {
  readonly account: AccountBalanceEventDraft | null;
  readonly location: LocationDraft | null;
  readonly builtInParty: BuiltInParty | null;
}

/**
 * A potentially unfinished income line or deduction.
 */
interface IncomeItemDraft {
  readonly description: string | null;
  readonly amount: number | null;
}

/**
 * The breakdown of a paycheck.
 */
interface PayDetailsDraft {
  readonly incomeLines: IncomeItemDraft[];
  readonly incomeDeductions: IncomeItemDraft[];
}

/**
 * A potentially unfinished destination. Keeps the funds for each direction apart, so changing what the transaction is
 * never mixes or loses them.
 */
interface AccountTransactionDestinationDraft extends TransactionParty {
  readonly amount: number | null;

  /**
   * The user's choice, or empty to go by the funds usually used at the location.
   */
  readonly spendingFundAssignments: FundAssignmentDraft[];
  readonly incomeFundAssignments: FundAssignmentDraft[];
}

/**
 * A potentially unfinished account transaction, holding only what the user entered.
 */
interface AccountTransactionDraft {
  readonly source: TransactionParty;
  readonly destinations: AccountTransactionDestinationDraft[];

  /**
   * The user's answer, or null to go by whether the source is one of the period's expected income sources.
   */
  readonly incomingMoney: IncomingMoney | null;

  /**
   * The user's choice, null for unplanned income, or undefined to match the source by name.
   */
  readonly expectedIncomeSourceId: string | null | undefined;

  /**
   * The user's choice of recurring charge to pay, null for none, or undefined to find one that is due.
   */
  readonly recurringCharge: RecurringChargeLink | null | undefined;

  /**
   * The breakdown of a paycheck, or null when the income is just an amount.
   */
  readonly payDetails: PayDetailsDraft | null;
}

/**
 * A destination with the values that follow from the rest of the transaction filled in.
 */
interface ResolvedAccountTransactionDestination extends AccountTransactionDestinationDraft {
  /**
   * The funds that recent spending at the transaction's location used, latest first.
   */
  readonly recentFundIds: readonly string[];
}

/**
 * An account transaction with everything that follows from what the user entered worked out.
 */
interface ResolvedAccountTransaction {
  /**
   * The type, or null while it can't be known yet or the combination isn't supported.
   */
  readonly type: TransactionType | null;

  /**
   * Why the transaction can't be recorded as a single transaction, if it can't be.
   */
  readonly problem: string | null;

  /**
   * Whether the user has to say what incoming money is, which a built-in party already does.
   */
  readonly asksIncomingMoney: boolean;

  /**
   * Whether to offer the details of income. They are kept but hidden while they can't matter.
   */
  readonly showsIncomeDetails: boolean;
  readonly incomingMoney: IncomingMoney | null;
  readonly expectedIncomeSourceId: string | null;

  /**
   * The date of a recurring charge that this spending pays, if any.
   */
  readonly recurringCharge: RecurringChargeLink | null;

  /**
   * The dates of recurring charges that this spending could pay.
   */
  readonly payableCharges: readonly RecurringChargeOccurrence[];

  /**
   * Which destination's location the recurring charges belong to, or null when there are none to choose from.
   */
  readonly recurringChargeIndex: number | null;

  /**
   * Whether the only destination takes the net amount of the pay details instead of an entered amount.
   */
  readonly isAmountFromPayDetails: boolean;
  readonly destinations: ResolvedAccountTransactionDestination[];
  readonly total: number;
}

/**
 * Creates an empty destination.
 */
const createEmptyDestination = function (): AccountTransactionDestinationDraft {
  return {
    account: null,
    location: null,
    builtInParty: null,
    amount: null,
    spendingFundAssignments: [],
    incomeFundAssignments: [],
  };
};

/**
 * Creates an empty account transaction.
 */
const createEmptyAccountTransaction = function (): AccountTransactionDraft {
  return {
    source: { account: null, location: null, builtInParty: null },
    destinations: [createEmptyDestination()],
    incomingMoney: null,
    expectedIncomeSourceId: undefined,
    recurringCharge: undefined,
    payDetails: null,
  };
};

/**
 * Creates an empty income line or deduction.
 */
const createEmptyIncomeItem = function (): IncomeItemDraft {
  return { description: null, amount: null };
};

/**
 * Gets a saved account transaction as a draft.
 */
const createAccountTransactionDraft = function (
  accountTransaction: AccountTransaction,
): AccountTransactionDraft {
  const { transactionType } = accountTransaction;
  const isIncome = transactionType === TransactionType.Income;
  const toItemDraft = ({
    description,
    amount,
  }: IncomeItem): IncomeItemDraft => ({ description, amount });
  const toParty = ({
    account,
    location,
    builtInParty,
  }: AccountTransaction["source"]): TransactionParty => ({
    account: getTransactionAccountDraftFromTransactionAccount(account),
    location: toLocationDraft(location ?? null),
    builtInParty: builtInParty ?? null,
  });
  return {
    source: toParty(accountTransaction.source),
    destinations: accountTransaction.destinations.map((destination) => {
      const fundAssignments = destination.fundAssignments.map(
        ({ fund, amount }) => ({
          fundId: fund.id,
          fundName: fund.name,
          amount,
        }),
      );
      return {
        ...toParty(destination),
        amount: destination.amount,
        spendingFundAssignments: isIncome ? [] : fundAssignments,
        incomeFundAssignments: isIncome ? fundAssignments : [],
      };
    }),
    incomingMoney: isIncome
      ? IncomingMoney.Income
      : transactionType === TransactionType.Refund
        ? IncomingMoney.Refund
        : null,
    expectedIncomeSourceId: isIncome
      ? accountTransaction.expectedIncomeSourceId
      : undefined,
    recurringCharge: accountTransaction.recurringCharge ?? null,
    payDetails:
      accountTransaction.incomeLines.length > 0
        ? {
            incomeLines: accountTransaction.incomeLines.map(toItemDraft),
            incomeDeductions:
              accountTransaction.incomeDeductions.map(toItemDraft),
          }
        : null,
  };
};

/**
 * Gets the saved fund assignments that count toward Fund Goals, which only planned income's do.
 */
const getPlannedFundAssignments = function (
  accountTransaction: AccountTransaction,
): FundAssignmentDraft[] {
  return accountTransaction.expectedIncomeSourceId === null
    ? []
    : createAccountTransactionDraft(accountTransaction).destinations.flatMap(
        ({ incomeFundAssignments }) => incomeFundAssignments,
      );
};

/**
 * Determines whether an account, location, or built-in party has been chosen.
 */
const isChosen = function ({
  account,
  location,
  builtInParty,
}: TransactionParty): boolean {
  return (
    account !== null ||
    builtInParty !== null ||
    (location?.name.trim() ?? "") !== ""
  );
};

/**
 * Determines whether a party is a tracked account.
 */
const isTracked = function ({ account }: TransactionParty): boolean {
  return isTrackedAccount(account) === true;
};

/**
 * Gets what is left of the income lines after deductions.
 */
const getNetIncomeAmount = function ({
  incomeLines,
  incomeDeductions,
}: PayDetailsDraft): number {
  return getCurrencyDifference(
    getCurrencyTotal(incomeLines.map(({ amount }) => amount)),
    getCurrencyTotal(incomeDeductions.map(({ amount }) => amount)),
  );
};

/**
 * Finds the expected income source that a location is named after.
 */
const findMatchingIncomeSource = function (
  location: LocationDraft | null,
  expectedIncomeSources: readonly ExpectedIncomeSource[],
): ExpectedIncomeSource | null {
  return (
    expectedIncomeSources.find(
      ({ name }) =>
        location?.name.toLowerCase().startsWith(name.toLowerCase()) === true,
    ) ?? null
  );
};

/**
 * Determines whether a party is an account that interest is charged on instead of earned.
 */
const isChargedInterest = function ({ account }: TransactionParty): boolean {
  return (
    account?.accountType === AccountType.Debt ||
    account?.accountType === AccountType.CreditCard
  );
};

/**
 * Finds why the chosen accounts and locations can't be one transaction, or null when they can.
 */
const findProblem = function (
  source: TransactionParty,
  destinations: readonly TransactionParty[],
  incomingMoney: IncomingMoney | null,
): string | null {
  const accountIds = [source, ...destinations].flatMap(({ account }) =>
    account === null ? [] : [account.accountId],
  );
  if (new Set(accountIds).size !== accountIds.length) {
    return "The same account is used more than once.";
  }
  if (
    destinations.filter(({ builtInParty }) => builtInParty !== null).length > 1
  ) {
    return "Fees are used more than once.";
  }
  if (
    source.builtInParty === BuiltInParty.InterestOrDividends &&
    destinations.some(isChargedInterest)
  ) {
    return "Interest or dividends can't go into a loan or credit card. Record interest charged on a loan as a balance adjustment.";
  }
  const hasTracked = destinations.some(isTracked);
  const hasLocation = destinations.some(({ account }) => account === null);
  if (isTracked(source)) {
    return hasTracked && !destinations.every(isTracked)
      ? "Part of this moves money between your budgeted accounts and part of it spends money. Record them separately."
      : null;
  }
  if (source.account === null && hasLocation) {
    if (
      [source, ...destinations].some(
        ({ builtInParty }) => builtInParty !== null,
      )
    ) {
      return "Choose one of your accounts for From or To.";
    }
    return "Money can't move from one location to another. Choose one of your accounts for From or To.";
  }
  if (hasTracked && hasLocation) {
    return "Part of this goes into a budgeted account and part of it goes somewhere else. Record them separately.";
  }
  return hasTracked &&
    incomingMoney === IncomingMoney.Refund &&
    !destinations.every(isTracked)
    ? "A refund can only go to your budgeted accounts. Record the rest separately."
    : null;
};

/**
 * Works out what kind of transaction a supported account transaction is, or null until the user says what incoming money is.
 */
const getAccountTransactionType = function (
  source: TransactionParty,
  destinations: readonly TransactionParty[],
  incomingMoney: IncomingMoney | null,
): TransactionType | null {
  const hasTracked = destinations.some(isTracked);
  if (isTracked(source)) {
    return hasTracked ? TransactionType.Transfer : TransactionType.Spending;
  }
  if (!hasTracked) {
    return TransactionType.Transfer;
  }
  return incomingMoney === null
    ? null
    : incomingMoney === IncomingMoney.Income
      ? TransactionType.Income
      : TransactionType.Refund;
};

/**
 * Forgets a destination's spending funds that the user didn't choose, so a newly chosen location can suggest one: a
 * single one left blank, or those filled in from last time at the old location. Keeps any fund the user chose, and any
 * split they started.
 */
const clearUnchosenSpendingFunds = function (
  destination: AccountTransactionDestinationDraft,
  oldLocation: LocationDraft | null,
  newLocation: LocationDraft | null,
): AccountTransactionDestinationDraft {
  const fundAssignments = getExplicitFundAssignments(
    destination.spendingFundAssignments,
  );
  const isBlank =
    fundAssignments.length === 1 && fundAssignments[0]?.fundId === "";
  const isSameLocation =
    oldLocation?.id === newLocation?.id &&
    oldLocation?.name === newLocation?.name;
  return isBlank ||
    (!isSameLocation &&
      fundAssignments.every(({ isFromLastTime }) => isFromLastTime === true))
    ? { ...destination, spendingFundAssignments: [] }
    : destination;
};

/**
 * Changes the source of a draft, along with the answers that depended on the old one.
 */
const changeSource = function (
  draft: AccountTransactionDraft,
  changes: Partial<TransactionParty>,
  expectedIncomeSources: readonly ExpectedIncomeSource[],
): AccountTransactionDraft {
  const location = changes.location ?? null;
  return {
    ...draft,
    source: { ...draft.source, ...changes },
    destinations:
      location === null
        ? draft.destinations
        : draft.destinations.map((destination) =>
            clearUnchosenSpendingFunds(
              destination,
              draft.source.location,
              location,
            ),
          ),
    // A location named like an expected income source replaces the source that was chosen before
    expectedIncomeSourceId:
      findMatchingIncomeSource(location, expectedIncomeSources) === null
        ? draft.expectedIncomeSourceId
        : undefined,
  };
};

/**
 * Changes one destination of a draft, along with the answers that depended on its old location.
 */
const changeDestination = function (
  draft: AccountTransactionDraft,
  index: number,
  changes: Partial<AccountTransactionDestinationDraft>,
): AccountTransactionDraft {
  return {
    ...draft,
    destinations: draft.destinations.map((destination, currentIndex) =>
      currentIndex === index
        ? {
            ...("location" in changes
              ? clearUnchosenSpendingFunds(
                  destination,
                  destination.location,
                  changes.location ?? null,
                )
              : destination),
            ...changes,
          }
        : destination,
    ),
  };
};

/**
 * Finds which funds are usually used at the location that a destination spends at or gets a refund from.
 */
const findFundSuggestion = function (
  source: TransactionParty,
  destination: TransactionParty,
  fundSuggestions: readonly LocationFundSuggestion[],
): LocationFundSuggestion | null {
  const { location } = destination.account === null ? destination : source;
  return (
    fundSuggestions.find(
      ({ locationId }) => locationId === (location?.id ?? null),
    ) ?? null
  );
};

/**
 * Finds the suggested fund, or null when there is none or it doesn't exist yet in the accounting period.
 */
const findSuggestedFund = function (
  suggestion: LocationFundSuggestion | null,
  funds: readonly Fund[],
  accountingPeriod: AccountingPeriod | null,
): Fund | null {
  const startDate = suggestion?.suggestedFundStartDate ?? null;
  if (
    startDate !== null &&
    accountingPeriod !== null &&
    dayjs(startDate).isAfter(
      dayjs(new Date(accountingPeriod.year, accountingPeriod.month - 1)),
    )
  ) {
    return null;
  }
  return (
    funds.find(
      ({ id, name }) =>
        id === suggestion?.suggestedFundId && !isUnassignedFund(name),
    ) ?? null
  );
};

/**
 * Fills in the suggested fund wherever the user hasn't chosen one, unless they already chose it for another part of the
 * amount.
 */
const resolveSpendingFundAssignments = function (
  fundAssignments: readonly FundAssignmentDraft[],
  suggestedFund: Fund | null,
  amount: number | null,
): FundAssignmentDraft[] {
  const explicitFundAssignments = getExplicitFundAssignments(fundAssignments);
  const isAlreadyChosen = explicitFundAssignments.some(
    ({ fundId, isSuggested }) =>
      isSuggested !== true && fundId === suggestedFund?.id,
  );
  const fund = isAlreadyChosen ? null : suggestedFund;
  return (
    explicitFundAssignments.length > 0
      ? explicitFundAssignments
      : [{ ...createFundAssignmentDraft(amount ?? 0), isSuggested: true }]
  ).map((fundAssignment) =>
    fundAssignment.isSuggested === true
      ? {
          ...fundAssignment,
          fundId: fund?.id ?? "",
          fundName: fund?.name ?? "",
        }
      : fundAssignment,
  );
};

/**
 * A recurring charge that a saved transaction pays, and the accounts and locations that the transaction goes to.
 */
interface SavedRecurringPayment {
  readonly occurrence: RecurringChargeOccurrence;
  readonly partyIds: readonly string[];
}

/**
 * Works out which date of a recurring charge spending pays, and which others the user could choose.
 */
const resolveRecurringCharge = function (
  { recurringCharge: choice }: AccountTransactionDraft,
  destinations: readonly AccountTransactionDestinationDraft[],
  outstandingCharges: readonly RecurringChargeOccurrence[],
  savedPayment: SavedRecurringPayment | null,
  paidDate: Dayjs,
): Pick<
  ResolvedAccountTransaction,
  "recurringCharge" | "payableCharges" | "recurringChargeIndex"
> {
  const paidAmounts = new Map(
    destinations.map(({ account, location, amount }) => [
      account?.accountId ?? location?.id ?? "",
      amount,
    ]),
  );
  const partyIds = destinations.map(
    ({ account, location }) => account?.accountId ?? location?.id ?? "",
  );
  // Matches when the server lets a saved transaction keep its date, which isn't outstanding
  const canKeepSaved =
    savedPayment !== null &&
    (savedPayment.occurrence.recurringCharge.destinations.every((destination) =>
      partyIds.includes(getPartyId(destination)),
    ) ||
      new Set(partyIds).symmetricDifference(new Set(savedPayment.partyIds))
        .size === 0);
  const payableCharges = [
    ...(canKeepSaved ? [savedPayment.occurrence] : []),
    ...getPayableOccurrences(
      outstandingCharges,
      partyIds,
      paidDate,
      choice ?? null,
    ),
  ].sort((left, right) => left.date.localeCompare(right.date));
  const getIndex = (link: RecurringChargeLink): number => {
    const occurrence = payableCharges.find((candidate) =>
      isSameLink(toLink(candidate), link),
    );
    if (occurrence === undefined) {
      return -1;
    }
    const chargePartyIds =
      occurrence.recurringCharge.destinations.map(getPartyId);
    return Math.max(
      partyIds.findIndex((id) => chargePartyIds.includes(id)),
      0,
    );
  };
  const isChoiceKept =
    choice === null || (choice !== undefined && getIndex(choice) >= 0);
  const found = isChoiceKept
    ? null
    : findPaidOccurrence(payableCharges, paidAmounts, paidDate);
  const recurringCharge = isChoiceKept
    ? choice
    : found === null
      ? null
      : toLink(found);
  const index =
    recurringCharge !== null
      ? getIndex(recurringCharge)
      : payableCharges[0] === undefined
        ? -1
        : getIndex(toLink(payableCharges[0]));
  return {
    recurringCharge,
    payableCharges,
    recurringChargeIndex: index < 0 ? null : index,
  };
};

/**
 * Works out an account transaction's type and derived values from what the user entered.
 */
const resolveAccountTransaction = function (
  draft: AccountTransactionDraft,
  {
    expectedIncomeSources,
    savedExpectedIncomeSourceId = null,
    funds,
    fundSuggestions = [],
    accountingPeriod = null,
    outstandingCharges = [],
    savedPayment = null,
    paidDate = null,
  }: {
    readonly expectedIncomeSources: readonly ExpectedIncomeSource[];

    /**
     * The source a saved account transaction is already linked to, which it keeps even if the source was deleted since.
     */
    readonly savedExpectedIncomeSourceId?: string | null;
    readonly funds: readonly Fund[];

    /**
     * The funds usually used at each location, which only new transactions go by.
     */
    readonly fundSuggestions?: readonly LocationFundSuggestion[];

    /**
     * The period being entered, which suggested funds must already exist in.
     */
    readonly accountingPeriod?: AccountingPeriod | null;

    /**
     * The dates of recurring charges that aren't entered yet.
     */
    readonly outstandingCharges?: readonly RecurringChargeOccurrence[];

    /**
     * What the transaction being changed already pays, if that is a recurring charge.
     */
    readonly savedPayment?: SavedRecurringPayment | null;

    /**
     * The transaction's date, which recurring charges due around then are found for.
     */
    readonly paidDate?: Dayjs | null;
  },
): ResolvedAccountTransaction {
  const { source, payDetails } = draft;
  const chosen = draft.destinations.filter(isChosen);
  const isIncoming =
    isChosen(source) && !isTracked(source) && chosen.some(isTracked);
  const isFromBuiltInParty = source.builtInParty !== null;
  // Money from a location almost always goes to a tracked account, so ask in order instead of after the destination
  const asksIncomingMoney =
    !isFromBuiltInParty &&
    (isIncoming ||
      (source.account === null && isChosen(source) && chosen.length === 0));

  const matchingSource = findMatchingIncomeSource(
    source.location,
    expectedIncomeSources,
  );
  const incomingMoney = isFromBuiltInParty
    ? IncomingMoney.Income
    : (draft.incomingMoney ??
      (matchingSource === null ? null : IncomingMoney.Income));
  const hasBothSides = isChosen(source) && chosen.length > 0;
  const problem = hasBothSides
    ? findProblem(source, chosen, incomingMoney)
    : null;
  const type =
    hasBothSides && problem === null
      ? getAccountTransactionType(source, chosen, incomingMoney)
      : null;

  // A source chosen for another period can't be kept once the period changes
  const expectedIncomeSourceId =
    draft.expectedIncomeSourceId === undefined
      ? (matchingSource?.id ?? null)
      : draft.expectedIncomeSourceId === savedExpectedIncomeSourceId ||
          expectedIncomeSources.some(
            ({ id }) => id === draft.expectedIncomeSourceId,
          )
        ? draft.expectedIncomeSourceId
        : null;

  const isAmountFromPayDetails =
    type === TransactionType.Income &&
    payDetails !== null &&
    draft.destinations.length === 1;
  const netAmount = payDetails === null ? 0 : getNetIncomeAmount(payDetails);
  const unassignedFund = getUnassignedFund(funds);
  const destinations = draft.destinations.map((destination) => {
    const amount = isAmountFromPayDetails
      ? compareCurrencyAmounts(netAmount, 0) > 0
        ? netAmount
        : null
      : destination.amount;
    const suggestion = findFundSuggestion(source, destination, fundSuggestions);
    return {
      ...destination,
      amount,
      recentFundIds: suggestion?.recentFundIds ?? [],
      spendingFundAssignments: resolveSpendingFundAssignments(
        destination.spendingFundAssignments,
        findSuggestedFund(suggestion, funds, accountingPeriod),
        amount,
      ),
      incomeFundAssignments: isTracked(destination)
        ? updateUnassignedFundAmount(
            unassignedFund,
            amount,
            destination.incomeFundAssignments,
          )
        : [],
    };
  });

  return {
    type,
    problem,
    asksIncomingMoney,
    showsIncomeDetails:
      (asksIncomingMoney || (isFromBuiltInParty && isIncoming)) &&
      incomingMoney === IncomingMoney.Income,
    incomingMoney,
    expectedIncomeSourceId,
    isAmountFromPayDetails,
    destinations,
    ...(type === TransactionType.Spending && paidDate !== null
      ? resolveRecurringCharge(
          draft,
          destinations,
          outstandingCharges,
          savedPayment,
          paidDate,
        )
      : {
          recurringCharge: null,
          payableCharges: [],
          recurringChargeIndex: null,
        }),
    total: getCurrencyTotal(destinations.map(({ amount }) => amount)),
  };
};

/**
 * Gets the fund assignments to save for a destination, or null while they are unfinished. Spending and refunds are
 * assigned in full, income leaves the rest unassigned, and transfers don't affect funds.
 */
const getSavedFundAssignments = function (
  type: TransactionType | null,
  destination: AccountTransactionDestinationDraft,
): FundAssignmentDraft[] | null {
  const { amount } = destination;
  if (type === TransactionType.Spending || type === TransactionType.Refund) {
    const fundAssignments = getFullyAssignedFundAssignments(
      amount,
      destination.spendingFundAssignments,
    );
    return !hasIncompleteFundAssignments(fundAssignments) &&
      compareCurrencyAmounts(
        getCurrencyTotal(
          fundAssignments.map((assignment) => assignment.amount),
        ),
        amount ?? 0,
      ) === 0
      ? fundAssignments
      : null;
  }
  if (type === TransactionType.Income) {
    const fundAssignments = getExplicitFundAssignments(
      destination.incomeFundAssignments,
    );
    return !hasIncompleteFundAssignments(fundAssignments) &&
      compareCurrencyAmounts(
        getCurrencyTotal(
          fundAssignments.map((assignment) => assignment.amount),
        ),
        amount ?? 0,
      ) <= 0
      ? fundAssignments
      : null;
  }
  return [];
};

/**
 * Determines whether everything about a destination has been entered.
 */
const isDestinationComplete = function (
  type: TransactionType | null,
  destination: AccountTransactionDestinationDraft,
): boolean {
  return (
    isChosen(destination) &&
    destination.amount !== null &&
    compareCurrencyAmounts(destination.amount, 0) > 0 &&
    getSavedFundAssignments(type, destination) !== null
  );
};

/**
 * Determines whether every income line and deduction has a description and an amount.
 */
const arePayDetailsComplete = function ({
  incomeLines,
  incomeDeductions,
}: PayDetailsDraft): boolean {
  return (
    incomeLines.length > 0 &&
    [...incomeLines, ...incomeDeductions].every(
      ({ description, amount }) =>
        (description?.trim() ?? "") !== "" &&
        amount !== null &&
        compareCurrencyAmounts(amount, 0) > 0,
    )
  );
};

/**
 * Builds the request fields shared by creating and updating an account transaction, or null while it is unfinished.
 */
const buildRequestFields = function (
  { source, payDetails }: AccountTransactionDraft,
  {
    type,
    destinations,
    incomingMoney,
    expectedIncomeSourceId,
    recurringCharge,
    total,
  }: ResolvedAccountTransaction,
  date: Dayjs | null,
  note: string,
): Omit<
  components["schemas"]["UpdateTransactionModelUpdateAccountTransactionModel"],
  "type"
> | null {
  const isIncome = type === TransactionType.Income;
  const incomePayDetails = isIncome ? payDetails : null;
  if (
    date === null ||
    type === null ||
    !destinations.every((destination) =>
      isDestinationComplete(type, destination),
    ) ||
    (incomePayDetails !== null &&
      (!arePayDetailsComplete(incomePayDetails) ||
        compareCurrencyAmounts(getNetIncomeAmount(incomePayDetails), total) !==
          0))
  ) {
    return null;
  }
  const toPartyRequest = ({
    account,
    location,
    builtInParty,
  }: TransactionParty): components["schemas"]["CreateAccountTransactionSourceModel"] => ({
    accountId: account?.accountId ?? null,
    location: account === null ? toLocationInput(location) : null,
    builtInParty,
  });
  const toItemRequest = ({
    description,
    amount,
  }: IncomeItemDraft): IncomeItem => ({
    description: description?.trim() ?? "",
    amount: amount ?? 0,
  });
  return {
    date: date.format("YYYY-MM-DD"),
    note,
    amount: total,
    details: {
      source: toPartyRequest(source),
      destinations: destinations.map((destination) => ({
        ...toPartyRequest(destination),
        amount: destination.amount ?? 0,
        fundAssignments: (getSavedFundAssignments(type, destination) ?? []).map(
          ({ fundId, amount }) => ({ fundId, amount }),
        ),
      })),
      incomingMoney:
        isIncome || type === TransactionType.Refund ? incomingMoney : null,
      incomeLines: incomePayDetails?.incomeLines.map(toItemRequest) ?? [],
      incomeDeductions:
        incomePayDetails?.incomeDeductions.map(toItemRequest) ?? [],
      expectedIncomeSourceId: isIncome ? expectedIncomeSourceId : null,
      recurringCharge,
    },
  };
};

/**
 * Builds the request to create an account transaction, or null while it is unfinished.
 */
const buildCreateRequest = function (
  draft: AccountTransactionDraft,
  resolved: ResolvedAccountTransaction,
  accountingPeriod: AccountingPeriod | null,
  date: Dayjs | null,
  note: string,
): CreateTransactionRequest | null {
  const fields = buildRequestFields(draft, resolved, date, note);
  return accountingPeriod === null ||
    fields === null ||
    !validateDetails(accountingPeriod, date, null)
    ? null
    : {
        type: CreateTransactionModelCreateAccountTransactionModelType.Account,
        accountingPeriodId: accountingPeriod.id,
        ...fields,
      };
};

/**
 * Builds the request to update an account transaction, or null while it is unfinished.
 */
const buildUpdateRequest = function (
  draft: AccountTransactionDraft,
  resolved: ResolvedAccountTransaction,
  date: Dayjs | null,
  note: string,
): UpdateTransactionRequest | null {
  const fields = buildRequestFields(draft, resolved, date, note);
  return fields === null
    ? null
    : {
        type: UpdateTransactionModelUpdateAccountTransactionModelType.Account,
        ...fields,
      };
};

export {
  IncomingMoney,
  type IncomeItemDraft,
  type AccountTransactionDestinationDraft,
  type AccountTransactionDraft,
  type TransactionParty,
  type ResolvedAccountTransaction,
  arePayDetailsComplete,
  buildCreateRequest,
  buildUpdateRequest,
  createEmptyDestination,
  createEmptyIncomeItem,
  changeDestination,
  changeSource,
  createEmptyAccountTransaction,
  createAccountTransactionDraft,
  getNetIncomeAmount,
  getPlannedFundAssignments,
  isChosen,
  isDestinationComplete,
  resolveAccountTransaction,
};
