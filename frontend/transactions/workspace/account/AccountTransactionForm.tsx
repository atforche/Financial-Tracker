"use client";

import type {
  AccountBalanceEventDraft,
  AccountWithBalance,
} from "@/accounts/types";
import {
  type AccountDestinationDraft,
  type AccountSourceDraft,
  buildDestinationAccountFilter,
  buildSourceAccountFilter,
  createEmptyDestination,
  validateDestination,
  validateSource,
} from "@/transactions/workspace/account/helpers";
import type { Dispatch, JSX, RefObject, SetStateAction } from "react";
import { type Transaction, asAccountTransaction } from "@/transactions/types";
import AccountTransactionDestinationFrame from "@/transactions/workspace/account/AccountTransactionDestinationFrame";
import AccountTransactionSourceFrame from "@/transactions/workspace/account/AccountTransactionSourceFrame";
import type { AccountingPeriod } from "@/accounting-periods/types";
import CollectionEditor from "@/framework/view/CollectionEditor";
import type { Dayjs } from "dayjs";
import TransactionForm from "@/transactions/workspace/TransactionForm";
import { getCurrencyTotal } from "@/framework/currencyHelpers";

/**
 * Represents the state of the account transaction form.
 */
interface TransactionFormState {
  readonly success?: boolean;
  readonly transactionId?: string | null;
  readonly errorTitle?: string | null;
  readonly unmappedErrors?: string | null;
}

/**
 * Props for the AccountTransactionForm component.
 */
interface AccountTransactionFormProps<RequestPayload> {
  readonly formRef: RefObject<HTMLDivElement | null>;
  readonly accounts: AccountWithBalance[];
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
  readonly source: AccountSourceDraft;
  readonly setSource: Dispatch<SetStateAction<AccountSourceDraft>>;
  readonly destinations: AccountDestinationDraft[];
  readonly setDestinations: Dispatch<SetStateAction<AccountDestinationDraft[]>>;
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
 * Displays the shared account transaction form layout used by create and update flows.
 */
const AccountTransactionForm = function <RequestPayload>({
  formRef,
  accounts,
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
}: AccountTransactionFormProps<RequestPayload>): JSX.Element {
  const transactionPreview =
    preview === null ? null : asAccountTransaction(preview);
  const updateDestination = function (
    index: number,
    recipe: (current: AccountDestinationDraft) => AccountDestinationDraft,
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

  const setSourceAccount = function (
    account: AccountBalanceEventDraft | null,
  ): void {
    setSource((currentSource) => ({
      ...currentSource,
      account,
      location: account === null ? currentSource.location : null,
    }));
  };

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
        <AccountTransactionSourceFrame
          accountBalanceEvent={transactionPreview?.source.account ?? null}
          color={sourceIsValid ? "info" : "error"}
          accounts={accounts}
          transaction={null}
          account={source.account}
          setAccount={setSourceAccount}
          location={source.location}
          setLocation={(location): void => {
            setSource((currentSource) => ({
              ...currentSource,
              location,
            }));
          }}
          accountFilter={buildSourceAccountFilter(accounts, destinations)}
          amount={destinationTotal}
          setAmount={null}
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
            <AccountTransactionDestinationFrame
              key={`account-destination-${index}`}
              color={
                validateDestination(destination, source.account)
                  ? "info"
                  : "error"
              }
              index={index}
              accountBalanceEvent={
                transactionPreview?.destinations[index]?.account ?? null
              }
              accounts={accounts}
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
                }));
              }}
              accountFilter={buildDestinationAccountFilter(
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
      sourceAmount={destinationTotal}
      destinationAmount={destinationTotal}
      submitLabel={submitLabel}
      state={state}
      pending={pending}
      request={request}
      onReset={onReset}
      onSubmit={onSubmit}
    />
  );
};

export default AccountTransactionForm;
