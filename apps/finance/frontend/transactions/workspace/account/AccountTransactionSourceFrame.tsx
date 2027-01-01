import type { AccountBalanceEvent, AccountWithBalance } from "@/accounts/types";
import EntityAmountRow, {
  viewedAmountWidth,
} from "@/transactions/workspace/EntityAmountRow";
import type { JSX, ReactNode } from "react";
import { Box } from "@mui/material";
import CurrencyEntryField from "@shared/ui/forms/CurrencyEntryField";
import type { Transaction } from "@/transactions/types";
import TransactionAccountOrLocationFrame from "@/transactions/workspace/TransactionAccountOrLocationFrame";
import type { TransactionParty } from "@/transactions/workspace/account/helpers";
import TransactionSourceOrDestinationFrame from "@/transactions/workspace/TransactionSourceOrDestinationFrame";
import { builtInSources } from "@/transactions/builtInParties";

/**
 * Props for the AccountTransactionSourceFrame component.
 */
interface AccountTransactionSourceFrameProps {
  readonly accounts?: AccountWithBalance[];

  /**
   * The saved transaction, whose account can be posted while viewing it.
   */
  readonly transaction?: Transaction | null;
  readonly source: TransactionParty;

  /**
   * Changes the source, or null while viewing.
   */
  readonly onChange?: ((party: TransactionParty) => void) | null;
  readonly balanceEvent: AccountBalanceEvent | null;

  /**
   * The total to show beside a viewed source. While editing, amounts are only entered on destinations.
   */
  readonly amount?: number | null;
  readonly incomplete?: boolean;
  readonly children?: ReactNode;
}

const emptyAccounts: AccountWithBalance[] = [];

/**
 * Displays the account, location, or built-in party that an account transaction takes money from.
 */
const AccountTransactionSourceFrame = function ({
  accounts = emptyAccounts,
  transaction = null,
  source,
  onChange = null,
  balanceEvent,
  amount = null,
  incomplete = false,
  children = null,
}: AccountTransactionSourceFrameProps): JSX.Element {
  const readOnly = onChange === null;
  return (
    <TransactionSourceOrDestinationFrame
      title="From"
      color={incomplete ? "error" : "info"}
    >
      <EntityAmountRow readOnly={readOnly}>
        <Box sx={{ flex: "1 1 auto", minWidth: 0 }}>
          <TransactionAccountOrLocationFrame
            accounts={accounts}
            transaction={transaction}
            party={source}
            onChange={onChange}
            builtInParties={builtInSources}
            label="From"
            balanceEvent={balanceEvent}
          />
        </Box>
        {amount === null ? null : (
          <CurrencyEntryField
            label="Amount"
            value={amount}
            setValue={null}
            sx={{
              width: { xs: viewedAmountWidth, sm: 220 },
              flexShrink: 0,
              whiteSpace: "nowrap",
            }}
          />
        )}
      </EntityAmountRow>
      {children}
    </TransactionSourceOrDestinationFrame>
  );
};

export default AccountTransactionSourceFrame;
