"use client";

import { createContext } from "react";

/**
 * Whether the balances being shown are from before the latest edit, while the new ones are on their way.
 */
const BalancesUpdatingContext = createContext(false);

export default BalancesUpdatingContext;
