"use client";

import type {
  AccountBalanceEventDraft,
  AccountWithBalance,
} from "@/accounts/types";
import type { Dispatch, JSX, RefObject, SetStateAction } from "react";
import {
  type SpendingDestinationDraft,
  type SpendingSourceDraft,
  buildDestinationAccountFilter,
  buildSourceAccountFilter,
  createEmptyDestination,
  validateDestination,
  validateFundAssignments,
  validateSource,
} from "@/transactions/workspace/spending/helpers";
import { type Transaction, asSpendingTransaction } from "@/transactions/types";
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
 * Represents the state of the spending transaction form.
 */
interface TransactionFormState {
  readonly success?: boolean;
  readonly transactionId?: string | null;
  readonly errorTitle?: string | null;
  readonly unmappedErrors?: string | null;
}

/**
 * Props for the SpendingTransactionForm component.
 */
interface SpendingTransactionFormProps<RequestPayload> {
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
  readonly source: SpendingSourceDraft;
  readonly setSource: Dispatch<SetStateAction<SpendingSourceDraft>>;
  readonly destinations: SpendingDestinationDraft[];
  readonly setDestinations: Dispatch<
    SetStateAction<SpendingDestinationDraft[]>
  >;
  readonly submitLabel: string;
  readonly state: TransactionFormState;
  readonly pending: boolean;
  readonly request: RequestPayload | null;
  readonly preview?: Transaction | null;
  readonly isPreviewStale?: boolean;
  readonly onReset: () => void;
  readonly onSubmit: (request: RequestPayload) => void;
}

/**
 * Displays the shared spending transaction form layout used by create and update flows.
 */
const SpendingTransactionForm = function <RequestPayload>({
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
  source,
  setSource,
  destinations,
  setDestinations,
  submitLabel,
  state,
  pending,
  request,
  preview = null,
  isPreviewStale = false,
  onReset,
  onSubmit,
}: SpendingTransactionFormProps<RequestPayload>): JSX.Element {
  const transactionPreview =
    preview === null ? null : asSpendingTransaction(preview);
  const fundBalancesOnDate = useFundBalancesOnDate(
    (date ?? defaultDate)?.format("YYYY-MM-DD") ?? null,
  );
  const unassignedFund =
    funds.find((fund) => fund.name === "Unassigned") ?? null;
  const currentFundGoals = fundGoals.filter(
    (fundGoal) => fundGoal.accountingPeriod?.id === accountingPeriod?.id,
  );

  const updateDestination = function (
    index: number,
    recipe: (current: SpendingDestinationDraft) => SpendingDestinationDraft,
  ): void {
    setDestinations((currentDestinations) =>
      currentDestinations.map((currentDestination, currentIndex) =>
        currentIndex === index
          ? recipe(currentDestination)
          : currentDestination,
      ),
    );
  };

  const destinationTotal = getCurrencyTotal(
    destinations.map((destination) => destination.amount),
  );

  const setDestinationAccount = function (
    index: number,
    account: AccountBalanceEventDraft | null,
  ): void {
    updateDestination(index, (currentDestination) => ({
      ...currentDestination,
      account,
      location: account === null ? currentDestination.location : null,
    }));
  };

  const sourceIsValid = validateSource(source);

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
        <SpendingTransactionSourceFrame
          accountBalanceEvent={transactionPreview?.source.account ?? null}
          color={sourceIsValid ? "info" : "error"}
          accounts={accounts}
          transaction={null}
          account={source.account}
          setAccount={(account): void => {
            setSource((currentSource) => ({
              ...currentSource,
              account,
            }));
          }}
          amount={destinationTotal}
          setAmount={null}
          accountFilter={buildSourceAccountFilter(accounts, destinations)}
        />
      }
      destinationContent={
        <CollectionEditor
          items={destinations}
          label="Destinations"
          setItems={setDestinations}
          createItem={createEmptyDestination}
          addLabel="Add another destination"
          canDeleteItem={(_, __, items) => items.length > 1}
          renderItem={(destination, index, controls) => (
            <SpendingTransactionDestinationFrame
              key={`spending-destination-${index}`}
              color={
                validateDestination(destination, source.account)
                  ? "info"
                  : "error"
              }
              fundAssignmentsValid={validateFundAssignments(destination)}
              index={index}
              accountBalanceEvent={
                transactionPreview?.destinations[index]?.account ?? null
              }
              fundBalanceEvents={
                transactionPreview?.destinations[index]?.fundAssignments
              }
              accounts={accounts}
              funds={funds}
              fundBalancesOnDate={fundBalancesOnDate}
              fundGoals={currentFundGoals}
              transaction={null}
              account={destination.account}
              setAccount={(account): void => {
                setDestinationAccount(index, account);
              }}
              location={destination.location}
              setLocation={(location): void => {
                updateDestination(index, (currentDestination) => ({
                  ...currentDestination,
                  location,
                }));
              }}
              amount={destination.amount}
              setAmount={(nextAmount): void => {
                updateDestination(index, (currentDestination) => ({
                  ...currentDestination,
                  amount: nextAmount,
                  fundAssignments: updateUnassignedFundAmount(
                    unassignedFund,
                    nextAmount,
                    currentDestination.fundAssignments,
                  ),
                }));
              }}
              fundAssignments={destination.fundAssignments}
              setFundAssignments={(fundAssignments): void => {
                updateDestination(index, (currentDestination) => ({
                  ...currentDestination,
                  fundAssignments,
                }));
              }}
              filter={buildDestinationAccountFilter(
                accounts,
                destinations,
                index,
                source.account,
              )}
              autoFocus={controls.autoFocus}
              onRemove={destinations.length > 1 ? controls.onRemove : null}
            />
          )}
        />
      }
      showSummary={false}
      submitLabel={submitLabel}
      state={state}
      pending={pending}
      request={request}
      onReset={onReset}
      onSubmit={onSubmit}
    />
  );
};

export default SpendingTransactionForm;
