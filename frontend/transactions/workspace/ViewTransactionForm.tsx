"use client";

import {
  PostingAccountingPeriodContext,
  PostingDateReporterContext,
  useTransactionPostingPreview,
} from "@/transactions/workspace/useTransactionPostingPreview";
import {
  type Transaction,
  TransactionType,
  asAccountTransaction,
  asBalanceAdjustment,
  asFundTransaction,
  asIncomeTransaction,
  asRefundTransaction,
  asSpendingTransaction,
} from "@/transactions/types";
import {
  getDestinationsFromTransaction as getAccountDestinationsFromTransaction,
  getSourceFromTransaction as getAccountSourceFromTransaction,
} from "@/transactions/workspace/account/helpers";
import {
  getDestinationsFromTransaction as getFundDestinationsFromTransaction,
  getSourceFromTransaction as getFundSourceFromTransaction,
} from "@/transactions/workspace/fund/helpers";
import {
  getDestinationsFromTransaction as getIncomeDestinationsFromTransaction,
  getSourceFromTransaction as getIncomeSourceFromTransaction,
  getNetIncomeAmount,
} from "@/transactions/workspace/income/helpers";
import {
  getDestinationFromTransaction as getRefundDestinationFromTransaction,
  getSourcesFromTransaction as getRefundSourcesFromTransaction,
} from "@/transactions/workspace/refund/helpers";
import {
  getDestinationsFromTransaction as getSpendingDestinationsFromTransaction,
  getSourceFromTransaction as getSpendingSourceFromTransaction,
} from "@/transactions/workspace/spending/helpers";
import AccountTransactionDestinationFrame from "@/transactions/workspace/account/AccountTransactionDestinationFrame";
import AccountTransactionSourceFrame from "@/transactions/workspace/account/AccountTransactionSourceFrame";
import type { AccountingPeriodWithExpectedIncomeSources } from "@/accounting-periods/types";
import BalanceAdjustmentFrame from "@/transactions/workspace/balance-adjustment/BalanceAdjustmentFrame";
import type { FundGoalWithProgress } from "@/fund-goals/types";
import FundTransactionDestinationFrame from "@/transactions/workspace/fund/FundTransactionDestinationFrame";
import FundTransactionSourceFrame from "@/transactions/workspace/fund/FundTransactionSourceFrame";
import type { FundWithBalance } from "@/funds/types";
import IncomeTransactionDestinationFrame from "@/transactions/workspace/income/IncomeTransactionDestinationFrame";
import IncomeTransactionSourceFrame from "@/transactions/workspace/income/IncomeTransactionSourceFrame";
import type { JSX } from "react";
import SpendingTransactionDestinationFrame from "@/transactions/workspace/spending/SpendingTransactionDestinationFrame";
import SpendingTransactionSourceFrame from "@/transactions/workspace/spending/SpendingTransactionSourceFrame";
import TransactionDetailsMenu from "@/transactions/workspace/TransactionDetailsMenu";
import TransactionForm from "@/transactions/workspace/TransactionForm";
import { TransactionTypeProvider } from "@/transactions/workspace/TransactionTypeField";
import dayjs from "dayjs";
import { getCurrencyTotal } from "@/framework/currencyHelpers";
import { getPostedTransactionAccounts } from "@/transactions/postingHelpers";
import { getTransactionAccountDraftFromTransactionAccount } from "@/transactions/workspace/accountBalanceEventDraft";
import { useWriteAccess } from "@/framework/auth/ApplicationUserProvider";

/**
 * Props for the ViewTransactionForm component.
 */
interface ViewTransactionFormProps {
  readonly transaction: Transaction;
  readonly fullyPostedTransaction: Transaction;
  readonly transactionAccountingPeriod: AccountingPeriodWithExpectedIncomeSources;
  readonly funds: FundWithBalance[];
  readonly fundGoals: FundGoalWithProgress[];
  readonly currentUrl: string;
  readonly editUrl: string;
  readonly deleteRedirectUrl: string;
}

const emptyFunds: FundWithBalance[] = [];

/**
 * Displays the read-only transaction detail view using the shared transaction form shell.
 */
