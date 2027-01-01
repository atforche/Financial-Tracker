"use client";

import { createContext } from "react";

/**
 * Posted balances by the ID of their account or fund.
 */
type BalancesById = Readonly<Record<string, number>>;

/**
 * The posted balances that a transaction being entered starts from, or null while they are unknown.
 */
interface StartingBalances {
  readonly accounts: BalancesById | null;
  readonly funds: BalancesById | null;
}

/**
 * Provides the balances to show for the accounts and funds of a transaction being entered, until enough of it is
 * entered to preview how it changes them.
 */
const StartingBalancesContext = createContext<StartingBalances>({
  accounts: null,
  funds: null,
});

export type { BalancesById };
export default StartingBalancesContext;
