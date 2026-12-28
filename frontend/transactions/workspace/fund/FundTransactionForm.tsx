"use client";

import type { Dispatch, JSX, RefObject, SetStateAction } from "react";
import {
  type FundDestinationDraft,
  type FundSourceDraft,
  buildDestinationFundFilter,
  buildSourceFundFilter,
  createEmptyDestination,
  validateDestination,
  validateSource,
} from "@/transactions/workspace/fund/helpers";
import { type Transaction, asFundTransaction } from "@/transactions/types";
import type { AccountingPeriod } from "@/accounting-periods/types";
import CollectionEditor from "@/framework/view/CollectionEditor";
import type { Dayjs } from "dayjs";
import FundTransactionDestinationFrame from "@/transactions/workspace/fund/FundTransactionDestinationFrame";
import FundTransactionSourceFrame from "@/transactions/workspace/fund/FundTransactionSourceFrame";
import type { FundWithBalance } from "@/funds/types";
import TransactionForm from "@/transactions/workspace/TransactionForm";
import { getCurrencyTotal } from "@/framework/currencyHelpers";

/**
 * Represents the state of the fund transaction form.
 */
interface TransactionFormState {
  readonly success?: boolean;
  readonly transactionId?: string | null;
  readonly errorTitle?: string | null;
  readonly unmappedErrors?: string | null;
}

/**
 * Props for the FundTransactionForm component.
 */
interface FundTransactionFormProps<RequestPayload> {
  readonly formRef: RefObject<HTMLDivElement | null>;
  readonly funds: FundWithBalance[];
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
  readonly source: FundSourceDraft;
  readonly setSource: Dispatch<SetStateAction<FundSourceDraft>>;
  readonly destinations: FundDestinationDraft[];
  readonly setDestinations: Dispatch<SetStateAction<FundDestinationDraft[]>>;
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
 * Displays the shared fund transaction form layout used by create and update flows.
 */
const FundTransactionForm = function <RequestPayload>({
  formRef,
  funds,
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
}: FundTransactionFormProps<RequestPayload>): JSX.Element {
  const transactionPreview =
    preview === null ? null : asFundTransaction(preview);
  const updateDestination = function (
    index: number,
    recipe: (current: FundDestinationDraft) => FundDestinationDraft,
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
        <FundTransactionSourceFrame
          fundBalanceEvent={transactionPreview?.source.fund ?? null}
          color={sourceIsValid ? "info" : "error"}
          funds={funds}
          fund={source.fund}
          setFund={(fund): void => {
            setSource((currentSource) => ({
              ...currentSource,
              fund,
            }));
          }}
          filter={buildSourceFundFilter(destinations)}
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
            <FundTransactionDestinationFrame
              key={`fund-destination-${index}`}
              color={
                validateDestination(destination, source.fund) ? "info" : "error"
              }
              index={index}
              fundBalanceEvent={
                transactionPreview?.destinations[index]?.fund ?? null
              }
              funds={funds}
              fund={destination.fund}
              setFund={(fund): void => {
                updateDestination(index, (currentDestination) => ({
                  ...currentDestination,
                  fund,
                }));
              }}
              amount={destination.amount}
              setAmount={(nextAmount: number | null): void => {
                updateDestination(index, (currentDestination) => ({
                  ...currentDestination,
                  amount: nextAmount,
                }));
              }}
              filter={buildDestinationFundFilter(
                destinations,
                index,
                source.fund,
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

export default FundTransactionForm;
