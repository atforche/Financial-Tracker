"use client";

import type {
  AccountingPeriod,
  ExpectedIncomeSourcesByPeriod,
} from "@/accounting-periods/types";
import { type JSX, useState } from "react";
import type { Location, LocationFundSuggestion } from "@/locations/types";
import {
  getDefaultAccountingPeriod,
  getDefaultDate,
} from "@/transactions/workspace/helpers";
import type { AccountWithBalance } from "@/accounts/types";
import ConstrainedContent from "@/framework/view/ConstrainedContent";
import CreateAccountTransactionForm from "@/transactions/workspace/account/CreateAccountTransactionForm";
import CreateBalanceAdjustmentForm from "@/transactions/workspace/balance-adjustment/CreateBalanceAdjustmentForm";
import CreateFundTransactionForm from "@/transactions/workspace/fund/CreateFundTransactionForm";
import type { Dayjs } from "dayjs";
import type { FundGoalWithProgress } from "@/fund-goals/types";
import type { FundWithBalance } from "@/funds/types";
import { LocationProvider } from "@/locations/LocationProvider";
import PageLayout from "@/framework/view/PageLayout";
import type { RecurringChargeOccurrence } from "@/recurring-charges/types";
import SegmentedControl from "@/framework/view/SegmentedControl";
import type { TransactionDetails } from "@/transactions/workspace/TransactionForm";
import { useWriteAccess } from "@/framework/auth/ApplicationUserProvider";

/**
 * Props for the CreateTransactionForm component.
 */
interface CreateTransactionFormProps {
  readonly accountingPeriods: AccountingPeriod[];
  readonly accounts: AccountWithBalance[];
  readonly funds: FundWithBalance[];
  readonly fundGoals: FundGoalWithProgress[];
  readonly expectedIncomeSources: ExpectedIncomeSourcesByPeriod;
  readonly locations: Location[];
  readonly fundSuggestions: LocationFundSuggestion[];
  readonly redirectUrl: string;
  readonly linkedAccountingPeriodId: string | null;
  readonly linkedAccountId: string | null;
  readonly outstandingCharges: readonly RecurringChargeOccurrence[];

  /**
   * The date of a recurring charge being entered, if any.
   */
  readonly enteredCharge: RecurringChargeOccurrence | null;
}

/**
 * What a new transaction records: money moving, money moving between funds without leaving any account, or an account's
 * balance changing with no money moving at all.
 */
type TransactionKind = "account" | "fund" | "adjustment";

/**
 * Component that displays the form for creating a transaction.
 */
const CreateTransactionForm = function ({
  accountingPeriods,
  accounts,
  funds,
  fundGoals,
  expectedIncomeSources,
  locations,
  fundSuggestions,
  redirectUrl,
  linkedAccountingPeriodId,
  linkedAccountId,
  outstandingCharges,
  enteredCharge,
}: CreateTransactionFormProps): JSX.Element | null {
  const canWrite = useWriteAccess();
  const [kind, setKind] = useState<TransactionKind>("account");
  const initialAccountingPeriod =
    accountingPeriods.find(({ id }) => id === linkedAccountingPeriodId) ??
    getDefaultAccountingPeriod(accountingPeriods);
  const [accountingPeriod, setAccountingPeriod] =
    useState<AccountingPeriod | null>(initialAccountingPeriod);
  const [date, setDate] = useState<Dayjs | null>(null);
  const [note, setNote] = useState("");
  const details: TransactionDetails = {
    accountingPeriod,
    setAccountingPeriod,
    date,
    setDate,
    defaultDate: getDefaultDate(accountingPeriod, enteredCharge?.date ?? null),
    note,
    setNote,
    reset: (): void => {
      setAccountingPeriod(initialAccountingPeriod);
      setDate(null);
      setNote("");
    },
  };

  if (!canWrite) {
    return null;
  }

  return (
    <LocationProvider locations={locations}>
      <PageLayout>
        <ConstrainedContent maxWidth={1200}>
          <SegmentedControl<TransactionKind>
            label="What to record"
            value={kind}
            options={[
              { value: "account", label: "Move money" },
              { value: "fund", label: "Reassign funds" },
              { value: "adjustment", label: "Adjust balance" },
            ]}
            onChange={setKind}
          />
        </ConstrainedContent>
        {kind === "account" ? (
          <CreateAccountTransactionForm
            accountingPeriods={accountingPeriods}
            accounts={accounts}
            funds={funds}
            fundGoals={fundGoals}
            expectedIncomeSources={expectedIncomeSources}
            fundSuggestions={fundSuggestions}
            linkedAccountId={linkedAccountId}
            outstandingCharges={outstandingCharges}
            enteredCharge={enteredCharge}
            redirectUrl={redirectUrl}
            details={details}
          />
        ) : null}
        {kind === "fund" ? (
          <CreateFundTransactionForm
            accountingPeriods={accountingPeriods}
            funds={funds}
            redirectUrl={redirectUrl}
            details={details}
          />
        ) : null}
        {kind === "adjustment" ? (
          <CreateBalanceAdjustmentForm
            accountingPeriods={accountingPeriods}
            accounts={accounts}
            redirectUrl={redirectUrl}
            details={details}
          />
        ) : null}
      </PageLayout>
    </LocationProvider>
  );
};

export default CreateTransactionForm;
