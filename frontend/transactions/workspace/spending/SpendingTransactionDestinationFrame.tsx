import type {
  Account,
  AccountBalanceEvent,
  AccountBalanceEventDraft,
  AccountWithBalance,
} from "@/accounts/types";
import { Box, Stack } from "@mui/material";
import type { FundBalanceEvent, FundWithBalance } from "@/funds/types";
import type { Location, LocationDraft } from "@/locations/types";
import CurrencyEntryField from "@/framework/forms/CurrencyEntryField";
import type { FrameColor } from "@/transactions/workspace/TransactionSection";
import type { FundAssignmentDraft } from "@/funds/assignmentPlanner/helpers";
import type { FundBalancesOnDate } from "@/funds/useFundBalancesOnDate";
import type { FundGoalWithProgress } from "@/fund-goals/types";
import type { JSX } from "react";
import SpendingFundAssignmentPlanner from "@/funds/assignmentPlanner/SpendingFundAssignmentPlanner";
import type { Transaction } from "@/transactions/types";
import TransactionAccountOrLocationFrame from "@/transactions/workspace/TransactionAccountOrLocationFrame";
import TransactionSourceOrDestinationFrame from "@/transactions/workspace/TransactionSourceOrDestinationFrame";

/**
 * Props for the SpendingTransactionDestinationFrame component.
 */
interface SpendingTransactionDestinationFrameProps {
  readonly index: number;
  readonly accounts: AccountWithBalance[];
  readonly funds: FundWithBalance[];
  readonly fundGoals: FundGoalWithProgress[];
  readonly transaction?: Transaction | null;
  readonly account: AccountBalanceEventDraft | null;
  readonly setAccount:
    ((account: AccountBalanceEventDraft | null) => void) | null;
  readonly locations?: readonly Location[] | undefined;
  readonly location: LocationDraft | null;
  readonly setLocation: ((location: LocationDraft | null) => void) | null;
  readonly amount: number | null;
  readonly setAmount: ((amount: number | null) => void) | null;
  readonly fundAssignments: FundAssignmentDraft[];
  readonly setFundAssignments:
    ((fundAssignments: FundAssignmentDraft[]) => void) | null;
  readonly filter?: ((account: Account) => boolean) | null;
  readonly title?: string;
  readonly accountCaption?: string;
  readonly locationCaption?: string;
  readonly entryCaption?: string;
  readonly onRemove?: (() => void) | null;
  readonly color?: FrameColor;
  readonly fundAssignmentsValid?: boolean;
  readonly accountBalanceEvent?: AccountBalanceEvent | null;
  readonly fundBalancesOnDate?: FundBalancesOnDate | null;
  readonly fundBalanceEvents?: FundBalanceEvent[] | undefined;
  readonly readOnly?: boolean;
  readonly autoFocus?: boolean;
}

const emptyFundBalanceEvents: FundBalanceEvent[] = [];

/**
 * Displays a destination frame for one spending destination.
 */
const SpendingTransactionDestinationFrame = function ({
  index,
  accounts,
  funds,
  fundGoals,
  transaction = null,
  account,
  setAccount,
  location,
  locations,
  setLocation,
  amount,
  setAmount,
  fundAssignments,
  setFundAssignments,
  filter = null,
  title = "Destination",
  accountCaption = "Destination Account",
  locationCaption = "Destination Location",
  entryCaption = "Destination",
  onRemove = null,
  color = "info",
  fundAssignmentsValid = true,
  accountBalanceEvent = null,
  fundBalancesOnDate = null,
  fundBalanceEvents = emptyFundBalanceEvents,
  readOnly = false,
  autoFocus = false,
}: SpendingTransactionDestinationFrameProps): JSX.Element {
  return (
    <TransactionSourceOrDestinationFrame
      title={`${title} ${index + 1}`}
      onRemove={readOnly ? null : onRemove}
      color={fundAssignmentsValid ? color : "error"}
    >
      <Stack
        // Viewing keeps the name and amount on one row on phones, since neither needs an input's width
        direction={{ xs: readOnly ? "row" : "column", sm: "row" }}
        spacing={2}
        alignItems={{
          xs: readOnly ? "flex-start" : "stretch",
          sm: "flex-start",
        }}
      >
        <Box sx={{ flex: "1 1 auto", minWidth: 0 }}>
          <TransactionAccountOrLocationFrame
            accounts={accounts}
            transaction={transaction}
            account={account}
            setAccount={readOnly ? null : setAccount}
            accountCaption={accountCaption}
            locationCaption={locationCaption}
            entryCaption={entryCaption}
            locations={locations}
            location={location}
            setLocation={readOnly ? null : setLocation}
            accountFilter={filter}
            balanceEvent={accountBalanceEvent}
            readOnly={readOnly}
            autoFocus={autoFocus}
          />
        </Box>
        <CurrencyEntryField
          label="Destination Amount"
          value={amount}
          setValue={readOnly ? null : setAmount}
          sx={{
            width: { xs: readOnly ? "auto" : "100%", sm: 220 },
            // Keeps a viewed amount whole beside a long name or balance chips
            flexShrink: 0,
            whiteSpace: "nowrap",
          }}
        />
      </Stack>
      <SpendingFundAssignmentPlanner
        funds={funds}
        fundGoals={fundGoals}
        fundBalancesOnDate={fundBalancesOnDate}
        fundBalanceEvents={fundBalanceEvents}
        totalAmountToAssign={amount}
        fundAssignments={fundAssignments}
        setFundAssignments={readOnly ? null : setFundAssignments}
        readOnly={readOnly}
      />
    </TransactionSourceOrDestinationFrame>
  );
};

export default SpendingTransactionDestinationFrame;
