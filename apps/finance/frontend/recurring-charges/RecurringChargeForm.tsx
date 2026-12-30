"use client";

import type { Account, AccountWithBalance } from "@/accounts/types";
import { Box, Checkbox, FormControlLabel, Stack } from "@mui/material";
import {
  IntervalUnit,
  type RecurringCharge,
  type RecurringChargeSuggestion,
} from "@/recurring-charges/types";
import {
  type JSX,
  startTransition,
  useActionState,
  useEffect,
  useEffectEvent,
  useState,
} from "react";
import { type Location, toLocationInput } from "@/locations/types";
import RecurringChargeDestinationFrame, {
  type RecurringChargeDestinationDraft,
} from "@/recurring-charges/RecurringChargeDestinationFrame";
import dayjs, { type Dayjs } from "dayjs";
import {
  getPartyId,
  isNextDateValid,
  maximumNextDate,
  minimumNextDate,
} from "@/recurring-charges/helpers";
import AccountEntryField from "@/accounts/AccountEntryField";
import CollectionEditor from "@/framework/view/CollectionEditor";
import { ComboBoxEntryField } from "@/framework/forms/ComboBoxEntryField";
import ConstrainedContent from "@/framework/view/ConstrainedContent";
import DateEntryField from "@/framework/forms/DateEntryField";
import ErrorAlert from "@/framework/alerts/ErrorAlert";
import FormActions from "@/framework/forms/FormActions";
import type { FundWithBalance } from "@/funds/types";
import IntegerEntryField from "@/framework/forms/IntegerEntryField";
import PageLayout from "@/framework/view/PageLayout";
import ResponsiveGrid from "@/framework/view/ResponsiveGrid";
import type { ReturnLinkTarget } from "@/framework/view/ReturnLink";
import TransactionSection from "@/transactions/workspace/TransactionSection";
import TransactionSourceDestinationLayout from "@/transactions/workspace/TransactionSourceDestinationLayout";
import TransactionSourceOrDestinationFrame from "@/transactions/workspace/TransactionSourceOrDestinationFrame";
import TransactionWorkspacePageHeader from "@/transactions/workspace/TransactionWorkspacePageHeader";
import { isTrackedAccountType } from "@/accounts/helpers";
import routes from "@/recurring-charges/routes";
import { saveRecurringCharge } from "@/recurring-charges/actions";
import { useRouter } from "next/navigation";
import { useWriteAccess } from "@/framework/auth/ApplicationUserProvider";

/**
 * Props for the RecurringChargeForm component.
 */
interface RecurringChargeFormProps {
  readonly accounts: AccountWithBalance[];
  readonly funds: FundWithBalance[];
  readonly locations: Location[];

  /**
   * The recurring charge being edited, or null when setting one up.
   */
  readonly recurringCharge: RecurringCharge | null;

  /**
   * The suggestion that a new recurring charge starts from, if any.
   */
  readonly suggestion?: RecurringChargeSuggestion | null;

  /**
   * The page to go back to, if not the recurring charge or the list of them.
   */
  readonly returnLink?: ReturnLinkTarget | null;
}

/**
 * Units that the user can enter an interval in. Years are saved as twelve months.
 */
enum EnteredUnit {
  Weeks = "Weeks",
  Months = "Months",
  Years = "Years",
}

const emptyDestination: RecurringChargeDestinationDraft = {
  account: null,
  location: null,
  fund: null,
  amount: null,
};

/**
 * Splits an interval into what the user would enter for it.
 */
const toEnteredInterval = function (
  count: number,
  unit: IntervalUnit,
): { readonly count: number; readonly unit: EnteredUnit } {
  return unit === IntervalUnit.Week
    ? { count, unit: EnteredUnit.Weeks }
    : count % 12 === 0
      ? { count: count / 12, unit: EnteredUnit.Years }
      : { count, unit: EnteredUnit.Months };
};

/**
 * Gets the next date to expect a recurring charge before the user enters one. It moves along when the interval is
 * changed for a charge that is being set up from a past payment.
 */
const getInitialNextDate = function (
  initial: RecurringCharge | RecurringChargeSuggestion | null,
  lastDate: string | null,
  count: number | null,
  unit: EnteredUnit,
): Dayjs | null {
  if (initial === null) {
    return null;
  }
  const interval = toEnteredInterval(
    initial.intervalCount,
    initial.intervalUnit,
  );
  return lastDate === null ||
    count === null ||
    (count === interval.count && unit === interval.unit)
    ? dayjs(initial.nextDate)
    : dayjs(lastDate).add(
        count,
        unit === EnteredUnit.Weeks
          ? "week"
          : unit === EnteredUnit.Months
            ? "month"
            : "year",
      );
};

