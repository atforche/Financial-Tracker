import type { Fund, FundWithBalance } from "@/funds/types";
import {
  compareCurrencyAmounts,
  formatCurrency,
  getCurrencyDifference,
  getCurrencyTotal,
  getMaximumCurrencyAmount,
  getMinimumCurrencyAmount,
} from "@/framework/currencyHelpers";
import type { FundGoalWithProgress } from "@/fund-goals/types";
import { isNullOrUndefined } from "@/framework/nullHelpers";
import { isUnassignedFund } from "@/funds/helpers";

/**
 * Represents a draft of a fund assignment.
 */
interface FundAssignmentDraft {
  readonly fundId: string;
  readonly fundName: string;
  readonly amount: number;

  /**
   * Whether the fund follows the location instead of having been chosen by the user.
   */
  readonly isSuggested?: boolean;

  /**
   * Whether the fund was filled in from the last transaction at the location, so it only applies to that location.
   */
  readonly isFromLastTime?: boolean;
}

/**
 * Creates an incomplete assignment draft.
 */
const createFundAssignmentDraft = function (amount = 0): FundAssignmentDraft {
  return {
    fundId: "",
    fundName: "",
    amount,
  };
};

/**
 * Returns the explicit assignments, excluding the automatic unassigned remainder.
 */
const getExplicitFundAssignments = function (
  fundAssignments: readonly FundAssignmentDraft[],
): FundAssignmentDraft[] {
  return fundAssignments.filter(
    (fundAssignment) => !isUnassignedFund(fundAssignment.fundName),
  );
};

/**
 * Returns the explicit assignments of a transaction whose funds must cover its whole amount. A single fund always takes
 * the whole amount, whatever amount its draft was left with.
 */
const getFullyAssignedFundAssignments = function (
  totalAmountToAssign: number | null,
  fundAssignments: readonly FundAssignmentDraft[],
): FundAssignmentDraft[] {
  const explicitFundAssignments = getExplicitFundAssignments(fundAssignments);
  return explicitFundAssignments.length === 1 && totalAmountToAssign !== null
    ? explicitFundAssignments.map((assignment) => ({
        ...assignment,
        amount: totalAmountToAssign,
      }))
    : explicitFundAssignments;
};

/**
 * Sums the amounts explicitly assigned to named funds.
 */
const getAssignedFundAmount = function (
  fundAssignments: readonly FundAssignmentDraft[],
): number {
  return getCurrencyTotal(
    getExplicitFundAssignments(fundAssignments).map(
      (fundAssignment) => fundAssignment.amount,
    ),
  );
};

/**
 * Calculates the amount that remains unassigned after explicit allocations.
 */
const getRemainingFundAmount = function (
  totalAmountToAssign: number | null,
  fundAssignments: readonly FundAssignmentDraft[],
): number | null {
  if (totalAmountToAssign === null) {
    return null;
  }

  return getCurrencyTotal([
    totalAmountToAssign,
    -getAssignedFundAmount(fundAssignments),
  ]);
};

/**
 * Calculates the amount assigned to the unassigned fund, which is never negative.
 */
const getUnassignedFundAmount = function (
  totalAmountToAssign: number | null,
  fundAssignments: readonly FundAssignmentDraft[],
): number | null {
  const remainingAmount = getRemainingFundAmount(
    totalAmountToAssign,
    fundAssignments,
  );
  return remainingAmount === null
    ? null
    : getMaximumCurrencyAmount(remainingAmount, 0);
};

/**
 * Rebuilds the assignments so the unassigned fund always reflects the remaining amount.
 */
const updateUnassignedFundAmount = function (
  unassignedFund: Fund | null,
  totalAmountToAssign: number | null,
  fundAssignments: readonly FundAssignmentDraft[],
): FundAssignmentDraft[] {
  const explicitFundAssignments = getExplicitFundAssignments(fundAssignments);
  const unassignedAmount = getUnassignedFundAmount(
    totalAmountToAssign,
    explicitFundAssignments,
  );
  if (unassignedAmount === null || unassignedFund === null) {
    return explicitFundAssignments;
  }

  return [
    {
      fundId: unassignedFund.id,
      fundName: unassignedFund.name,
      amount: unassignedAmount,
    },
    ...explicitFundAssignments,
  ];
};

/**
 * Gets the collection of funds that still can be assigned to.
 */
const getAvailableFundCount = function (
  funds: readonly Fund[],
  fundAssignments: readonly FundAssignmentDraft[],
): number {
  const assignedFundIds = new Set(
    getExplicitFundAssignments(fundAssignments).map(
      (assignment) => assignment.fundId,
    ),
  );
  return funds.filter(
    (fund) => !isUnassignedFund(fund.name) && !assignedFundIds.has(fund.id),
  ).length;
};

