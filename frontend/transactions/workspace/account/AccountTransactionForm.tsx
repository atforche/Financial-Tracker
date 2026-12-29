"use client";

import {
  type AccountTransactionDestinationDraft,
  type AccountTransactionDraft,
  IncomingMoney,
  type ResolvedAccountTransaction,
  arePayDetailsComplete,
  clearBlankSpendingFund,
  createEmptyDestination,
  createEmptyIncomeItem,
  findMatchingIncomeSource,
  getNetIncomeAmount,
  isChosen,
  isDestinationComplete,
} from "@/transactions/workspace/account/helpers";
import { Alert, Chip, Stack } from "@mui/material";
import type { Dispatch, JSX, SetStateAction } from "react";
import {
  type FundAssignmentDraft,
  getRemainingContributions,
} from "@/funds/assignmentPlanner/helpers";
import { TransactionType, asAccountTransaction } from "@/transactions/types";
import AccountTransactionDestinationFrame from "@/transactions/workspace/account/AccountTransactionDestinationFrame";
import AccountTransactionSourceFrame from "@/transactions/workspace/account/AccountTransactionSourceFrame";
import type { AccountWithBalance } from "@/accounts/types";
import AddCollectionItemButton from "@/framework/view/AddCollectionItemButton";
import CollectionEditor from "@/framework/view/CollectionEditor";
import type { ExpectedIncomeSource } from "@/accounting-periods/types";
import ExpectedIncomeSourceEntryField from "@/transactions/workspace/account/ExpectedIncomeSourceEntryField";
import type { FundGoalWithProgress } from "@/fund-goals/types";
import type { FundWithBalance } from "@/funds/types";
import IncomeItemSection from "@/transactions/workspace/account/IncomeItemSection";
import SegmentedControl from "@/framework/view/SegmentedControl";
import type { TransactionEditorFormProps } from "@/transactions/workspace/useTransactionEditor";
import TransactionForm from "@/transactions/workspace/TransactionForm";
import TransactionSourceDestinationLayout from "@/transactions/workspace/TransactionSourceDestinationLayout";
import { formatCurrency } from "@/framework/currencyHelpers";
import { getTransactionTypeLabel } from "@/transactions/transactionTypeLabels";
import { isNullOrUndefined } from "@/framework/nullHelpers";
import useFundBalancesOnDate from "@/funds/useFundBalancesOnDate";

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
  const fundBalancesOnDate = useFundBalancesOnDate(
    (date ?? defaultDate)?.format("YYYY-MM-DD") ?? null,
  );
  const previewedTransaction =
    preview === null ? null : asAccountTransaction(preview);

  const isPlanned = resolved.expectedIncomeSourceId !== null;
  // Ends the question while the answer can't matter, but keeps the answer in case it does again
  const showsIncomeDetails =
    resolved.asksIncomingMoney &&
    resolved.incomingMoney === IncomingMoney.Income;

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
    changeDraft((current) => ({
      ...current,
      destinations: current.destinations.map((destination, currentIndex) =>
        currentIndex === index
          ? {
              ...("location" in changes
                ? clearBlankSpendingFund(destination)
                : destination),
              ...changes,
            }
          : destination,
      ),
    }));
  };

  const sourceFrame = (
    <AccountTransactionSourceFrame
      accounts={accounts}
      source={draft.source}
      onChange={(changes): void => {
        // A location named like an expected income source replaces the source that was chosen before
        const isMatchingSource =
          findMatchingIncomeSource(
            changes.location ?? null,
            expectedIncomeSources,
          ) !== null;
        changeDraft((current) => ({
          ...current,
          source: { ...current.source, ...changes },
          destinations: isNullOrUndefined(changes.location)
            ? current.destinations
            : current.destinations.map(clearBlankSpendingFund),
          expectedIncomeSourceId: isMatchingSource
            ? undefined
            : current.expectedIncomeSourceId,
        }));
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
          fundBalancesOnDate={fundBalancesOnDate}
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
        />
      )}
    />
  );

  return (
    <TransactionForm<RequestPayload>
      {...formProps}
      balancesUpdating={isPreviewStale}
      content={
        <Stack spacing={2}>
          <TransactionSourceDestinationLayout
            sourceFrame={sourceFrame}
            destinationFrames={destinationFrames}
          />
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
