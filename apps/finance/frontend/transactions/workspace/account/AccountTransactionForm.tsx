"use client";

import {
  type AccountTransaction,
  TransactionType,
  asAccountTransaction,
} from "@/transactions/types";
import {
  type AccountTransactionDestinationDraft,
  type AccountTransactionDraft,
  IncomingMoney,
  type ResolvedAccountTransaction,
  arePayDetailsComplete,
  changeDestination,
  changeSource,
  createEmptyDestination,
  createEmptyIncomeItem,
  getNetIncomeAmount,
  isChosen,
  isDestinationComplete,
} from "@/transactions/workspace/account/helpers";
import { Alert, Chip, Stack } from "@mui/material";
import { type Dispatch, type JSX, type SetStateAction, useMemo } from "react";
import {
  type FundAssignmentDraft,
  getRemainingContributions,
} from "@/funds/assignmentPlanner/helpers";
import {
  applyLastTime,
  describeLastTime,
} from "@/transactions/workspace/account/lastTimeHelpers";
import { isSameLink, toLink } from "@/recurring-charges/helpers";
import AccountTransactionDestinationFrame from "@/transactions/workspace/account/AccountTransactionDestinationFrame";
import AccountTransactionSourceFrame from "@/transactions/workspace/account/AccountTransactionSourceFrame";
import type { AccountWithBalance } from "@/accounts/types";
import AddCollectionItemButton from "@shared/ui/view/AddCollectionItemButton";
import CollectionEditor from "@shared/ui/view/CollectionEditor";
import type { ExpectedIncomeSource } from "@/accounting-periods/types";
import ExpectedIncomeSourceEntryField from "@/transactions/workspace/account/ExpectedIncomeSourceEntryField";
import type { FundGoalWithProgress } from "@/fund-goals/types";
import type { FundWithBalance } from "@/funds/types";
import IncomeItemSection from "@/transactions/workspace/account/IncomeItemSection";
import LastTimeOffer from "@/transactions/workspace/account/LastTimeOffer";
import RecurringChargeEntryField from "@/recurring-charges/RecurringChargeEntryField";
import SegmentedControl from "@shared/ui/view/SegmentedControl";
import StartingBalancesContext from "@/balance-events/StartingBalancesContext";
import type { TransactionEditorFormProps } from "@/transactions/workspace/useTransactionEditor";
import TransactionForm from "@/transactions/workspace/TransactionForm";
import TransactionSourceDestinationLayout from "@/transactions/workspace/TransactionSourceDestinationLayout";
import dayjs from "dayjs";
import { formatCurrency } from "@shared/ui/currencyHelpers";
import getAccountBalancesOnDate from "@/accounts/getAccountBalancesOnDate";
import getFundBalancesOnDate from "@/funds/getFundBalancesOnDate";
import { getTransactionTypeLabel } from "@/transactions/transactionTypeLabels";
import useBalancesOnDate from "@/balance-events/useBalancesOnDate";

/**
 * Props for the AccountTransactionForm component.
 */
type AccountTransactionFormProps<RequestPayload> =
  TransactionEditorFormProps<RequestPayload> & {
    readonly accounts: AccountWithBalance[];
    readonly funds: FundWithBalance[];
    readonly fundGoals: FundGoalWithProgress[];
    readonly expectedIncomeSources: readonly ExpectedIncomeSource[];
    readonly draft: AccountTransactionDraft;
    readonly setDraft: Dispatch<SetStateAction<AccountTransactionDraft>>;
    readonly resolved: ResolvedAccountTransaction;

    /**
     * Saved assignments that already count toward Fund Goals and that saving this form replaces.
     */
    readonly replacedFundAssignments?: readonly FundAssignmentDraft[];

    /**
     * The last transaction at the chosen location, when it is worth offering to repeat.
     */
    readonly lastTime?: AccountTransaction | null;
  };

const noFundAssignments: readonly FundAssignmentDraft[] = [];

/**
 * Displays the one form for every transaction that moves money. The user says where money came from and went, and the
 * form works out what type of transaction that is.
 */
