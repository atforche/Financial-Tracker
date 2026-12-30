"use client";

import type {
  AccountingPeriod,
  ExpectedIncomeSourcesByPeriod,
} from "@/accounting-periods/types";
import {
  type Transaction,
  isAccountTransaction,
  isBalanceAdjustment,
  isFundTransaction,
} from "@/transactions/types";
import type { AccountWithBalance } from "@/accounts/types";
import type { FundGoalWithProgress } from "@/fund-goals/types";
import type { FundWithBalance } from "@/funds/types";
import type { JSX } from "react";
import type { Location } from "@/locations/types";
import { LocationProvider } from "@/locations/LocationProvider";
import type { RecurringChargeOccurrence } from "@/recurring-charges/types";
import { TransactionTypeContext } from "@/transactions/workspace/TransactionTypeField";
import UpdateAccountTransactionForm from "@/transactions/workspace/account/UpdateAccountTransactionForm";
import UpdateBalanceAdjustmentForm from "@/transactions/workspace/balance-adjustment/UpdateBalanceAdjustmentForm";
import UpdateFundTransactionForm from "@/transactions/workspace/fund/UpdateFundTransactionForm";

/**
 * Props for the UpdateTransactionForm component.
 */
interface UpdateTransactionFormProps {
  readonly transaction: Transaction;
  readonly fullyPostedTransaction: Transaction;
  readonly transactionAccountingPeriod: AccountingPeriod;
  readonly accounts: AccountWithBalance[];
  readonly funds: FundWithBalance[];
  readonly fundGoals: FundGoalWithProgress[];
  readonly expectedIncomeSources: ExpectedIncomeSourcesByPeriod;
  readonly locations: Location[];
  readonly outstandingCharges: readonly RecurringChargeOccurrence[];

  /**
   * The recurring charge that the transaction already pays, if any.
   */
  readonly savedCharge: RecurringChargeOccurrence | null;
  readonly redirectUrl: string;
}

/**
 * Component that displays the form for updating a transaction.
 */
const UpdateTransactionForm = function ({
  transaction,
  fullyPostedTransaction,
  transactionAccountingPeriod,
  accounts,
  funds,
  fundGoals,
  expectedIncomeSources,
  locations,
  outstandingCharges,
  savedCharge,
  redirectUrl,
}: UpdateTransactionFormProps): JSX.Element | null {
  let form: JSX.Element | null = null;
  if (isAccountTransaction(transaction)) {
    form = (
      <UpdateAccountTransactionForm
        transaction={transaction}
        fullyPostedTransaction={fullyPostedTransaction}
        transactionAccountingPeriod={transactionAccountingPeriod}
        accounts={accounts}
        funds={funds}
        fundGoals={fundGoals}
        expectedIncomeSources={expectedIncomeSources}
        outstandingCharges={outstandingCharges}
        savedCharge={savedCharge}
        redirectUrl={redirectUrl}
      />
    );
  } else if (isFundTransaction(transaction)) {
    form = (
      <UpdateFundTransactionForm
        transaction={transaction}
        transactionAccountingPeriod={transactionAccountingPeriod}
        funds={funds}
        redirectUrl={redirectUrl}
      />
    );
  } else if (isBalanceAdjustment(transaction)) {
    form = (
      <UpdateBalanceAdjustmentForm
        transaction={transaction}
        transactionAccountingPeriod={transactionAccountingPeriod}
        accounts={accounts}
        redirectUrl={redirectUrl}
      />
    );
  }
  return (
    <LocationProvider locations={locations}>
      {/* Changing where money moves can change its type, so that form shows the type it works out instead */}
      <TransactionTypeContext.Provider
        value={
          isAccountTransaction(transaction) ? null : transaction.transactionType
        }
      >
        {form}
      </TransactionTypeContext.Provider>
    </LocationProvider>
  );
};

export default UpdateTransactionForm;
