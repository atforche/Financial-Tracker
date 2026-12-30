import type { AccountBalanceEvent, AccountWithBalance } from "@/accounts/types";
import {
  type AccountTransactionDestinationDraft,
  isChosen,
} from "@/transactions/workspace/account/helpers";
import EntityAmountRow, {
  viewedAmountWidth,
} from "@/transactions/workspace/EntityAmountRow";
import type { FundBalanceEvent, FundWithBalance } from "@/funds/types";
import type {
  FundGoalBalanceEvent,
  FundGoalWithProgress,
} from "@/fund-goals/types";
import type { JSX, ReactNode } from "react";
import { type Transaction, TransactionType } from "@/transactions/types";
import { Box } from "@mui/material";
import CurrencyEntryField from "@/framework/forms/CurrencyEntryField";
import type { FundBalancesOnDate } from "@/funds/useFundBalancesOnDate";
import IncomeFundAssignmentPlanner from "@/funds/assignmentPlanner/IncomeFundAssignmentPlanner";
import SpendingFundAssignmentPlanner from "@/funds/assignmentPlanner/SpendingFundAssignmentPlanner";
import TransactionAccountOrLocationFrame from "@/transactions/workspace/TransactionAccountOrLocationFrame";
import TransactionSourceOrDestinationFrame from "@/transactions/workspace/TransactionSourceOrDestinationFrame";
import { isTrackedAccount } from "@/accounts/helpers";

/**
 * Balances of a saved or previewed destination.
 */
interface DestinationBalances {
  readonly account?: AccountBalanceEvent | null | undefined;
  readonly fundAssignments: FundBalanceEvent[];
  readonly fundGoals: FundGoalBalanceEvent[];
}

/**
 * Props for the AccountTransactionDestinationFrame component.
 */
interface AccountTransactionDestinationFrameProps {
  /**
   * What the transaction is, which decides how the destination relates to funds.
   */
  readonly type: TransactionType | null;
  readonly accounts?: AccountWithBalance[];
  readonly funds: FundWithBalance[];
  readonly fundGoals: FundGoalWithProgress[];

  /**
   * The saved transaction, whose account can be posted while viewing it.
   */
  readonly transaction?: Transaction | null;
  readonly destination: AccountTransactionDestinationDraft;

  /**
   * Applies changes to the destination, or null while viewing.
   */
  readonly onChange?:
    ((changes: Partial<AccountTransactionDestinationDraft>) => void) | null;
  readonly isAmountReadOnly?: boolean;
  readonly balances: DestinationBalances | null;
  readonly fundBalancesOnDate?: FundBalancesOnDate | null;

  /**
   * The funds to offer first for spending and refunds.
   */
  readonly recentFundIds?: readonly string[] | undefined;
  readonly isPlanned: boolean;
  readonly remainingContributions?: ReadonlyMap<string, number> | undefined;
  readonly onRemove?: (() => void) | null;
  readonly incomplete?: boolean;
  readonly autoFocus?: boolean;
  readonly children?: ReactNode;
}

const emptyAccounts: AccountWithBalance[] = [];
const emptyFundBalanceEvents: FundBalanceEvent[] = [];
const emptyFundGoalBalanceEvents: FundGoalBalanceEvent[] = [];

/**
 * Displays an account or location that an account transaction sends money to, and the funds that go with it.
 */
const AccountTransactionDestinationFrame = function ({
  type,
  accounts = emptyAccounts,
  funds,
  fundGoals,
  transaction = null,
  destination,
  onChange = null,
  isAmountReadOnly = false,
  balances,
  fundBalancesOnDate = null,
  recentFundIds,
  isPlanned,
  remainingContributions,
  onRemove = null,
  incomplete = false,
  autoFocus = false,
  children = null,
}: AccountTransactionDestinationFrameProps): JSX.Element {
  const readOnly = onChange === null;
  const isIncome = type === TransactionType.Income;
  // Income that goes to an account outside the budget never reaches a fund, and neither do transfers
  const hasFunds = isIncome
    ? isTrackedAccount(destination.account) === true
    : isChosen(destination) &&
      (type === TransactionType.Spending || type === TransactionType.Refund);
  const fundBalanceEvents = balances?.fundAssignments ?? emptyFundBalanceEvents;

  return (
    <TransactionSourceOrDestinationFrame
      title="To"
      color={incomplete ? "error" : "info"}
      onRemove={onRemove}
    >
      <EntityAmountRow readOnly={readOnly}>
        <Box sx={{ flex: "1 1 auto", minWidth: 0 }}>
          <TransactionAccountOrLocationFrame
            accounts={accounts}
            transaction={transaction}
            account={destination.account}
            setAccount={(account): void => {
              onChange?.({ account });
            }}
            location={destination.location}
            setLocation={(location): void => {
              onChange?.({ location });
            }}
            accountCaption="Account"
            locationCaption="Location"
            entryCaption="To"
            balanceEvent={balances?.account ?? null}
            readOnly={readOnly}
            autoFocus={autoFocus}
          />
        </Box>
        <CurrencyEntryField
          label="Amount"
          value={destination.amount}
          setValue={
            readOnly || isAmountReadOnly
              ? null
              : (amount): void => {
                  onChange({ amount });
                }
          }
          sx={{
            width: {
              xs: readOnly ? viewedAmountWidth : "100%",
              sm: readOnly ? 220 : 180,
            },
            // Keeps a viewed amount whole beside a long name or balance chips
            flexShrink: 0,
            whiteSpace: "nowrap",
          }}
        />
      </EntityAmountRow>
      {children}
      {!hasFunds ? null : isIncome ? (
        <IncomeFundAssignmentPlanner
          funds={funds}
          fundGoals={fundGoals}
          fundBalanceEvents={fundBalanceEvents}
          fundGoalBalanceEvents={
            balances?.fundGoals ?? emptyFundGoalBalanceEvents
          }
          totalAmountToAssign={destination.amount}
          fundAssignments={destination.incomeFundAssignments}
          setFundAssignments={
            readOnly
              ? null
              : (incomeFundAssignments): void => {
                  onChange({ incomeFundAssignments });
                }
          }
          remainingContributions={remainingContributions}
          isPlanned={isPlanned}
          readOnly={readOnly}
        />
      ) : (
        <SpendingFundAssignmentPlanner
          funds={funds}
          fundGoals={fundGoals}
          fundBalancesOnDate={fundBalancesOnDate}
          recentFundIds={recentFundIds}
          fundBalanceEvents={fundBalanceEvents}
          totalAmountToAssign={destination.amount}
          fundAssignments={destination.spendingFundAssignments}
          setFundAssignments={
            readOnly
              ? null
              : (spendingFundAssignments): void => {
                  onChange({ spendingFundAssignments });
                }
          }
          readOnly={readOnly}
        />
      )}
    </TransactionSourceOrDestinationFrame>
  );
};

export default AccountTransactionDestinationFrame;