const AccountTransactionForm = function <RequestPayload>({
  accounts,
  funds,
  fundGoals,
  expectedIncomeSources,
  draft,
  setDraft,
  resolved,
  replacedFundAssignments = noFundAssignments,
  lastTime = null,
  preview,
  isPreviewStale,
  ...formProps
}: AccountTransactionFormProps<RequestPayload>): JSX.Element {
  const { accountingPeriod, date, defaultDate } = formProps;
  const { type, problem, destinations } = resolved;
  const { payDetails } = draft;
  const currentFundGoals = fundGoals.filter(
    (fundGoal) => fundGoal.accountingPeriod?.id === accountingPeriod?.id,
  );
  const balanceDate = date ?? defaultDate;
  const accountBalances = useBalancesOnDate(
    balanceDate,
    getAccountBalancesOnDate,
  );
  const fundBalances = useBalancesOnDate(balanceDate, getFundBalancesOnDate);
  // Only unposted transactions can be edited, so these never include the one being edited
  const startingBalances = useMemo(
    () => ({ accounts: accountBalances, funds: fundBalances }),
    [accountBalances, fundBalances],
  );
  const previewedTransaction =
    preview === null ? null : asAccountTransaction(preview);

  const isPlanned = resolved.expectedIncomeSourceId !== null;
  const { showsIncomeDetails } = resolved;

  // One destination takes the whole net amount, so there is nothing to add up
  const showsSummary =
    type === TransactionType.Income &&
    payDetails !== null &&
    !resolved.isAmountFromPayDetails;

  // Any change can stop the amount coming from the income lines, so the one on screen is saved first
  const changeDraft = function (
    change: (current: AccountTransactionDraft) => AccountTransactionDraft,
  ): void {
    setDraft((current) =>
      change(
        resolved.isAmountFromPayDetails
          ? {
              ...current,
              destinations: current.destinations.map((destination, index) => ({
                ...destination,
                amount: destinations[index]?.amount ?? null,
              })),
            }
          : current,
      ),
    );
  };
  const updateDraft = function (
    changes: Partial<AccountTransactionDraft>,
  ): void {
    changeDraft((current) => ({ ...current, ...changes }));
  };
  const updateDestination = function (
    index: number,
    changes: Partial<AccountTransactionDestinationDraft>,
  ): void {
    changeDraft((current) => changeDestination(current, index, changes));
  };

  // For reference when the amount is different every time
  const paidCharge = resolved.payableCharges.find((occurrence) =>
    isSameLink(toLink(occurrence), resolved.recurringCharge),
  )?.recurringCharge;
  const lastPayment =
    paidCharge?.amount === null ? (paidCharge.lastPayment ?? null) : null;
  const lastTimeOffer =
    lastTime === null ? (
      lastPayment === null ? null : (
        <LastTimeOffer
          description={`Last time: ${dayjs(lastPayment.date).format("MMM D, YYYY")}, ${formatCurrency(lastPayment.amount)}`}
          onUse={null}
        />
      )
    ) : (
      <LastTimeOffer
        description={describeLastTime(draft, lastTime)}
        onUse={() => {
          changeDraft((current) => applyLastTime(current, lastTime));
        }}
      />
    );
  const isFromLocation = draft.source.location !== null;

  const sourceFrame = (
    <AccountTransactionSourceFrame
      accounts={accounts}
      source={draft.source}
      onChange={(changes): void => {
        changeDraft((current) =>
          changeSource(current, changes, expectedIncomeSources),
        );
      }}
      balanceEvent={previewedTransaction?.source.account ?? null}
      incomplete={
        !isChosen(draft.source) ||
        (resolved.asksIncomingMoney && resolved.incomingMoney === null) ||
        (showsIncomeDetails &&
          payDetails !== null &&
          !arePayDetailsComplete(payDetails))
      }
    >
      {isFromLocation ? lastTimeOffer : null}
      {resolved.asksIncomingMoney ? (
        <SegmentedControl<IncomingMoney>
          label="What is this money?"
          fullWidth
          value={resolved.incomingMoney}
          options={[
            { value: IncomingMoney.Income, label: "Income" },
            {
              value: IncomingMoney.Refund,
              label: "Refund",
            },
          ]}
          onChange={(incomingMoney) => {
            updateDraft({ incomingMoney });
          }}
        />
      ) : null}
      {showsIncomeDetails && (expectedIncomeSources.length > 0 || isPlanned) ? (
        <ExpectedIncomeSourceEntryField
          expectedIncomeSources={expectedIncomeSources}
          value={resolved.expectedIncomeSourceId}
          setValue={(expectedIncomeSourceId): void => {
            updateDraft({ expectedIncomeSourceId });
          }}
        />
      ) : null}
      {showsIncomeDetails && payDetails === null ? (
        <AddCollectionItemButton
          label="Add Income Lines and Deductions"
          onClick={() => {
            updateDraft({
              // Entering income lines settles that this is income, even if the expected income source changes
              incomingMoney: IncomingMoney.Income,
              payDetails: {
                incomeLines: [
                  {
                    ...createEmptyIncomeItem(),
                    amount: resolved.total === 0 ? null : resolved.total,
                  },
                ],
                incomeDeductions: [],
              },
            });
          }}
        />
      ) : null}
      {showsIncomeDetails && payDetails !== null ? (
        <>
          <IncomeItemSection
            title="Income Lines"
            items={payDetails.incomeLines}
            setItems={(incomeLines): void => {
              if (incomeLines.length > 0) {
                updateDraft({ payDetails: { ...payDetails, incomeLines } });
                return;
              }
              changeDraft((current) => ({
                ...current,
                payDetails: null,
              }));
            }}
            createEmptyItem={createEmptyIncomeItem}
            addLabel="Add Income Line"
            // Deleting the last line removes the breakdown, which deductions can't be without
            allowEmpty={payDetails.incomeDeductions.length === 0}
          />
          <IncomeItemSection
            title="Deductions"
            items={payDetails.incomeDeductions}
            setItems={(incomeDeductions): void => {
              updateDraft({ payDetails: { ...payDetails, incomeDeductions } });
            }}
            createEmptyItem={createEmptyIncomeItem}
            addLabel="Add Deduction"
            allowEmpty
          />
        </>
      ) : null}
    </AccountTransactionSourceFrame>
  );

  const destinationFrames = (
    <CollectionEditor
      items={destinations}
      label="To"
      onAdd={() => {
        changeDraft((current) => ({
          ...current,
          destinations: [...current.destinations, createEmptyDestination()],
        }));
      }}
      onRemove={(_, index) => {
        changeDraft((current) => ({
          ...current,
          destinations: current.destinations.filter(
            (__, currentIndex) => currentIndex !== index,
          ),
        }));
      }}
      addLabel="Add another destination"
      canDeleteItem={(_, __, items) => items.length > 1}
      renderItem={(destination, index, controls) => (
        <AccountTransactionDestinationFrame
          type={type}
          accounts={accounts}
          funds={funds}
          fundGoals={currentFundGoals}
          destination={destination}
          onChange={(changes): void => {
            updateDestination(index, changes);
          }}
          isAmountReadOnly={resolved.isAmountFromPayDetails}
          balances={previewedTransaction?.destinations[index] ?? null}
          recentFundIds={destination.recentFundIds}
          isPlanned={isPlanned}
          // Destinations share one set of goals, so each only fills what the others leave over
          remainingContributions={getRemainingContributions(
            currentFundGoals,
            replacedFundAssignments,
            isPlanned
              ? destinations.flatMap((other, otherIndex) =>
                  otherIndex === index ? [] : other.incomeFundAssignments,
                )
              : [],
          )}
          onRemove={destinations.length > 1 ? controls.onRemove : null}
          incomplete={!isDestinationComplete(type, destination)}
          autoFocus={controls.autoFocus}
        >
          {isFromLocation ? null : lastTimeOffer}
          {index === resolved.recurringChargeIndex ? (
            <RecurringChargeEntryField
              payableCharges={resolved.payableCharges}
              value={resolved.recurringCharge}
              setValue={(recurringCharge): void => {
                updateDraft({ recurringCharge });
              }}
            />
          ) : null}
        </AccountTransactionDestinationFrame>
      )}
    />
  );

  return (
    <TransactionForm<RequestPayload>
      {...formProps}
      balancesUpdating={isPreviewStale}
      content={
        <Stack spacing={2}>
          <StartingBalancesContext.Provider value={startingBalances}>
            <TransactionSourceDestinationLayout
              sourceFrame={sourceFrame}
              destinationFrames={destinationFrames}
            />
          </StartingBalancesContext.Provider>
          {problem === null ? null : (
            <Alert severity="warning">{problem}</Alert>
          )}
        </Stack>
      }
      sourceAmount={payDetails === null ? null : getNetIncomeAmount(payDetails)}
      destinationAmount={resolved.total}
      destinationCount={destinations.length}
      showSummary={showsSummary}
      actionsContent={
        type === null ? null : (
          <Chip
            label={`${getTransactionTypeLabel(type)} ${formatCurrency(resolved.total)}`}
            color="primary"
            variant="outlined"
            sx={{ alignSelf: "center" }}
          />
        )
      }
    />
  );
};

export default AccountTransactionForm;
