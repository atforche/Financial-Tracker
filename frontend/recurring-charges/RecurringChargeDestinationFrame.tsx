import type { Fund, FundWithBalance } from "@/funds/types";
import type { Location, LocationDraft } from "@/locations/types";
import type { Account } from "@/accounts/types";
import AccountOrLocationEntryField from "@/locations/AccountOrLocationEntryField";
import { Box } from "@mui/material";
import CurrencyEntryField from "@/framework/forms/CurrencyEntryField";
import EntityAmountRow from "@/transactions/workspace/EntityAmountRow";
import FundEntryField from "@/funds/FundEntryField";
import type { JSX } from "react";
import TransactionSourceOrDestinationFrame from "@/transactions/workspace/TransactionSourceOrDestinationFrame";
import { isTrackedAccountType } from "@/accounts/helpers";
import { isUnassignedFund } from "@/funds/helpers";

/**
 * An account or location that the user is entering for a recurring charge to send money to.
 */
interface RecurringChargeDestinationDraft {
  readonly account: Account | null;
  readonly location: LocationDraft | null;
  readonly fund: Fund | null;
  readonly amount: number | null;
}

/**
 * Props for the RecurringChargeDestinationFrame component.
 */
interface RecurringChargeDestinationFrameProps {
  readonly accounts: readonly Account[];
  readonly funds: FundWithBalance[];
  readonly locations: readonly Location[];
  readonly destination: RecurringChargeDestinationDraft;
  readonly onChange: (
    changes: Partial<RecurringChargeDestinationDraft>,
  ) => void;

  /**
   * Whether the amount is different every time, so there is none to enter.
   */
  readonly isVarying: boolean;
  readonly incomplete: boolean;
  readonly onRemove: (() => void) | null;
  readonly autoFocus: boolean;
}

/**
 * Lets the user enter where a recurring charge sends money, how much, and the fund that pays for it.
 */
const RecurringChargeDestinationFrame = function ({
  accounts,
  funds,
  locations,
  destination,
  onChange,
  isVarying,
  incomplete,
  onRemove,
  autoFocus,
}: RecurringChargeDestinationFrameProps): JSX.Element {
  return (
    <TransactionSourceOrDestinationFrame
      title="To"
      color={incomplete ? "error" : "info"}
      onRemove={onRemove}
    >
      <EntityAmountRow readOnly={false}>
        <Box sx={{ flex: "1 1 auto", minWidth: 0 }}>
          <AccountOrLocationEntryField
            label="To"
            // Money sent to a tracked account isn't spent
            accounts={accounts.filter(
              ({ type }) => !isTrackedAccountType(type),
            )}
            locations={locations}
            account={destination.account}
            location={destination.location}
            onChange={(account, location) => {
              onChange({ account, location });
            }}
            autoFocus={autoFocus}
          />
        </Box>
        {isVarying ? null : (
          <CurrencyEntryField
            label="Amount"
            value={destination.amount}
            setValue={(amount) => {
              onChange({ amount });
            }}
            sx={{ width: { xs: "100%", sm: 180 }, flexShrink: 0 }}
          />
        )}
      </EntityAmountRow>
      <FundEntryField
        label="Fund"
        options={funds}
        value={destination.fund}
        setValue={(fund) => {
          onChange({ fund });
        }}
        filter={({ name }) => !isUnassignedFund(name)}
      />
    </TransactionSourceOrDestinationFrame>
  );
};

export default RecurringChargeDestinationFrame;
export type { RecurringChargeDestinationDraft };
