import type {
  Account,
  AccountBalanceEvent,
  AccountBalanceEventDraft,
  AccountWithBalance,
} from "@/accounts/types";
import type { Location, LocationDraft } from "@/locations/types";
import AccountBalanceEventFrame from "@/transactions/workspace/AccountBalanceEventFrame";
import AccountOrLocationEntryField from "@/locations/AccountOrLocationEntryField";
import type { JSX } from "react";
import { Stack } from "@mui/material";
import StringEntryField from "@/framework/forms/StringEntryField";
import type { Transaction } from "@/transactions/types";
import { getSelectedTransactionAccountDraft } from "@/transactions/workspace/accountBalanceEventDraft";
import { useLocations } from "@/locations/LocationProvider";

/**
 * Props for the TransactionAccountOrLocationFrame component.
 */
interface TransactionAccountOrLocationFrameProps {
  readonly accounts: AccountWithBalance[];
  readonly transaction?: Transaction | null;
  readonly account: AccountBalanceEventDraft | null;
  readonly setAccount:
    ((account: AccountBalanceEventDraft | null) => void) | null;
  readonly accountCaption?: string;
  readonly locationCaption: string;
  readonly entryCaption?: string;
  readonly locations?: readonly Location[] | undefined;
  readonly location: LocationDraft | null;
  readonly setLocation: ((location: LocationDraft | null) => void) | null;
  readonly accountFilter?: ((account: Account) => boolean) | null;
  readonly balanceEvent?: AccountBalanceEvent | null;
  readonly readOnly?: boolean;
  readonly autoFocus?: boolean;
}

/**
 * Displays a shared framed account-or-location entry block for transaction forms.
 */
const TransactionAccountOrLocationFrame = function ({
  accounts,
  transaction = null,
  account,
  setAccount,
  accountCaption = "Account",
  locationCaption,
  entryCaption = "Destination",
  locations,
  location,
  setLocation,
  accountFilter = null,
  balanceEvent = null,
  readOnly = false,
  autoFocus = false,
}: TransactionAccountOrLocationFrameProps): JSX.Element {
  const contextLocations = useLocations();
  const hasAccount = account !== null;
  const hasLocation = (location?.name ?? "").trim() !== "";

  if (readOnly && hasAccount && !hasLocation) {
    return (
      <AccountBalanceEventFrame
        accounts={accounts}
        transaction={transaction}
        account={account}
        setAccount={null}
        accountFilter={accountFilter}
        label={accountCaption}
        balanceEvent={balanceEvent}
      />
    );
  }

  if (readOnly && !hasAccount) {
    return (
      <StringEntryField
        label={locationCaption}
        value={location?.name ?? null}
        setValue={null}
      />
    );
  }

  return (
    <Stack spacing={1}>
      <AccountOrLocationEntryField
        label={entryCaption}
        accounts={accounts.filter(
          (candidate) => accountFilter?.(candidate) ?? true,
        )}
        locations={locations ?? contextLocations}
        account={
          accounts.find((candidate) => candidate.id === account?.accountId) ??
          null
        }
        location={location}
        onChange={(newAccount, newLocation): void => {
          setAccount?.(
            newAccount === null
              ? null
              : getSelectedTransactionAccountDraft(accounts, newAccount),
          );
          setLocation?.(newLocation);
        }}
        autoFocus={autoFocus}
      />
      {hasAccount ? (
        <AccountBalanceEventFrame
          accounts={accounts}
          transaction={transaction}
          account={account}
          setAccount={setAccount}
          accountFilter={accountFilter}
          label={accountCaption}
          balanceEvent={balanceEvent}
          showAccountEntry={false}
        />
      ) : null}
    </Stack>
  );
};

export default TransactionAccountOrLocationFrame;
