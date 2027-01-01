import { Box, Stack } from "@mui/material";
import type {
  Fund,
  FundBalanceEvent,
  FundBalanceEventDraft,
  FundWithBalance,
} from "@/funds/types";
import { type JSX, useContext } from "react";
import BalanceEventChip from "@/balance-events/BalanceEventChip";
import FundEntryField from "@/funds/FundEntryField";
import StartingBalancesContext from "@/balance-events/StartingBalancesContext";
import { createPortal } from "react-dom";
import getBalanceEventOrUnchanged from "@/balance-events/getBalanceEventOrUnchanged";
import getPostedBalanceChange from "@/balance-events/getPostedBalanceChange";
import { getSelectedTransactionFundDraft } from "@/transactions/workspace/fundBalanceEventDraft";
import { useRowFooterSlot } from "@/transactions/workspace/EntityAmountRow";

/**
 * Props for the FundBalanceEventFrame component.
 */
interface FundBalanceEventFrameProps {
  readonly funds?: FundWithBalance[];
  readonly fund: FundBalanceEventDraft | null;
  readonly setFund?: ((fund: FundBalanceEventDraft | null) => void) | null;
  readonly fundFilter?: ((fund: Fund) => boolean) | null;
  readonly label?: string;
  readonly balanceEvent?: FundBalanceEvent | null;
  readonly autoFocus?: boolean;
}

const emptyFunds: FundWithBalance[] = [];

/**
 * Displays a transaction fund in a workspace view. Shows the balance change from the provided balance
 * event once it has posted, and the starting balance until then while choosing the fund.
 */
const FundBalanceEventFrame = function ({
  funds = emptyFunds,
  fund,
  setFund = null,
  fundFilter = null,
  label = "Fund",
  balanceEvent = null,
  autoFocus = false,
}: FundBalanceEventFrameProps): JSX.Element {
  const selectedFund = funds.find(({ id }) => id === fund?.fundId) ?? null;
  // Balances from before the last edit can belong to a fund that is no longer the one chosen
  const matchingEvent =
    balanceEvent?.fund.id === fund?.fundId ? balanceEvent : null;
  const startingBalances = useContext(StartingBalancesContext).funds;
  const displayedEvent =
    setFund === null
      ? matchingEvent
      : getBalanceEventOrUnchanged(
          matchingEvent,
          startingBalances?.[fund?.fundId ?? ""],
        );

  const rowFooterSlot = useRowFooterSlot();
  const balanceContent =
    getPostedBalanceChange(displayedEvent) === null ? null : (
      <Box
        // Sits closer to the row above than the frame's other content does
        sx={{ marginTop: setFund === null && rowFooterSlot !== null ? -1 : 0 }}
      >
        <BalanceEventChip balanceEvent={displayedEvent} />
      </Box>
    );

  return (
    <Stack spacing={0.75}>
      <FundEntryField
        label={label}
        options={funds}
        value={selectedFund}
        setValue={
          setFund === null
            ? null
            : (nextValue: Fund | null): void => {
                setFund(getSelectedTransactionFundDraft(funds, nextValue));
              }
        }
        filter={fundFilter}
        autoFocus={autoFocus}
      />
      {balanceContent !== null && setFund === null && rowFooterSlot !== null
        ? createPortal(balanceContent, rowFooterSlot)
        : balanceContent}
    </Stack>
  );
};

export default FundBalanceEventFrame;
