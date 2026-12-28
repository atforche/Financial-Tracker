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
  isIncomeTransaction,
  isRefundTransaction,
  isSpendingTransaction,
} from "@/transactions/types";
import type { AccountWithBalance } from "@/accounts/types";
import type { FundGoalWithProgress } from "@/fund-goals/types";
import type { FundWithBalance } from "@/funds/types";
import type { JSX } from "react";
import type { Location } from "@/locations/types";
import { LocationProvider } from "@/locations/LocationProvider";
import { TransactionTypeProvider } from "@/transactions/workspace/TransactionTypeField";
import UpdateAccountTransactionForm from "@/transactions/workspace/account/UpdateAccountTransactionForm";
import UpdateBalanceAdjustmentForm from "@/transactions/workspace/balance-adjustment/UpdateBalanceAdjustmentForm";
import UpdateFundTransactionForm from "@/transactions/workspace/fund/UpdateFundTransactionForm";
import UpdateIncomeTransactionForm from "@/transactions/workspace/income/UpdateIncomeTransactionForm";
import UpdateRefundTransactionForm from "@/transactions/workspace/refund/UpdateRefundTransactionForm";
import UpdateSpendingTransactionForm from "@/transactions/workspace/spending/UpdateSpendingTransactionForm";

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
  redirectUrl,
}: UpdateTransactionFormProps): JSX.Element | null {
  let form: JSX.Element | null = null;
  if (isIncomeTransaction(transaction)) {
    form = (
      <UpdateIncomeTransactionForm
        transaction={transaction}
        fullyPostedTransaction={fullyPostedTransaction}
        transactionAccountingPeriod={transactionAccountingPeriod}
        accounts={accounts}
        funds={funds}
        fundGoals={fundGoals}
        expectedIncomeSources={expectedIncomeSources}
        redirectUrl={redirectUrl}
      />
    );
  } else if (isSpendingTransaction(transaction)) {
    form = (
      <UpdateSpendingTransactionForm
        transaction={transaction}
        fullyPostedTransaction={fullyPostedTransaction}
        transactionAccountingPeriod={transactionAccountingPeriod}
        accounts={accounts}
        funds={funds}
        fundGoals={fundGoals}
        redirectUrl={redirectUrl}
      />
    );
  } else if (isRefundTransaction(transaction)) {
    form = (
      <UpdateRefundTransactionForm
        transaction={transaction}
        fullyPostedTransaction={fullyPostedTransaction}
        transactionAccountingPeriod={transactionAccountingPeriod}
        accounts={accounts}
        funds={funds}
        fundGoals={fundGoals}
        redirectUrl={redirectUrl}
      />
    );
  } else if (isAccountTransaction(transaction)) {
    form = (
      <UpdateAccountTransactionForm
        transaction={transaction}
        fullyPostedTransaction={fullyPostedTransaction}
        transactionAccountingPeriod={transactionAccountingPeriod}
        accounts={accounts}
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
      <TransactionTypeProvider type={transaction.transactionType}>
        {form}
      </TransactionTypeProvider>
    </LocationProvider>
  );
};

export default UpdateTransactionForm;