const ViewTransactionForm = function ({
  transaction,
  fullyPostedTransaction,
  transactionAccountingPeriod,
  funds,
  fundGoals,
  currentUrl,
  editUrl,
  deleteRedirectUrl,
}: ViewTransactionFormProps): JSX.Element {
  const canWrite = useWriteAccess();
  const currentFundGoals = fundGoals.filter(
    (fundGoal) =>
      fundGoal.accountingPeriod?.id === transactionAccountingPeriod.id,
  );
  const spendingTransaction = asSpendingTransaction(transaction);
  const refundTransaction = asRefundTransaction(transaction);
  const incomeTransaction = asIncomeTransaction(transaction);
  const accountTransaction = asAccountTransaction(transaction);
  const fundTransaction = asFundTransaction(transaction);
  const balanceAdjustment = asBalanceAdjustment(transaction);
  const postedAccountCount = getPostedTransactionAccounts(transaction).length;
  const { reportPostingDate, preview, isPreviewStale } =
    useTransactionPostingPreview(transaction, fullyPostedTransaction);

  let sourceContent: JSX.Element | JSX.Element[] | null = null;
  let destinationContent: JSX.Element[] = [];
  let sourceAmount: number | null = null;
  let destinationAmount = 0;

  if (
    transaction.transactionType === TransactionType.Spending &&
    spendingTransaction !== null
  ) {
    const source = getSpendingSourceFromTransaction(spendingTransaction);
    const spendingPreview =
      asSpendingTransaction(preview) ?? spendingTransaction;
    const destinations =
      getSpendingDestinationsFromTransaction(spendingTransaction);

    sourceAmount = source.amount;
    destinationAmount = getCurrencyTotal(
      destinations.map((destination) => destination.amount),
    );
    sourceContent = (
      <SpendingTransactionSourceFrame
        readOnly
        accounts={[]}
        transaction={spendingTransaction}
        account={source.account}
        accountBalanceEvent={spendingPreview.source.account}
        setAccount={null}
        amount={source.amount}
        setAmount={null}
      />
    );
    destinationContent = destinations.map((destination, index) => (
      <SpendingTransactionDestinationFrame
        key={`spending-destination-${index}`}
        readOnly
        index={index}
        accounts={[]}
        funds={funds}
        fundGoals={currentFundGoals}
        transaction={spendingTransaction}
        account={destination.account}
        accountBalanceEvent={
          spendingPreview.destinations[index]?.account ?? null
        }
        fundBalanceEvents={spendingPreview.destinations[index]?.fundAssignments}
        setAccount={null}
        location={destination.location}
        setLocation={null}
        amount={destination.amount}
        setAmount={null}
        fundAssignments={destination.fundAssignments}
        setFundAssignments={null}
      />
    ));
  } else if (
    transaction.transactionType === TransactionType.Refund &&
    refundTransaction !== null
  ) {
    const sources = getRefundSourcesFromTransaction(refundTransaction);
    const destination = getRefundDestinationFromTransaction(refundTransaction);
    const refundPreview = asRefundTransaction(preview) ?? refundTransaction;
    sourceAmount = getCurrencyTotal(sources.map((source) => source.amount));
    destinationAmount = sourceAmount;
    sourceContent = sources.map((source, index) => (
      <SpendingTransactionDestinationFrame
        key={`refund-source-${index}`}
        readOnly
        index={index}
        accounts={[]}
        funds={funds}
        fundGoals={currentFundGoals}
        transaction={refundTransaction}
        account={source.account}
        accountBalanceEvent={refundPreview.sources[index]?.account ?? null}
        fundBalanceEvents={refundPreview.sources[index]?.fundAssignments}
        setAccount={null}
        location={source.location}
        setLocation={null}
        amount={source.amount}
        setAmount={null}
        fundAssignments={source.fundAssignments}
        setFundAssignments={null}
        title="Source"
        accountCaption="Source Account"
        locationCaption="Source Location"
        entryCaption="Source"
      />
    ));
    destinationContent = [
      <SpendingTransactionSourceFrame
        key="refund-destination"
        readOnly
        accounts={[]}
        transaction={refundTransaction}
        account={destination.account}
        setAccount={null}
        amount={destinationAmount}
        setAmount={null}
        title="Destination"
        accountLabel="Destination Account"
        accountBalanceEvent={refundPreview.destination.account}
      />,
    ];
  } else if (
    transaction.transactionType === TransactionType.Income &&
    incomeTransaction !== null
  ) {
    const source = getIncomeSourceFromTransaction(incomeTransaction);
    const incomePreview = asIncomeTransaction(preview) ?? incomeTransaction;
    const destinations =
      getIncomeDestinationsFromTransaction(incomeTransaction);

    sourceAmount = getNetIncomeAmount(source);
    destinationAmount = getCurrencyTotal(
      destinations.map((destination) => destination.amount),
    );
    sourceContent = (
      <IncomeTransactionSourceFrame
        readOnly
        accounts={[]}
        transaction={incomeTransaction}
        account={source.account}
        accountBalanceEvent={incomePreview.source.account ?? null}
        setAccount={null}
        location={source.location}
        setLocation={null}
        expectedIncomeSources={
          transactionAccountingPeriod.expectedIncomeSources
        }
        expectedIncomeSourceId={source.expectedIncomeSourceId}
        setExpectedIncomeSourceId={null}
        incomeLines={source.incomeLines}
        setIncomeLines={null}
        incomeDeductions={source.incomeDeductions}
        setIncomeDeductions={null}
      />
    );
    destinationContent = destinations.map((destination, index) => (
      <IncomeTransactionDestinationFrame
        key={`income-destination-${index}`}
        readOnly
        index={index}
        accounts={[]}
        funds={funds}
        fundGoals={currentFundGoals}
        isPlanned={source.expectedIncomeSourceId !== null}
        transaction={incomeTransaction}
        account={destination.account}
        accountBalanceEvent={incomePreview.destinations[index]?.account ?? null}
        fundBalanceEvents={incomePreview.destinations[index]?.fundAssignments}
        fundGoalBalanceEvents={incomePreview.destinations[index]?.fundGoals}
        setAccount={null}
        amount={destination.amount}
        setAmount={null}
        fundAssignments={destination.fundAssignments}
        setFundAssignments={null}
      />
    ));
  } else if (
    transaction.transactionType === TransactionType.Account &&
    accountTransaction !== null
  ) {
    const source = getAccountSourceFromTransaction(accountTransaction);
    const accountPreview = asAccountTransaction(preview) ?? accountTransaction;
    const destinations =
      getAccountDestinationsFromTransaction(accountTransaction);

    sourceAmount = source.amount;
    destinationAmount = getCurrencyTotal(
      destinations.map((destination) => destination.amount),
    );
    sourceContent = (
      <AccountTransactionSourceFrame
        readOnly
        accounts={[]}
        transaction={accountTransaction}
        account={source.account}
        accountBalanceEvent={accountPreview.source.account ?? null}
        setAccount={null}
        location={source.location}
        setLocation={null}
        amount={source.amount}
        setAmount={null}
      />
    );
    destinationContent = destinations.map((destination, index) => (
      <AccountTransactionDestinationFrame
        key={`account-destination-${index}`}
        readOnly
        index={index}
        accounts={[]}
        transaction={accountTransaction}
        account={destination.account}
        accountBalanceEvent={
          accountPreview.destinations[index]?.account ?? null
        }
        setAccount={null}
        location={destination.location}
        setLocation={null}
        amount={destination.amount}
        setAmount={null}
      />
    ));
  } else if (
    transaction.transactionType === TransactionType.Fund &&
    fundTransaction !== null
  ) {
    const source = getFundSourceFromTransaction(fundTransaction);
    const destinations = getFundDestinationsFromTransaction(fundTransaction);

    sourceAmount = source.amount;
    destinationAmount = getCurrencyTotal(
      destinations.map((destination) => destination.amount),
    );
    sourceContent = (
      <FundTransactionSourceFrame
        readOnly
        funds={funds}
        fund={source.fund}
        fundBalanceEvent={fundTransaction.source.fund}
        setFund={null}
        amount={source.amount}
        setAmount={null}
      />
    );
    destinationContent = destinations.map((destination, index) => (
      <FundTransactionDestinationFrame
        key={`fund-destination-${index}`}
        readOnly
        index={index}
        funds={funds}
        fund={destination.fund}
        fundBalanceEvent={fundTransaction.destinations[index]?.fund ?? null}
        setFund={null}
        amount={destination.amount}
        setAmount={null}
      />
    ));
  }

  return (
    <TransactionTypeProvider type={transaction.transactionType}>
      <PostingAccountingPeriodContext.Provider
        value={transactionAccountingPeriod}
      >
        <PostingDateReporterContext.Provider value={reportPostingDate}>
          <TransactionForm
            balancesUpdating={isPreviewStale}
            readOnly
            accountingPeriods={[]}
            accountingPeriod={transactionAccountingPeriod}
            setAccountingPeriod={null}
            date={dayjs(transaction.date)}
            setDate={null}
            defaultDate={null}
            note={transaction.note ?? ""}
            setNote={null}
            content={
              balanceAdjustment === null ? undefined : (
                <BalanceAdjustmentFrame
                  account={getTransactionAccountDraftFromTransactionAccount(
                    balanceAdjustment.account,
                  )}
                  balanceEvent={balanceAdjustment.account}
                  change={balanceAdjustment.amount}
                />
              )
            }
            headerContent={
              !canWrite || !transactionAccountingPeriod.isOpen ? undefined : (
                <TransactionDetailsMenu
                  transaction={transaction}
                  editUrl={editUrl}
                  postedAccountCount={postedAccountCount}
                  currentUrl={currentUrl}
                  deleteRedirectUrl={deleteRedirectUrl}
                />
              )
            }
            sourceContent={
              sourceContent ?? (
                <FundTransactionSourceFrame
                  readOnly
                  funds={emptyFunds}
                  fund={null}
                  setFund={null}
                  amount={null}
                  setAmount={null}
                />
              )
            }
            destinationContent={destinationContent}
            sourceAmount={sourceAmount}
            destinationAmount={destinationAmount}
            showSummary={transaction.transactionType === TransactionType.Income}
          />
        </PostingDateReporterContext.Provider>
      </PostingAccountingPeriodContext.Provider>
    </TransactionTypeProvider>
  );
};

export default ViewTransactionForm;
