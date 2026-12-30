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
import AccountTransactionForm from "@/transactions/workspace/account/AccountTransactionForm";
import type { AccountWithBalance } from "@/accounts/types";
import type { CreateTransactionRequest } from "@/transactions/types";
import type { FundGoalWithProgress } from "@/fund-goals/types";
import type { FundWithBalance } from "@/funds/types";
import type { LocationFundSuggestion } from "@/locations/types";
import type { RecurringChargeOccurrence } from "@/recurring-charges/types";
import type { TransactionDetails } from "@/transactions/workspace/TransactionForm";
import { createInitialDraft } from "@/transactions/workspace/account/lastTimeHelpers";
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
  readonly outstandingCharges: readonly RecurringChargeOccurrence[];

  /**
   * The date of a recurring charge being entered, if any.
   */
  readonly enteredCharge: RecurringChargeOccurrence | null;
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
  outstandingCharges,
  enteredCharge,
  redirectUrl,
  details,
}: CreateAccountTransactionFormProps): JSX.Element {
  const createDraft = (): AccountTransactionDraft =>
    createInitialDraft(accounts, linkedAccountId, enteredCharge);
  const [draft, setDraft] = useState(createDraft);
  const lastTime = useLastTime(draft, details.accountingPeriod);
  const periodIncomeSources =
    expectedIncomeSources[details.accountingPeriod?.id ?? ""] ?? [];
  const resolved = resolveAccountTransaction(draft, {
    expectedIncomeSources: periodIncomeSources,
    funds,
    fundSuggestions,
    accountingPeriod: details.accountingPeriod,
    outstandingCharges,
    paidDate: details.date ?? details.defaultDate,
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
    />
  );
};

export default CreateAccountTransactionForm;
