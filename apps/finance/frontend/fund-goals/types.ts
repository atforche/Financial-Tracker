import {
  FundGoalEndingBalanceStatusModel,
  type components,
} from "@/framework/data/api";

/**
 * Type representing a Fund Goal.
 */
type FundGoal = components["schemas"]["FundGoalModel"];

/**
 * Type representing Fund Goal progress.
 */
type FundGoalProgress = components["schemas"]["FundGoalProgressModel"];

/**
 * A Fund Goal paired with its calculated progress for the selected period, and the contribution it will receive once
 * the period's planned income has posted.
 */
interface FundGoalWithProgress extends FundGoal {
  readonly progress: FundGoalProgress;
  readonly pendingContribution: number;
}

/**
 * Type representing a request to update a Fund Goal.
 */
type UpdateFundGoalRequest = components["schemas"]["UpdateFundGoalModel"];

/**
 * Type representing a balance event for a Fund Goal.
 */
type FundGoalBalanceEvent = components["schemas"]["FundGoalBalanceEventModel"];

export {
  FundGoalEndingBalanceStatusModel as FundGoalEndingBalanceStatus,
  type FundGoal,
  type FundGoalBalanceEvent,
  type FundGoalProgress,
  type FundGoalWithProgress,
  type UpdateFundGoalRequest,
};
