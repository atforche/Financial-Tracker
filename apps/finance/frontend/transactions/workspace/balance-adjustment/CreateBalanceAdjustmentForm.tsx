"use client";

import type {
  AccountBalanceEventDraft,
  AccountWithBalance,
} from "@/accounts/types";
import { type JSX, useState } from "react";
import {
  buildCreateRequest,
  getChange,
} from "@/transactions/workspace/balance-adjustment/helpers";
import type { AccountingPeriod } from "@/accounting-periods/types";
import BalanceAdjustmentForm from "@/transactions/workspace/balance-adjustment/BalanceAdjustmentForm";
import type { CreateTransactionRequest } from "@/transactions/types";
import type { TransactionDetails } from "@/transactions/workspace/TransactionForm";
import { getDefaultDate } from "@/transactions/workspace/helpers";
import { useCreateTransactionEditor } from "@/transactions/workspace/useTransactionEditor";
import usePostedBalance from "@/transactions/workspace/balance-adjustment/usePostedBalance";

/**
 * Props for the CreateBalanceAdjustmentForm component.
 */
interface CreateBalanceAdjustmentFormProps {
  readonly accountingPeriods: AccountingPeriod[];
  readonly accounts: AccountWithBalance[];
  readonly redirectUrl: string;
  readonly details: TransactionDetails;
}

/**
 * Displays the dedicated create form for balance adjustments.
 */
const CreateBalanceAdjustmentForm = function ({
  accountingPeriods,
  accounts,
  redirectUrl,
  details,
}: CreateBalanceAdjustmentFormProps): JSX.Element {
  const [account, setAccount] = useState<AccountBalanceEventDraft | null>(null);
  const [institutionBalance, setInstitutionBalance] = useState<number | null>(
    null,
  );
  const accountId = account?.accountId ?? null;
  const date =
    (details.date ?? getDefaultDate(details.accountingPeriod))?.format(
      "YYYY-MM-DD",
    ) ?? null;
  const { balance: postedBalance, failed: postedBalanceFailed } =
    usePostedBalance(accountId, date);
  const change = getChange(institutionBalance, postedBalance);
  const formProps = useCreateTransactionEditor({
    accountingPeriods,
    details,
    redirectUrl,
    resetDraft: (): void => {
      setAccount(null);
      setInstitutionBalance(null);
    },
    buildRequest: (accountingPeriod, requestDate, defaultDate, note) =>
      buildCreateRequest(
        accountingPeriod,
        requestDate,
        defaultDate,
        note,
        accountId,
        change,
      ),
  });

  return (
    <BalanceAdjustmentForm<CreateTransactionRequest>
      {...formProps}
      accounts={accounts}
      account={account}
      setAccount={setAccount}
      institutionBalance={institutionBalance}
      setInstitutionBalance={setInstitutionBalance}
      postedBalance={postedBalance}
      postedBalanceFailed={postedBalanceFailed}
      change={change}
    />
  );
};

export default CreateBalanceAdjustmentForm;