/**
 * Lets the user enter a recurring charge. Everything entered is kept here, so showing it anew resets the form.
 */
const RecurringChargeFields = function ({
  accounts,
  funds,
  locations,
  recurringCharge,
  suggestion = null,
  returnUrl,
  onReset,
}: Omit<RecurringChargeFormProps, "returnLink"> & {
  readonly returnUrl: string;
  readonly onReset: () => void;
}): JSX.Element {
  const router = useRouter();
  const initial = recurringCharge ?? suggestion;
  const [account, setAccount] = useState<Account | null>(
    accounts.find(({ id }) => id === initial?.accountId) ?? null,
  );
  const [destinations, setDestinations] = useState<
    RecurringChargeDestinationDraft[]
  >(
    initial?.destinations.map((destination) => ({
      account: accounts.find(({ id }) => id === destination.accountId) ?? null,
      location:
        destination.locationId === null
          ? null
          : { id: destination.locationId, name: destination.name },
      fund: funds.find(({ id }) => id === destination.fundId) ?? null,
      amount: destination.amount,
    })) ?? [emptyDestination],
  );
  const [isVarying, setIsVarying] = useState(initial?.amount === null);
  const initialInterval = toEnteredInterval(
    initial?.intervalCount ?? 1,
    initial?.intervalUnit ?? IntervalUnit.Month,
  );
  const [intervalCount, setIntervalCount] = useState<number | null>(
    initialInterval.count,
  );
  const [intervalUnit, setIntervalUnit] = useState(initialInterval.unit);
  // Goes by the interval until the user enters a date
  const [enteredDate, setEnteredDate] = useState<Dayjs | null | undefined>(
    undefined,
  );
  const nextDate =
    enteredDate === undefined
      ? getInitialNextDate(
          initial,
          suggestion?.lastDate ?? null,
          intervalCount,
          intervalUnit,
        )
      : enteredDate;
  const [state, action, pending] = useActionState(saveRecurringCharge, {});

  const handleSuccess = useEffectEvent((): void => {
    router.replace(returnUrl);
  });
  useEffect(() => {
    if (state.success === true) {
      handleSuccess();
    }
  }, [state.success]);

  const destinationInputs = destinations.flatMap(
    ({ fund, amount, ...destination }) => {
      const accountId = destination.account?.id ?? null;
      const location = toLocationInput(destination.location);
      return fund === null ||
        (accountId === null && location === null) ||
        (!isVarying && (amount === null || amount <= 0))
        ? []
        : [
            {
              accountId,
              location,
              fundId: fund.id,
              amount: isVarying ? null : amount,
            },
          ];
    },
  );
  const request =
    account === null ||
    destinationInputs.length < destinations.length ||
    intervalCount === null ||
    intervalCount === 0 ||
    !isNextDateValid(nextDate)
      ? null
      : {
          accountId: account.id,
          destinations: destinationInputs,
          intervalCount:
            intervalUnit === EnteredUnit.Years
              ? intervalCount * 12
              : intervalCount,
          intervalUnit:
            intervalUnit === EnteredUnit.Weeks
              ? IntervalUnit.Week
              : IntervalUnit.Month,
          nextDate: nextDate.format("YYYY-MM-DD"),
        };
  // They are only this charge's payments while they went everywhere that it goes
  const pastPartyIds = suggestion?.destinations.map(getPartyId) ?? [];
  const isSamePlace = destinations.every((destination) =>
    pastPartyIds.includes(
      destination.account?.id ?? destination.location?.id ?? "",
    ),
  );
  const payload =
    request === null
      ? null
      : recurringCharge !== null
        ? { recurringChargeId: recurringCharge.id, request }
        : {
            recurringChargeId: null,
            request: {
              ...request,
              transactionIds:
                suggestion !== null && isSamePlace
                  ? suggestion.transactionIds
                  : [],
            },
          };

  return (
    <ConstrainedContent maxWidth={1800}>
      <Stack spacing={3}>
        <ConstrainedContent maxWidth={1200}>
          <TransactionSection
            title="Details"
            incomplete={
              intervalCount === null ||
              intervalCount === 0 ||
              !isNextDateValid(nextDate)
            }
          >
            <ResponsiveGrid columns={{ xs: 2, sm: 3 }} spacing={2}>
              <IntegerEntryField
                label="Every"
                value={intervalCount}
                setValue={setIntervalCount}
                errorMessage={state.intervalErrors ?? null}
              />
              <ComboBoxEntryField<EnteredUnit>
                label="Unit"
                options={Object.values(EnteredUnit).map((unit) => ({
                  label: unit,
                  value: unit,
                }))}
                value={{ label: intervalUnit, value: intervalUnit }}
                setValue={(option) => {
                  setIntervalUnit(option?.value ?? intervalUnit);
                }}
                disableClearable
              />
              {/* Too wide for half of a phone's screen */}
              <Box
                sx={{
                  display: "grid",
                  gridColumn: { xs: "1 / -1", sm: "auto" },
                }}
              >
                <DateEntryField
                  label="Next Date"
                  value={nextDate}
                  setValue={setEnteredDate}
                  minDate={minimumNextDate}
                  maxDate={maximumNextDate}
                  errorMessage={state.nextDateErrors ?? null}
                />
              </Box>
            </ResponsiveGrid>
            <Box>
              <FormControlLabel
                control={
                  <Checkbox
                    checked={isVarying}
                    onChange={(event) => {
                      setIsVarying(event.target.checked);
                    }}
                  />
                }
                label="Amount is different every time"
              />
            </Box>
          </TransactionSection>
        </ConstrainedContent>
        <TransactionSourceDestinationLayout
          sourceFrame={
            <TransactionSourceOrDestinationFrame
              title="From"
              color={account === null ? "error" : "info"}
            >
              <AccountEntryField
                label="From"
                options={accounts}
                value={account}
                setValue={setAccount}
                filter={({ type }) => isTrackedAccountType(type)}
              />
            </TransactionSourceOrDestinationFrame>
          }
          destinationFrames={
            <CollectionEditor
              items={destinations}
              label="To"
              setItems={setDestinations}
              createItem={() => emptyDestination}
              addLabel="Add another destination"
              canDeleteItem={(_, __, items) => items.length > 1}
              renderItem={(destination, index, controls) => (
                <RecurringChargeDestinationFrame
                  accounts={accounts}
                  funds={funds}
                  locations={locations}
                  destination={destination}
                  onChange={(changes) => {
                    setDestinations((current) =>
                      current.map((other, otherIndex) =>
                        otherIndex === index ? { ...other, ...changes } : other,
                      ),
                    );
                  }}
                  isVarying={isVarying}
                  incomplete={
                    (destination.account === null &&
                      destination.location === null) ||
                    destination.fund === null ||
                    (!isVarying && (destination.amount ?? 0) <= 0)
                  }
                  onRemove={destinations.length > 1 ? controls.onRemove : null}
                  autoFocus={controls.autoFocus}
                />
              )}
            />
          }
        />
        <ErrorAlert
          errorMessage={state.errorTitle ?? null}
          unmappedErrors={state.unmappedErrors ?? null}
        />
        <ErrorAlert
          errorMessage={state.accountErrors ?? state.destinationErrors ?? null}
          unmappedErrors={null}
        />
        <FormActions
          submitLabel={recurringCharge === null ? "Create" : "Update"}
          canSubmit={payload !== null}
          pending={pending}
          onReset={onReset}
          onSubmit={() => {
            if (payload !== null) {
              startTransition(() => {
                action(payload);
              });
            }
          }}
        />
      </Stack>
    </ConstrainedContent>
  );
};

/**
 * Displays the page for setting up or editing a recurring charge, laid out like a transaction's.
 */
const RecurringChargeForm = function ({
  returnLink = null,
  ...props
}: RecurringChargeFormProps): JSX.Element | null {
  const canWrite = useWriteAccess();
  const [resetCount, setResetCount] = useState(0);
  const { recurringCharge } = props;
  const { href: returnUrl, label: returnLabel } =
    returnLink ??
    (recurringCharge === null
      ? { href: routes.workspace(), label: "Back to Recurring Charges" }
      : {
          href: routes.detail(recurringCharge.id),
          label: "Back to Recurring Charge",
        });
  if (!canWrite) {
    return null;
  }

  return (
    <PageLayout>
      <TransactionWorkspacePageHeader
        backHref={returnUrl}
        backLabel={returnLabel}
        title={
          recurringCharge === null
            ? "Create Recurring Charge"
            : "Edit Recurring Charge"
        }
      />
      <RecurringChargeFields
        key={resetCount}
        {...props}
        returnUrl={returnUrl}
        onReset={() => {
          setResetCount(resetCount + 1);
        }}
      />
    </PageLayout>
  );
};

export default RecurringChargeForm;
