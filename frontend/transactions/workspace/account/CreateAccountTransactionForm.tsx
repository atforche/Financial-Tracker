"use client";

import {
  type AccountTransactionDraft,
  buildCreateRequest,
  resolveAccountTransaction,
} from "@/transactions/workspace/account/helpers";
import type {
  AccountingPeriod,
  ExpectedIncomeSourcesByPeriod,
} from "@/accounting-periods/types";
import { type JSX, useState } from "react";
import {
  type RepeatedTransaction,
  createInitialDraft,
  isSamePlace,
} from "@/transactions/workspace/account/lastTimeHelpers";
import AccountTransactionForm from "@/transactions/workspace/account/AccountTransactionForm";
import type { AccountWithBalance } from "@/accounts/types";
import type { CreateTransactionRequest } from "@/transactions/types";
import type { FundGoalWithProgress } from "@/fund-goals/types";
import type { FundWithBalance } from "@/funds/types";
import type { LocationFundSuggestion } from "@/locations/types";
import type { TransactionDetails } from "@/transactions/workspace/TransactionForm";
import { useCreateTransactionEditor } from "@/transactions/workspace/useTransactionEditor";
import useLastTime from "@/transactions/workspace/account/useLastTime";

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
  readonly linkedAccountId: string | null;
  readonly repeated: RepeatedTransaction | null;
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
  linkedAccountId,
  repeated,
  redirectUrl,
  details,
}: CreateAccountTransactionFormProps): JSX.Element {
  const createDraft = (): AccountTransactionDraft =>
    createInitialDraft(
      accounts.find(({ id }) => id === linkedAccountId) ?? null,
      repeated,
    );
  const [draft, setDraft] = useState(createDraft);
  const lastTime = useLastTime(draft, details.accountingPeriod);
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
      setDraft(createDraft());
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
      lastTime={lastTime}
      repeatedWithoutAmount={
        repeated === null ||
        repeated.keepsAmount ||
        !isSamePlace(draft, repeated.transaction)
          ? null
          : repeated.transaction
      }
    />
  );
};

export default CreateAccountTransactionForm;