/**
 * Replaces one explicit assignment and restores the automatic unassigned remainder.
 */
const updateFundAssignment = function (
  unassignedFund: Fund | null,
  totalAmountToAssign: number | null,
  fundAssignments: readonly FundAssignmentDraft[],
  index: number,
  update: (assignment: FundAssignmentDraft) => FundAssignmentDraft,
): FundAssignmentDraft[] {
  const nextAssignments = getExplicitFundAssignments(fundAssignments).map(
    (assignment, assignmentIndex) =>
      assignmentIndex === index ? update(assignment) : assignment,
  );
  return updateUnassignedFundAmount(
    unassignedFund,
    totalAmountToAssign,
    nextAssignments,
  );
};

/**
 * Removes one explicit assignment and restores the automatic unassigned remainder.
 */
const deleteFundAssignment = function (
  unassignedFund: Fund | null,
  totalAmountToAssign: number | null,
  fundAssignments: readonly FundAssignmentDraft[],
  index: number,
): FundAssignmentDraft[] {
  const nextAssignments = getExplicitFundAssignments(fundAssignments).filter(
    (_, assignmentIndex) => assignmentIndex !== index,
  );
  return updateUnassignedFundAmount(
    unassignedFund,
    totalAmountToAssign,
    nextAssignments,
  );
};

/**
 * Gets what each fund with a planned contribution still needs, by fund ID. Planned income that hasn't posted counts as
 * received, except for the saved assignments that the current transaction is replacing.
 */
const getRemainingContributions = function (
  fundGoals: readonly FundGoalWithProgress[],
  replacedFundAssignments: readonly FundAssignmentDraft[],
  otherFundAssignments: readonly FundAssignmentDraft[],
): ReadonlyMap<string, number> {
  const getAmount = (
    fundAssignments: readonly FundAssignmentDraft[],
    fundId: string,
  ): number =>
    getCurrencyTotal(
      fundAssignments
        .filter((assignment) => assignment.fundId === fundId)
        .map((assignment) => assignment.amount),
    );
  return new Map(
    fundGoals.flatMap(({ fund, progress, pendingContribution }) => {
      const { contribution } = progress;
      if (isNullOrUndefined(contribution)) {
        return [];
      }
      const remainingAmount = getCurrencyTotal([
        contribution.expectedAmount,
        -contribution.assignedAmount,
        -pendingContribution,
        getAmount(replacedFundAssignments, fund.id),
        -getAmount(otherFundAssignments, fund.id),
      ]);
      return [[fund.id, getMaximumCurrencyAmount(remainingAmount, 0)]];
    }),
  );
};

/**
 * Gets the remaining ending-balance amount for a Fund Goal.
 */
const getSpendingGoalRemainingAmount = function (
  fundId: string,
  fundGoals: FundGoalWithProgress[],
  fundBalance: number,
): number {
  const fundGoal = fundGoals.find((goal) => goal.fund.id === fundId);
  const minimumEndingBalance = fundGoal?.minimumEndingBalance;
  if (minimumEndingBalance === undefined) {
    return fundBalance;
  }
  return getCurrencyDifference(fundBalance, minimumEndingBalance);
};

/**
 * Gets the remaining ending-balance variance for a Fund Goal, or null when the fund has no goal.
 */
const getEndingBalanceVariance = function (
  fundId: string,
  fundGoals: FundGoalWithProgress[],
  fundBalance: number,
): number | null {
  return fundGoals.some((goal) => goal.fund.id === fundId)
    ? getSpendingGoalRemainingAmount(fundId, fundGoals, fundBalance)
    : null;
};

/**
 * Gets the secondary label for the provided fund option.
 */
const getFundOptionSecondaryLabel = function (
  prefix: string,
  goalRemainingAmount: number | null,
): string {
  if (goalRemainingAmount === null) {
    return "No Fund Goal";
  }
  return `${prefix} ${formatCurrency(goalRemainingAmount)}`;
};

/**
 * Sorts funds by their remaining amount.
 */
const sortFundsByRemainingAmount = function (
  left: Fund,
  right: Fund,
  getFundRemainingAmount: (fundId: string) => number | null,
): number {
  const leftRemainingAmount = getFundRemainingAmount(left.id);
  const rightRemainingAmount = getFundRemainingAmount(right.id);

  if (leftRemainingAmount === null && rightRemainingAmount === null) {
    return left.name.localeCompare(right.name);
  }

  if (leftRemainingAmount === null) {
    return 1;
  }

  if (rightRemainingAmount === null) {
    return -1;
  }

  if (compareCurrencyAmounts(leftRemainingAmount, rightRemainingAmount) !== 0) {
    return getCurrencyDifference(rightRemainingAmount, leftRemainingAmount);
  }

  return left.name.localeCompare(right.name);
};

