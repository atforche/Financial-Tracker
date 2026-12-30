import getPostedBalanceChange, {
  type PostedBalanceEvent,
} from "@/balance-events/getPostedBalanceChange";
import BalanceChangeChip from "@/framework/view/BalanceChangeChip";
import type { JSX } from "react";
import { compareCurrencyAmounts } from "@/framework/currencyHelpers";

/**
 * Props for the BalanceEventChip component.
 */
interface BalanceEventChipProps {
  readonly balanceEvent: PostedBalanceEvent | null | undefined;

  /**
   * Whether to color the chip by whether the new balance is negative.
   */
  readonly showsStatus?: boolean;
}

/**
 * Displays how a balance event changed the posted balance of its account or fund, or nothing when it has no balances.
 */
const BalanceEventChip = function ({
  balanceEvent,
  showsStatus = false,
}: BalanceEventChipProps): JSX.Element | null {
  const change = getPostedBalanceChange(balanceEvent);
  if (change === null) {
    return null;
  }
  const status =
    compareCurrencyAmounts(change.newValue, 0) >= 0 ? "success" : "error";
  return (
    <BalanceChangeChip
      label="Balance"
      {...change}
      color={showsStatus ? status : "default"}
    />
  );
};

export default BalanceEventChip;
