import type { AccountBalanceEvent, AccountWithBalance } from "@/accounts/types";
import {
  type BuiltInParty,
  getBuiltInPartyLabel,
} from "@/transactions/builtInParties";
import AccountBalanceEventFrame from "@/transactions/workspace/AccountBalanceEventFrame";
import AccountOrLocationEntryField from "@/locations/AccountOrLocationEntryField";
import type { JSX } from "react";
import { Stack } from "@mui/material";
import StringEntryField from "@shared/ui/forms/StringEntryField";
import type { Transaction } from "@/transactions/types";
import type { TransactionParty } from "@/transactions/workspace/account/helpers";
import { getSelectedTransactionAccountDraft } from "@/transactions/workspace/accountBalanceEventDraft";
import { useLocations } from "@/locations/LocationProvider";

/**
 * Props for the TransactionAccountOrLocationFrame component.
 */
interface TransactionAccountOrLocationFrameProps {
  readonly label: string;
  readonly accounts: AccountWithBalance[];
  readonly transaction?: Transaction | null;
  readonly party: TransactionParty;

  /**
   * Changes the account, location, or built-in party, or null while viewing.
   */
  readonly onChange: ((party: TransactionParty) => void) | null;

  /**
   * What can be chosen besides accounts and locations.
   */
  readonly builtInParties: readonly BuiltInParty[];
  readonly balanceEvent?: AccountBalanceEvent | null;
  readonly autoFocus?: boolean;
}

/**
 * Displays what one side of an account transaction is, along with the balance of an account.
 */
const TransactionAccountOrLocationFrame = function ({
  label,
  accounts,
  transaction = null,
  party: { account, location, builtInParty },
  onChange,
  builtInParties,
  balanceEvent = null,
  autoFocus = false,
}: TransactionAccountOrLocationFrameProps): JSX.Element {
  const locations = useLocations();

  if (onChange === null) {
    return account !== null ? (
      <AccountBalanceEventFrame
        accounts={accounts}
        transaction={transaction}
        account={account}
        setAccount={null}
        label="Account"
        balanceEvent={balanceEvent}
      />
    ) : (
      <StringEntryField
        label={builtInParty === null ? "Location" : label}
        value={
          builtInParty === null
            ? (location?.name ?? null)
            : getBuiltInPartyLabel(builtInParty)
        }
        setValue={null}
      />
    );
  }

  return (
    <Stack spacing={1}>
      <AccountOrLocationEntryField<BuiltInParty>
        label={label}
        accounts={accounts}
        locations={locations}
        account={accounts.find(({ id }) => id === account?.accountId) ?? null}
        location={location}
        builtInChoices={builtInParties.map((value) => ({
          value,
          label: getBuiltInPartyLabel(value),
        }))}
        builtInChoice={builtInParty}
        onChange={(newAccount, newLocation, newBuiltInParty): void => {
          onChange({
            account:
              newAccount === null
                ? null
                : getSelectedTransactionAccountDraft(accounts, newAccount),
            location: newLocation,
            builtInParty: newBuiltInParty,
          });
        }}
        autoFocus={autoFocus}
      />
      {account === null ? null : (
        <AccountBalanceEventFrame
          accounts={accounts}
          transaction={transaction}
          account={account}
          setAccount={(newAccount): void => {
            onChange({ account: newAccount, location, builtInParty });
          }}
          label="Account"
          balanceEvent={balanceEvent}
          showAccountEntry={false}
        />
      )}
    </Stack>
  );
};

export default TransactionAccountOrLocationFrame;
