import type {
  Account,
  AccountBalanceEvent,
  AccountBalanceEventDraft,
  AccountWithBalance,
} from "@/accounts/types";
import EntityAmountRow, {
  viewedAmountWidth,
} from "@/transactions/workspace/EntityAmountRow";
import type { FundBalanceEvent, FundWithBalance } from "@/funds/types";
import type {
  FundGoalBalanceEvent,
  FundGoalWithProgress,
} from "@/fund-goals/types";
import AccountBalanceEventFrame from "@/transactions/workspace/AccountBalanceEventFrame";
import { Box } from "@mui/material";
import CurrencyEntryField from "@/framework/forms/CurrencyEntryField";
import type { FrameColor } from "@/transactions/workspace/TransactionSection";
import type { FundAssignmentDraft } from "@/funds/assignmentPlanner/helpers";
import IncomeFundAssignmentPlanner from "@/funds/assignmentPlanner/IncomeFundAssignmentPlanner";
import type { JSX } from "react";
import type { Transaction } from "@/transactions/types";
import TransactionSourceOrDestinationFrame from "@/transactions/workspace/TransactionSourceOrDestinationFrame";
import { isTrackedAccount } from "@/accounts/helpers";

/**
 * Props for the IncomeTransactionDestinationFrame component.
 */
interface IncomeTransactionDestinationFrameProps {
  readonly index: number;
  readonly accounts: AccountWithBalance[];
  readonly funds: FundWithBalance[];
  readonly fundGoals: FundGoalWithProgress[];
  readonly transaction?: Transaction | null;
  readonly account: AccountBalanceEventDraft | null;
  readonly setAccount:
    ((account: AccountBalanceEventDraft | null) => void) | null;
  readonly amount: number | null;
  readonly setAmount: ((amount: number | null) => void) | null;
  readonly fundAssignments: FundAssignmentDraft[];
  readonly setFundAssignments:
    ((fundAssignments: FundAssignmentDraft[]) => void) | null;
  readonly remainingContributions?: ReadonlyMap<string, number> | undefined;
  readonly filter?: ((account: Account) => boolean) | null;
  readonly onRemove?: (() => void) | null;
  readonly color?: FrameColor;
  readonly fundAssignmentsValid?: boolean;
  readonly accountBalanceEvent?: AccountBalanceEvent | null;
  readonly fundBalanceEvents?: FundBalanceEvent[] | undefined;
  readonly fundGoalBalanceEvents?: FundGoalBalanceEvent[] | undefined;
  readonly isPlanned: boolean;
  readonly readOnly?: boolean;
  readonly autoFocus?: boolean;
}

const emptyFundBalanceEvents: FundBalanceEvent[] = [];
const emptyFundGoalBalanceEvents: FundGoalBalanceEvent[] = [];

/**
 * Displays a destination frame for one income destination.
 */
const IncomeTransactionDestinationFrame = function ({
  index,
  accounts,
  funds,
  fundGoals,
  transaction = null,
  account,
  setAccount,
  amount,
  setAmount,
  fundAssignments,
  setFundAssignments,
  remainingContributions,
  filter = null,
  onRemove = null,
  color = "info",
  fundAssignmentsValid = true,
  accountBalanceEvent = null,
  fundBalanceEvents = emptyFundBalanceEvents,
  fundGoalBalanceEvents = emptyFundGoalBalanceEvents,
  isPlanned,
  readOnly = false,
  autoFocus = false,
}: IncomeTransactionDestinationFrameProps): JSX.Element {
  const supportsFundAssignments = isTrackedAccount(account) === true;

  return (
    <TransactionSourceOrDestinationFrame
      title={`Destination ${index + 1}`}
      onRemove={readOnly ? null : onRemove}
      color={fundAssignmentsValid ? color : "error"}
    >
      <EntityAmountRow readOnly={readOnly}>
        <Box sx={{ flex: "1 1 auto", minWidth: 0 }}>
          <AccountBalanceEventFrame
            accounts={accounts}
            transaction={transaction}
            account={account}
            setAccount={readOnly ? null : setAccount}
            accountFilter={filter}
            label="Deposit Account"
            balanceEvent={accountBalanceEvent}
            autoFocus={autoFocus}
          />
        </Box>
        <CurrencyEntryField
          label="Destination Amount"
          value={amount}
          setValue={readOnly ? null : setAmount}
          sx={{
            width: { xs: readOnly ? viewedAmountWidth : "100%", sm: 220 },
            // Keeps a viewed amount whole beside a long name or balance chips
            flexShrink: 0,
            whiteSpace: "nowrap",
          }}
        />
      </EntityAmountRow>
      {supportsFundAssignments ? (
        <IncomeFundAssignmentPlanner
          funds={funds}
          fundGoals={fundGoals}
          fundBalanceEvents={fundBalanceEvents}
          fundGoalBalanceEvents={fundGoalBalanceEvents}
          totalAmountToAssign={amount}
          fundAssignments={fundAssignments}
          setFundAssignments={readOnly ? null : setFundAssignments}
          remainingContributions={remainingContributions}
          isPlanned={isPlanned}
          readOnly={readOnly}
        />
      ) : null}
    </TransactionSourceOrDestinationFrame>
  );
};

export default IncomeTransactionDestinationFrame;
