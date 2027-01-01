import type { Fund, FundBalanceEvent, FundWithBalance } from "@/funds/types";
import {
  type FundAssignmentDraft,
  addFundAssignment as appendFundAssignment,
  createFundAssignmentDraft,
  getEndingBalanceVariance,
  getFullyAssignedFundAssignments,
  getFundOptionSecondaryLabel,
  getSpendingGoalRemainingAmount,
  deleteFundAssignment as removeFundAssignment,
  sortFundsByRemainingAmount,
  updateFundAssignment,
} from "@/funds/assignmentPlanner/helpers";
import { type JSX, useContext } from "react";
import BalanceChangeChip from "@/framework/view/BalanceChangeChip";
import FundAssignmentPlanner from "@/funds/assignmentPlanner/FundAssignmentPlanner";
import type { FundGoalWithProgress } from "@/fund-goals/types";
import { Stack } from "@mui/material";
import StartingBalancesContext from "@/balance-events/StartingBalancesContext";
import { compareCurrencyAmounts } from "@shared/ui/currencyHelpers";
import getBalanceEventOrUnchanged from "@/balance-events/getBalanceEventOrUnchanged";
import getPostedBalanceChange from "@/balance-events/getPostedBalanceChange";
import { getUnassignedFund } from "@/funds/helpers";

/**
 * Props for the SpendingFundAssignmentPlanner component.
 */
interface SpendingFundAssignmentPlannerProps {
  readonly funds: FundWithBalance[];
  readonly fundGoals: FundGoalWithProgress[];
  readonly fundBalanceEvents?: FundBalanceEvent[];

  /**
   * The funds to offer first, in order.
   */
  readonly recentFundIds?: readonly string[] | undefined;
  readonly totalAmountToAssign: number | null;
  readonly fundAssignments: FundAssignmentDraft[];
  readonly setFundAssignments:
    ((fundAssignments: FundAssignmentDraft[]) => void) | null;
  readonly readOnly?: boolean;
}

const emptyFundBalanceEvents: FundBalanceEvent[] = [];
const noFundIds: readonly string[] = [];

/**
 * Displays the fund assignment planner for spending transactions. Shows each fund's goal change from its
 * balance event once it has posted. While choosing funds, shows what each could spend on the transaction's date until
 * then.
 */
const SpendingFundAssignmentPlanner = function ({
  funds,
  fundGoals,
  fundBalanceEvents = emptyFundBalanceEvents,
  recentFundIds = noFundIds,
  totalAmountToAssign,
  fundAssignments,
  setFundAssignments,
  readOnly = false,
}: SpendingFundAssignmentPlannerProps): JSX.Element {
  const startingBalances = useContext(StartingBalancesContext).funds;
  const unassignedFund = getUnassignedFund(funds);

  const plannerFundAssignments = getFullyAssignedFundAssignments(
    totalAmountToAssign,
    fundAssignments,
  );

  const sortFunds = function (left: Fund, right: Fund): number {
    const getRecentOrder = ({ id }: Fund): number =>
      recentFundIds.includes(id)
        ? recentFundIds.indexOf(id)
        : recentFundIds.length;
    const recentOrder = getRecentOrder(left) - getRecentOrder(right);
    if (recentOrder !== 0) {
      return recentOrder;
    }
    return sortFundsByRemainingAmount(left, right, (fundId: string) =>
      getEndingBalanceVariance(
        fundId,
        fundGoals,
        startingBalances?.[fundId] ?? 0,
      ),
    );
  };

  const addFundAssignment = function (): void {
    setFundAssignments?.(
      appendFundAssignment(
        unassignedFund,
        totalAmountToAssign,
        plannerFundAssignments,
        false,
      ),
    );
  };

  const deleteFundAssignment = function (index: number): void {
    setFundAssignments?.(
      removeFundAssignment(
        unassignedFund,
        totalAmountToAssign,
        plannerFundAssignments,
        index,
      ),
    );
  };

  const updateFund = function (index: number, newFund: Fund | null): void {
    setFundAssignments?.(
      updateFundAssignment(
        unassignedFund,
        totalAmountToAssign,
        plannerFundAssignments,
        index,
        (assignment) => {
          if (newFund === null) {
            return createFundAssignmentDraft(assignment.amount);
          }
          return {
            fundId: newFund.id,
            fundName: newFund.name,
            amount: assignment.amount,
          };
        },
      ),
    );
  };

  const updateAmount = function (
    index: number,
    newAmount: number | null,
  ): void {
    setFundAssignments?.(
      updateFundAssignment(
        unassignedFund,
        totalAmountToAssign,
        plannerFundAssignments,
        index,
        (assignment) => ({ ...assignment, amount: newAmount ?? 0 }),
      ),
    );
  };

  const renderAssignmentDetails = function (
    assignment: FundAssignmentDraft,
  ): JSX.Element | null {
    if (assignment.fundId === "") {
      return null;
    }
    const balanceEvent = fundBalanceEvents.find(
      (candidate) => candidate.fund.id === assignment.fundId,
    );
    const balanceChange = getPostedBalanceChange(
      readOnly
        ? balanceEvent
        : getBalanceEventOrUnchanged(
            balanceEvent,
            startingBalances?.[assignment.fundId],
          ),
    );
    if (balanceChange === null) {
      return null;
    }
    const newGoalAmount = getSpendingGoalRemainingAmount(
      assignment.fundId,
      fundGoals,
      balanceChange.newValue,
    );
    return (
      <Stack direction={{ xs: "column", sm: "row" }} spacing={1} useFlexGap>
        <BalanceChangeChip
          label="Remaining to Spend"
          previousValue={getSpendingGoalRemainingAmount(
            assignment.fundId,
            fundGoals,
            balanceChange.previousValue,
          )}
          newValue={newGoalAmount}
          color={
            compareCurrencyAmounts(newGoalAmount, 0) >= 0 ? "success" : "error"
          }
        />
      </Stack>
    );
  };

  return (
    <FundAssignmentPlanner
      funds={funds}
      totalAmountToAssign={totalAmountToAssign}
      fundAssignments={plannerFundAssignments}
      addFundAssignment={addFundAssignment}
      deleteFundAssignment={deleteFundAssignment}
      updateFund={updateFund}
      updateAmount={updateAmount}
      isFundSelectable={(fund) => fund.id !== unassignedFund?.id}
      singleAssignmentAmountReadOnly
      fundLabel="Fund Assignment"
      getFundOptionSecondaryLabel={(fund) => {
        if (startingBalances === null) {
          return null;
        }
        return getFundOptionSecondaryLabel(
          "Remaining to spend",
          getEndingBalanceVariance(
            fund.id,
            fundGoals,
            startingBalances[fund.id] ?? 0,
          ),
        );
      }}
      sortFunds={sortFunds}
      renderAssignmentDetails={renderAssignmentDetails}
      readOnly={readOnly}
    />
  );
};

export default SpendingFundAssignmentPlanner;
