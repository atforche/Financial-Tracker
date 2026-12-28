"use client";

import type { Dispatch, JSX, RefObject, SetStateAction } from "react";
import {
  type RefundDestinationDraft,
  type RefundSourceDraft,
  buildDestinationAccountFilter,
  buildSourceAccountFilter,
  createEmptySource,
  validateDestination,
  validateSource,
} from "@/transactions/workspace/refund/helpers";
import { type Transaction, asRefundTransaction } from "@/transactions/types";
import type { AccountWithBalance } from "@/accounts/types";
import type { AccountingPeriod } from "@/accounting-periods/types";
import CollectionEditor from "@/framework/view/CollectionEditor";
import type { Dayjs } from "dayjs";
import type { FundGoalWithProgress } from "@/fund-goals/types";
import type { FundWithBalance } from "@/funds/types";
import SpendingTransactionDestinationFrame from "@/transactions/workspace/spending/SpendingTransactionDestinationFrame";
import SpendingTransactionSourceFrame from "@/transactions/workspace/spending/SpendingTransactionSourceFrame";
import TransactionForm from "@/transactions/workspace/TransactionForm";
import { getCurrencyTotal } from "@/framework/currencyHelpers";
import { updateUnassignedFundAmount } from "@/funds/assignmentPlanner/helpers";
import useFundBalancesOnDate from "@/funds/useFundBalancesOnDate";

/**
 * Represents the state of the refund transaction form.
 */
interface FormState {
  readonly success?: boolean;
  readonly transactionId?: string | null;
  readonly errorTitle?: string | null;
  readonly unmappedErrors?: string | null;
}

/**
 * Props for the RefundTransactionForm component.
 */
interface Props<RequestPayload> {
  readonly formRef: RefObject<HTMLDivElement | null>;
  readonly accounts: AccountWithBalance[];
  readonly funds: FundWithBalance[];
  readonly fundGoals: FundGoalWithProgress[];
  readonly accountingPeriods: AccountingPeriod[];
  readonly accountingPeriod: AccountingPeriod | null;
  readonly setAccountingPeriod?: Dispatch<
    SetStateAction<AccountingPeriod | null>
  > | null;
  readonly date: Dayjs | null;
  readonly setDate: Dispatch<SetStateAction<Dayjs | null>>;
  readonly defaultDate: Dayjs | null;
  readonly note: string;
  readonly setNote: Dispatch<SetStateAction<string>>;
  readonly sources: RefundSourceDraft[];
  readonly setSources: Dispatch<SetStateAction<RefundSourceDraft[]>>;
  readonly destination: RefundDestinationDraft;
  readonly setDestination: Dispatch<SetStateAction<RefundDestinationDraft>>;
  readonly submitLabel: string;
  readonly state: FormState;
  readonly pending: boolean;
  readonly request: RequestPayload | null;
  readonly preview?: Transaction | null;
  readonly isPreviewStale?: boolean;
  readonly onReset: () => void;
  readonly onSubmit: (request: RequestPayload) => void;
}

/**
 * Displays the shared refund transaction form layout used by create and update flows.
 */
const RefundTransactionForm = function <RequestPayload>({
  formRef,
  accounts,
  funds,
  fundGoals,
  accountingPeriods,
  accountingPeriod,
  setAccountingPeriod = null,
  date,
  setDate,
  defaultDate,
  note,
  setNote,
  sources,
  setSources,
  destination,
  setDestination,
  submitLabel,
  state,
  pending,
  request,
  preview = null,
  isPreviewStale = false,
  onReset,
  onSubmit,
}: Props<RequestPayload>): JSX.Element {
  const transactionPreview =
    preview === null ? null : asRefundTransaction(preview);
  const currentGoals = fundGoals.filter(
    (goal) => goal.accountingPeriod?.id === accountingPeriod?.id,
  );
  const fundBalancesOnDate = useFundBalancesOnDate(
    (date ?? defaultDate)?.format("YYYY-MM-DD") ?? null,
  );
  const unassigned = funds.find((fund) => fund.name === "Unassigned") ?? null;
  const total = getCurrencyTotal(sources.map((source) => source.amount));
  const updateSource = (
    index: number,
    recipe: (source: RefundSourceDraft) => RefundSourceDraft,
  ): void => {
    setSources((items) =>
      items.map((item, i) => (i === index ? recipe(item) : item)),
    );
  };

  return (
    <TransactionForm
      formRef={formRef}
      accountingPeriods={accountingPeriods}
      accountingPeriod={accountingPeriod}
      setAccountingPeriod={setAccountingPeriod}
      date={date}
      setDate={setDate}
      defaultDate={defaultDate}
      note={note}
      setNote={setNote}
      balancesUpdating={isPreviewStale}
      sourceContent={
        <CollectionEditor
          items={sources}
          label="Sources"
          setItems={setSources}
          createItem={createEmptySource}
          addLabel="Add another source"
          canDeleteItem={(_, __, items) => items.length > 1}
          renderItem={(source, index, controls) => (
            <SpendingTransactionDestinationFrame
              key={`refund-source-${index}`}
              index={index}
              accountBalanceEvent={
                transactionPreview?.sources[index]?.account ?? null
              }
              fundBalanceEvents={
                transactionPreview?.sources[index]?.fundAssignments
              }
              accounts={accounts}
              funds={funds}
              fundBalancesOnDate={fundBalancesOnDate}
              fundGoals={currentGoals}
              account={source.account}
              setAccount={(account) => {
                updateSource(index, (item) => ({
                  ...item,
                  account,
                  location: account === null ? item.location : null,
                }));
              }}
              location={source.location}
              setLocation={(location) => {
                updateSource(index, (item) => ({
                  ...item,
                  location,
                  account: location === null ? item.account : null,
                }));
              }}
              amount={source.amount}
              setAmount={(amount) => {
                updateSource(index, (item) => ({
                  ...item,
                  amount,
                  fundAssignments: updateUnassignedFundAmount(
                    unassigned,
                    amount,
                    item.fundAssignments,
                  ),
                }));
              }}
              fundAssignments={source.fundAssignments}
              setFundAssignments={(fundAssignments) => {
                updateSource(index, (item) => ({ ...item, fundAssignments }));
              }}
              filter={buildSourceAccountFilter(
                accounts,
                sources,
                index,
                destination,
              )}
              title="Source"
              accountCaption="Source Account"
              locationCaption="Source Location"
              entryCaption="Source"
              color={validateSource(source) ? "info" : "error"}
              autoFocus={controls.autoFocus}
              onRemove={sources.length > 1 ? controls.onRemove : null}
            />
          )}
        />
      }
      destinationContent={
        <SpendingTransactionSourceFrame
          accountBalanceEvent={transactionPreview?.destination.account ?? null}
          accounts={accounts}
          account={destination.account}
          setAccount={(account) => {
            setDestination({ account });
          }}
          amount={total}
          setAmount={null}
          accountFilter={buildDestinationAccountFilter(accounts, sources)}
          title="Destination"
          accountLabel="Destination Account"
          color={validateDestination(destination, sources) ? "info" : "error"}
        />
      }
      sourceAmount={total}
      destinationAmount={total}
      submitLabel={submitLabel}
      state={state}
      pending={pending}
      request={request}
      onReset={onReset}
      onSubmit={onSubmit}
    />
  );
};

export default RefundTransactionForm;