/**
 * Gets the remaining amount to be assigned for the transaction.
 */
const getTransactionRemainingAmount = function (
  totalAmountToAssign: number | null,
  fundAssignments: readonly FundAssignmentDraft[],
  index: number,
): number {
  const explicitFundAssignments = getExplicitFundAssignments(fundAssignments);
  if (totalAmountToAssign === null) {
    return explicitFundAssignments[index]?.amount ?? 0;
  }

  const amountAssignedElsewhere = getCurrencyTotal(
    explicitFundAssignments.flatMap((assignment, assignmentIndex) =>
      assignmentIndex === index ? [] : [assignment.amount],
    ),
  );

  return getMaximumCurrencyAmount(
    getCurrencyTotal([totalAmountToAssign, -amountAssignedElsewhere]),
    0,
  );
};

/**
 * Gets the suggested amount to assign to a fund.
 */
const getSuggestedAmount = function (
  totalAmountToAssign: number | null,
  fundAssignments: readonly FundAssignmentDraft[],
  index: number,
  maximumAmount: number | null = null,
): number {
  const transactionRemainingAmount = getTransactionRemainingAmount(
    totalAmountToAssign,
    fundAssignments,
    index,
  );

  if (maximumAmount === null) {
    return transactionRemainingAmount;
  }

  return getMinimumCurrencyAmount(
    transactionRemainingAmount,
    getMaximumCurrencyAmount(maximumAmount, 0),
  );
};

/**
 * Appends an empty explicit assignment, optionally initializing it with the
 * remaining transaction amount.
 */
const addFundAssignment = function (
  unassignedFund: Fund | null,
  totalAmountToAssign: number | null,
  fundAssignments: readonly FundAssignmentDraft[],
  assignRemainingAmount = true,
): FundAssignmentDraft[] {
  const explicitAssignments = getExplicitFundAssignments(fundAssignments);
  return updateUnassignedFundAmount(unassignedFund, totalAmountToAssign, [
    ...explicitAssignments,
    createFundAssignmentDraft(
      assignRemainingAmount
        ? getSuggestedAmount(
            totalAmountToAssign,
            explicitAssignments,
            explicitAssignments.length,
          )
        : 0,
    ),
  ]);
};

/**
 * Creates expected income assignments in order of largest remaining contribution.
 */
const autoAssignIncomeFundAssignments = function (
  totalAmountToAssign: number | null,
  funds: readonly FundWithBalance[],
  remainingContributions: ReadonlyMap<string, number>,
  unassignedFund: Fund | null,
): FundAssignmentDraft[] {
  if (
    totalAmountToAssign === null ||
    compareCurrencyAmounts(totalAmountToAssign, 0) <= 0
  ) {
    return updateUnassignedFundAmount(unassignedFund, totalAmountToAssign, []);
  }

  const eligibleFunds = funds.filter(
    (fund) =>
      !isUnassignedFund(fund.name) &&
      compareCurrencyAmounts(remainingContributions.get(fund.id) ?? 0, 0) > 0,
  );

  const sortedFunds = [...eligibleFunds].sort((left, right) =>
    sortFundsByRemainingAmount(
      left,
      right,
      (fundId) => remainingContributions.get(fundId) ?? null,
    ),
  );
  let remainingAmount = totalAmountToAssign;
  const assignments: FundAssignmentDraft[] = [];

  for (const fund of sortedFunds) {
    if (compareCurrencyAmounts(remainingAmount, 0) <= 0) {
      break;
    }

    const amount = getMinimumCurrencyAmount(
      remainingAmount,
      remainingContributions.get(fund.id) ?? 0,
    );

    assignments.push({
      fundId: fund.id,
      fundName: fund.name,
      amount,
    });
    remainingAmount = getCurrencyTotal([remainingAmount, -amount]);
  }

  return updateUnassignedFundAmount(
    unassignedFund,
    totalAmountToAssign,
    assignments,
  );
};

export type { FundAssignmentDraft };
export {
  addFundAssignment,
  autoAssignIncomeFundAssignments,
  createFundAssignmentDraft,
  deleteFundAssignment,
  getAvailableFundCount,
  getExplicitFundAssignments,
  getFullyAssignedFundAssignments,
  getFundOptionSecondaryLabel,
  getRemainingContributions,
  getEndingBalanceVariance,
  getUnassignedFundAmount,
  getSpendingGoalRemainingAmount,
  getSuggestedAmount,
  sortFundsByRemainingAmount,
  updateFundAssignment,
  updateUnassignedFundAmount,
};
