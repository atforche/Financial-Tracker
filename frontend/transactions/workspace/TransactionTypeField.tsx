"use client";

import { type JSX, createContext, useContext } from "react";
import ReadOnlyField from "@/framework/forms/ReadOnlyField";
import type { TransactionType } from "@/transactions/types";
import { getTransactionTypeLabel } from "@/transactions/transactionTypeLabels";

/**
 * Carries a saved transaction's type to the details frame, which shows it as its first field.
 */
const TransactionTypeContext = createContext<TransactionType | null>(null);

/**
 * Displays the type of a saved transaction, or nothing when no type is provided.
 */
const TransactionTypeField = function (): JSX.Element | null {
  const type = useContext(TransactionTypeContext);
  return type === null ? null : (
    <ReadOnlyField label="Type" value={getTransactionTypeLabel(type)} />
  );
};

export { TransactionTypeContext };
export default TransactionTypeField;
