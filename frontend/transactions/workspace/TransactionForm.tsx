"use client";

import { Button, Stack } from "@mui/material";
import {
  type Dispatch,
  type JSX,
  type ReactNode,
  type RefObject,
  type SetStateAction,
  startTransition,
  useState,
} from "react";
import {
  validateDetails,
  validateSummary,
} from "@/transactions/workspace/helpers";
import type { AccountingPeriod } from "@/accounting-periods/types";
import BalancesUpdatingContext from "@/framework/view/BalancesUpdatingContext";
import ConstrainedContent from "@/framework/view/ConstrainedContent";
import type { Dayjs } from "dayjs";
import ErrorAlert from "@/framework/alerts/ErrorAlert";
import TransactionDetailsFrame from "@/transactions/workspace/TransactionDetailsFrame";
import TransactionSection from "@/transactions/workspace/TransactionSection";
import TransactionSourceDestinationLayout from "@/transactions/workspace/TransactionSourceDestinationLayout";
import TransactionSourceDestinationSummary from "@/transactions/workspace/TransactionSourceDestinationSummary";

/**
 * Represents the shared status displayed by transaction create/update forms.
 */
interface TransactionFormState {
  readonly success?: boolean;
  readonly transactionId?: string | null;
  readonly errorTitle?: string | null;
  readonly unmappedErrors?: string | null;
}

/**
 * Represents the shared details used by transaction create/update forms.
 */
interface TransactionDetails {
  readonly accountingPeriod: AccountingPeriod | null;
  readonly setAccountingPeriod: Dispatch<
    SetStateAction<AccountingPeriod | null>
  >;
  readonly date: Dayjs | null;
  readonly setDate: Dispatch<SetStateAction<Dayjs | null>>;

  /**
   * The date to use while the user hasn't chosen one.
   */
  readonly defaultDate: Dayjs | null;
  readonly note: string;
  readonly setNote: Dispatch<SetStateAction<string>>;
  readonly reset: () => void;
}

/**
 * Props for the TransactionForm component.
 */
interface TransactionFormProps<RequestPayload> {
  readonly readOnly?: boolean;
  readonly formRef?: RefObject<HTMLDivElement | null>;
  readonly accountingPeriods?: AccountingPeriod[];
  readonly accountingPeriod: AccountingPeriod | null;
  readonly setAccountingPeriod?: Dispatch<
    SetStateAction<AccountingPeriod | null>
  > | null;
  readonly date: Dayjs | null;
  readonly setDate?: Dispatch<SetStateAction<Dayjs | null>> | null;
  readonly defaultDate: Dayjs | null;
  readonly note: string;
  readonly setNote?: Dispatch<SetStateAction<string>> | null;
  readonly headerContent?: ReactNode;

  /**
   * Replaces the source and destination layout for transactions that have neither.
   */
  readonly content?: ReactNode;
  readonly sourceContent?: ReactNode;
  readonly destinationContent?: ReactNode;
  readonly sourceAmount?: number | null;
  readonly destinationAmount?: number;
  readonly destinationCount?: number;
  readonly showSummary?: boolean;
  readonly actionsContent?: ReactNode;
  readonly submitLabel?: string;
  readonly state?: TransactionFormState;
  readonly pending?: boolean;
  readonly request?: RequestPayload | null;

  /**
   * Whether the balances shown are from before the latest edit.
   */
  readonly balancesUpdating?: boolean;
  readonly onReset?: (() => void) | null;
  readonly onSubmit?: ((request: RequestPayload) => void) | null;
}

const emptyAccountingPeriods: AccountingPeriod[] = [];
const defaultState: TransactionFormState = {};
const emptyFrame = <Stack />;

/**
 * Displays the shared outer layout used by transaction create, update, and read-only flows.
 */
const TransactionForm = function <RequestPayload>({
  readOnly = false,
  formRef,
  accountingPeriods = emptyAccountingPeriods,
  accountingPeriod,
  setAccountingPeriod = null,
  date,
  setDate = null,
  defaultDate,
  note,
  setNote = null,
  headerContent,
  content,
  sourceContent,
  destinationContent,
  sourceAmount,
  destinationAmount,
  destinationCount = 0,
  showSummary = false,
  actionsContent = null,
  submitLabel = "Submit",
  state = defaultState,
  pending = false,
  request = null,
  balancesUpdating = false,
  onReset = null,
  onSubmit = null,
}: TransactionFormProps<RequestPayload>): JSX.Element {
  // Stays set while a note is edited, so clearing the text does not remove the field under the user
  const [isNoteOpen, setIsNoteOpen] = useState(false);
  const detailsAreValid = readOnly
    ? true
    : validateDetails(accountingPeriod, date, defaultDate);

  const summaryIsComplete = validateSummary(
    sourceAmount,
    destinationAmount ?? 0,
    destinationCount,
  );

  return (
    <Stack ref={formRef} spacing={3}>
      <ConstrainedContent maxWidth={1800}>
        <Stack spacing={3}>
          <TransactionDetailsFrame
            accountingPeriods={accountingPeriods}
            accountingPeriod={accountingPeriod}
            setAccountingPeriod={readOnly ? null : setAccountingPeriod}
            date={date ?? defaultDate}
            setDate={readOnly ? null : setDate}
            note={note}
            setNote={
              readOnly || setNote === null
                ? null
                : (nextNote): void => {
                    setIsNoteOpen(true);
                    setNote(nextNote);
                  }
            }
            isNoteOpen={isNoteOpen}
            onAddNote={() => {
              setIsNoteOpen(true);
            }}
            headerContent={headerContent}
            color={detailsAreValid ? "info" : "error"}
          />
          <BalancesUpdatingContext.Provider value={balancesUpdating}>
            {content === undefined ? (
              <TransactionSourceDestinationLayout
                sourceFrame={sourceContent ?? emptyFrame}
                destinationFrames={destinationContent ?? emptyFrame}
              />
            ) : (
              content
            )}
          </BalancesUpdatingContext.Provider>
          {showSummary && typeof destinationAmount === "number" ? (
            <ConstrainedContent maxWidth={1200}>
              <TransactionSection
                title="Summary"
                incomplete={!readOnly && !summaryIsComplete}
              >
                <TransactionSourceDestinationSummary
                  sourceAmount={sourceAmount ?? 0}
                  destinationAmount={destinationAmount}
                />
              </TransactionSection>
            </ConstrainedContent>
          ) : null}
          {!readOnly ? (
            <>
              <ErrorAlert
                errorMessage={state.errorTitle ?? null}
                unmappedErrors={state.unmappedErrors ?? null}
              />
              <Stack
                direction={{ xs: "column", sm: "row" }}
                spacing={1.5}
                justifyContent="flex-end"
              >
                {actionsContent}
                <Button
                  variant="outlined"
                  onClick={() => {
                    setIsNoteOpen(false);
                    onReset?.();
                  }}
                >
                  Reset
                </Button>
                <Button
                  variant="contained"
                  loading={pending}
                  disabled={request === null || onSubmit === null}
                  onClick={(): void => {
                    if (request === null || onSubmit === null) {
                      return;
                    }
                    startTransition(() => {
                      onSubmit(request);
                    });
                  }}
                >
                  {submitLabel}
                </Button>
              </Stack>
            </>
          ) : null}
        </Stack>
      </ConstrainedContent>
    </Stack>
  );
};

export type { TransactionDetails };
export default TransactionForm;
