"use client";

import type {
  AccountingPeriod,
  ExpectedIncomeSourcesByPeriod,
} from "@/accounting-periods/types";
import { type JSX, useState } from "react";
import {
  buildCreateRequest,
  createEmptyAccountTransaction,
  resolveAccountTransaction,
} from "@/transactions/workspace/account/helpers";
import AccountTransactionForm from "@/transactions/workspace/account/AccountTransactionForm";
import type { AccountWithBalance } from "@/accounts/types";
import type { CreateTransactionRequest } from "@/transactions/types";
import type { FundGoalWithProgress } from "@/fund-goals/types";
import type { FundWithBalance } from "@/funds/types";
import type { LocationFundSuggestion } from "@/locations/types";
import type { TransactionDetails } from "@/transactions/workspace/TransactionForm";
import { useCreateTransactionEditor } from "@/transactions/workspace/useTransactionEditor";

/**
 * Props for the CreateAccountTransactionForm component.
 */
interface CreateAccountTransactionFormProps {
  readonly accountingPeriods: AccountingPeriod[];
  readonly accounts: AccountWithBalance[];
  readonly funds: FundWithBalance[];
  readonly fundGoals: FundGoalWithProgress[];
  readonly expectedIncomeSources: ExpectedIncomeSourcesByPeriod;
  readonly fundSuggestions: LocationFundSuggestion[];
  readonly redirectUrl: string;
  readonly details: TransactionDetails;
}

/**
 * Displays the form for recording money moving between accounts and locations.
 */
const CreateAccountTransactionForm = function ({
  accountingPeriods,
  accounts,
  funds,
  fundGoals,
  expectedIncomeSources,
  fundSuggestions,
  redirectUrl,
  details,
}: CreateAccountTransactionFormProps): JSX.Element {
  const [draft, setDraft] = useState(createEmptyAccountTransaction);
  const periodIncomeSources =
    expectedIncomeSources[details.accountingPeriod?.id ?? ""] ?? [];
  const resolved = resolveAccountTransaction(draft, {
    expectedIncomeSources: periodIncomeSources,
    funds,
    fundSuggestions,
    accountingPeriod: details.accountingPeriod,
  });
  const formProps = useCreateTransactionEditor({
    accountingPeriods,
    details,
    redirectUrl,
    resetDraft: (): void => {
      setDraft(createEmptyAccountTransaction());
    },
    buildRequest: (accountingPeriod, date, defaultDate, note) =>
      buildCreateRequest(
        draft,
        resolved,
        accountingPeriod,
        date ?? defaultDate,
        note,
      ),
  });

  return (
    <AccountTransactionForm<CreateTransactionRequest>
      {...formProps}
      accounts={accounts}
      funds={funds}
      fundGoals={fundGoals}
      expectedIncomeSources={periodIncomeSources}
      draft={draft}
      setDraft={setDraft}
      resolved={resolved}
    />
  );
};

export default CreateAccountTransactionForm;
