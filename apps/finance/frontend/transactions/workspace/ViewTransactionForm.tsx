"use client";

import {
  PostingAccountingPeriodContext,
  PostingDateReporterContext,
  useTransactionPostingPreview,
} from "@/transactions/workspace/useTransactionPostingPreview";
import {
  type Transaction,
  asAccountTransaction,
  asBalanceAdjustment,
  asFundTransaction,
} from "@/transactions/types";
import {
  getDestinationsFromTransaction as getFundDestinationsFromTransaction,
  getSourceFromTransaction as getFundSourceFromTransaction,
} from "@/transactions/workspace/fund/helpers";
import AccountTransactionView from "@/transactions/workspace/account/AccountTransactionView";
import type { AccountingPeriodWithExpectedIncomeSources } from "@/accounting-periods/types";
import BalanceAdjustmentFrame from "@/transactions/workspace/balance-adjustment/BalanceAdjustmentFrame";
import type { FundGoalWithProgress } from "@/fund-goals/types";
import FundTransactionDestinationFrame from "@/transactions/workspace/fund/FundTransactionDestinationFrame";
import FundTransactionSourceFrame from "@/transactions/workspace/fund/FundTransactionSourceFrame";
import type { FundWithBalance } from "@/funds/types";
import type { JSX } from "react";
import TransactionDetailsMenu from "@/transactions/workspace/TransactionDetailsMenu";
import TransactionForm from "@/transactions/workspace/TransactionForm";
import { TransactionTypeContext } from "@/transactions/workspace/TransactionTypeField";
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

  /**
   * Where to set up a recurring charge from the transaction, or null when it can't become one.
   */
  readonly makeRecurringUrl: string | null;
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
  makeRecurringUrl,
  deleteRedirectUrl,
}: ViewTransactionFormProps): JSX.Element {
  const canWrite = useWriteAccess();
  const currentFundGoals = fundGoals.filter(
    (fundGoal) =>
      fundGoal.accountingPeriod?.id === transactionAccountingPeriod.id,
  );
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

  if (fundTransaction !== null) {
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
    <TransactionTypeContext.Provider value={transaction.transactionType}>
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
              accountTransaction !== null ? (
                <AccountTransactionView
                  accountTransaction={accountTransaction}
                  preview={asAccountTransaction(preview) ?? accountTransaction}
                  funds={funds}
                  fundGoals={currentFundGoals}
                  expectedIncomeSources={
                    transactionAccountingPeriod.expectedIncomeSources
                  }
                />
              ) : balanceAdjustment !== null ? (
                <BalanceAdjustmentFrame
                  account={getTransactionAccountDraftFromTransactionAccount(
                    balanceAdjustment.account,
                  )}
                  balanceEvent={balanceAdjustment.account}
                  change={balanceAdjustment.amount}
                />
              ) : undefined
            }
            headerContent={
              !canWrite ||
              (!transactionAccountingPeriod.isOpen &&
                makeRecurringUrl === null) ? undefined : (
                <TransactionDetailsMenu
                  transaction={transaction}
                  isPeriodOpen={transactionAccountingPeriod.isOpen}
                  editUrl={editUrl}
                  makeRecurringUrl={makeRecurringUrl}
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
          />
        </PostingDateReporterContext.Provider>
      </PostingAccountingPeriodContext.Provider>
    </TransactionTypeContext.Provider>
  );
};

export default ViewTransactionForm;
