"use client";

import type {
  AccountTransaction,
  Transaction,
  UpdateTransactionRequest,
} from "@/transactions/types";
import type {
  AccountingPeriod,
  ExpectedIncomeSourcesByPeriod,
} from "@/accounting-periods/types";
import { type JSX, useState } from "react";
import {
  buildUpdateRequest,
  createAccountTransactionDraft,
  getPlannedFundAssignments,
  resolveAccountTransaction,
} from "@/transactions/workspace/account/helpers";
import AccountTransactionForm from "@/transactions/workspace/account/AccountTransactionForm";
import type { AccountWithBalance } from "@/accounts/types";
import type { FundGoalWithProgress } from "@/fund-goals/types";
import type { FundWithBalance } from "@/funds/types";
import { getUnassignedFund } from "@/funds/helpers";
import { useUpdateTransactionEditor } from "@/transactions/workspace/useTransactionEditor";

/**
 * Props for the UpdateAccountTransactionForm component.
 */
interface UpdateAccountTransactionFormProps {
  readonly transaction: AccountTransaction;
  readonly fullyPostedTransaction: Transaction;
  readonly transactionAccountingPeriod: AccountingPeriod;
  readonly accounts: AccountWithBalance[];
  readonly funds: FundWithBalance[];
  readonly fundGoals: FundGoalWithProgress[];
  readonly expectedIncomeSources: ExpectedIncomeSourcesByPeriod;
  readonly redirectUrl: string;
}

/**
 * Displays the form for changing a saved account transaction, which can turn it into a different type of transaction.
 */
const UpdateAccountTransactionForm = function ({
  transaction,
  fullyPostedTransaction,
  transactionAccountingPeriod,
  accounts,
  funds,
  fundGoals,
  expectedIncomeSources,
  redirectUrl,
}: UpdateAccountTransactionFormProps): JSX.Element {
  const [draft, setDraft] = useState(() =>
    createAccountTransactionDraft(transaction),
  );
  const periodIncomeSources =
    expectedIncomeSources[transactionAccountingPeriod.id] ?? [];
  const resolved = resolveAccountTransaction(draft, {
    expectedIncomeSources: periodIncomeSources,
    savedExpectedIncomeSourceId: transaction.expectedIncomeSourceId,
    unassignedFund: getUnassignedFund(funds),
  });
  const formProps = useUpdateTransactionEditor({
    transaction,
    savedPreview: fullyPostedTransaction,
    transactionAccountingPeriod,
    redirectUrl,
    resetDraft: (): void => {
      setDraft(createAccountTransactionDraft(transaction));
    },
    buildRequest: (_, date, note) =>
      buildUpdateRequest(draft, resolved, date, note),
  });

  return (
    <AccountTransactionForm<UpdateTransactionRequest>
      {...formProps}
      accounts={accounts}
      funds={funds}
      fundGoals={fundGoals}
      expectedIncomeSources={periodIncomeSources}
      draft={draft}
      setDraft={setDraft}
      resolved={resolved}
      replacedFundAssignments={getPlannedFundAssignments(transaction)}
    />
  );
};

export default UpdateAccountTransactionForm;
