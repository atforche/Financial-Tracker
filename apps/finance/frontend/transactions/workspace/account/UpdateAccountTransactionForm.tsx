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
import dayjs, { type Dayjs } from "dayjs";
import AccountTransactionForm from "@/transactions/workspace/account/AccountTransactionForm";
import type { AccountWithBalance } from "@/accounts/types";
import type { FundGoalWithProgress } from "@/fund-goals/types";
import type { FundWithBalance } from "@/funds/types";
import type { RecurringChargeOccurrence } from "@/recurring-charges/types";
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
  readonly outstandingCharges: readonly RecurringChargeOccurrence[];

  /**
   * The recurring charge that the transaction already pays, if any.
   */
  readonly savedCharge: RecurringChargeOccurrence | null;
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
  outstandingCharges,
  savedCharge,
  redirectUrl,
}: UpdateAccountTransactionFormProps): JSX.Element {
  const [draft, setDraft] = useState(() =>
    createAccountTransactionDraft(transaction),
  );
  const [date, setDate] = useState<Dayjs | null>(dayjs(transaction.date));
  const periodIncomeSources =
    expectedIncomeSources[transactionAccountingPeriod.id] ?? [];
  const resolved = resolveAccountTransaction(draft, {
    expectedIncomeSources: periodIncomeSources,
    savedExpectedIncomeSourceId: transaction.expectedIncomeSourceId,
    funds,
    outstandingCharges,
    savedPayment:
      savedCharge === null
        ? null
        : {
            occurrence: savedCharge,
            partyIds: transaction.destinations.map(
              ({ account, location }) =>
                account?.account.id ?? location?.id ?? "",
            ),
          },
    paidDate: date,
  });
  const formProps = useUpdateTransactionEditor({
    transaction,
    savedPreview: fullyPostedTransaction,
    transactionAccountingPeriod,
    dateState: { date, setDate },
    redirectUrl,
    resetDraft: (): void => {
      setDraft(createAccountTransactionDraft(transaction));
    },
    buildRequest: (_, enteredDate, note) =>
      buildUpdateRequest(draft, resolved, enteredDate, note),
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
