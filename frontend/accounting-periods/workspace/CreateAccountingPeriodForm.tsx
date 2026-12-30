"use client";

import type {
  AccountingPeriod,
  CreateAccountingPeriodRequest,
} from "@/accounting-periods/types";
import { Alert, Stack, Typography } from "@mui/material";
import {
  type JSX,
  startTransition,
  useActionState,
  useEffect,
  useState,
} from "react";
import {
  accountingPeriodMonthOptions,
  getNextAccountingPeriod,
} from "@/accounting-periods/helpers";
import { ComboBoxEntryField } from "@/framework/forms/ComboBoxEntryField";
import ErrorAlert from "@/framework/alerts/ErrorAlert";
import FormDialog from "@/framework/dialog/FormDialog";
import IntegerEntryField from "@/framework/forms/IntegerEntryField";
import createAccountingPeriod from "@/accounting-periods/workspace/createAccountingPeriod";
import { useRouter } from "next/navigation";

/**
 * Props for the CreateAccountingPeriodForm component.
 */
interface CreateAccountingPeriodFormProps {
  readonly latestAccountingPeriod: AccountingPeriod | null;
  readonly onClose: () => void;
  readonly redirectUrl: string;
}

/**
 * Displays the form for creating an accounting period.
 */
const CreateAccountingPeriodForm = function ({
  latestAccountingPeriod,
  onClose,
  redirectUrl,
}: CreateAccountingPeriodFormProps): JSX.Element {
  const router = useRouter();
  const [year, setYear] = useState<number | null>(null);
  const [month, setMonth] = useState<number | null>(null);
  const [state, action, pending] = useActionState(createAccountingPeriod, {});
  const selectedMonthOption =
    accountingPeriodMonthOptions.find((option) => option.value === month) ??
    null;

  useEffect(() => {
    if (state.success === true) {
      onClose();
      router.replace(redirectUrl, { scroll: false });
    }
  }, [onClose, redirectUrl, router, state.success]);

  const nextPeriod =
    latestAccountingPeriod === null
      ? null
      : getNextAccountingPeriod(latestAccountingPeriod);
  const request: CreateAccountingPeriodRequest | null =
    nextPeriod === null
      ? year !== null && month !== null
        ? { year, month }
        : null
      : { year: nextPeriod.year, month: nextPeriod.month };
  const title =
    nextPeriod === null
      ? "Create First Accounting Period"
      : "Create Next Accounting Period";

  return (
    <FormDialog
      open
      title={title}
      onClose={onClose}
      pending={pending}
      submitLabel="Create Period"
      onSubmit={() => {
        if (request !== null) {
          startTransition(() => {
            action({ request, redirectUrl });
          });
        }
      }}
      canSubmit={request !== null}
    >
      <Stack spacing={2}>
        {nextPeriod === null ? (
          <Alert severity="info">
            You are currently in onboarding mode. Adding an accounting period
            will start regular data tracking. You will be unable to modify your
            onboarded accounts and funds once you proceed.
          </Alert>
        ) : null}
        {nextPeriod === null ? (
          <>
            <IntegerEntryField
              label="Year"
              value={year}
              setValue={setYear}
              errorMessage={state.yearErrors ?? null}
            />
            <ComboBoxEntryField<number>
              label="Month"
              options={accountingPeriodMonthOptions}
              value={selectedMonthOption}
              setValue={(value) => {
                setMonth(value?.value ?? null);
              }}
              errorMessage={state.monthErrors ?? null}
            />
          </>
        ) : (
          <Typography>
            Create the next accounting period, {nextPeriod.name}?
          </Typography>
        )}
        <ErrorAlert
          errorMessage={state.errorTitle ?? null}
          unmappedErrors={state.unmappedErrors ?? null}
        />
      </Stack>
    </FormDialog>
  );
};

export default CreateAccountingPeriodForm;
