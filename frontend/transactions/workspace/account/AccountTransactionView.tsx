import { type AccountTransaction, TransactionType } from "@/transactions/types";
import AccountTransactionDestinationFrame from "@/transactions/workspace/account/AccountTransactionDestinationFrame";
import AccountTransactionSourceFrame from "@/transactions/workspace/account/AccountTransactionSourceFrame";
import type { ExpectedIncomeSource } from "@/accounting-periods/types";
import ExpectedIncomeSourceEntryField from "@/transactions/workspace/account/ExpectedIncomeSourceEntryField";
import type { FundGoalWithProgress } from "@/fund-goals/types";
import type { FundWithBalance } from "@/funds/types";
import IncomeItemSection from "@/transactions/workspace/account/IncomeItemSection";
import type { JSX } from "react";
import RecurringChargeEntryField from "@/recurring-charges/RecurringChargeEntryField";
import TransactionSourceDestinationLayout from "@/transactions/workspace/TransactionSourceDestinationLayout";
import { createAccountTransactionDraft } from "@/transactions/workspace/account/helpers";

/**
 * Props for the AccountTransactionView component.
 */
interface AccountTransactionViewProps {
  readonly accountTransaction: AccountTransaction;

  /**
   * The transaction with its unposted accounts posted, whose balances are shown.
   */
  readonly preview: AccountTransaction;
  readonly funds: FundWithBalance[];
  readonly fundGoals: FundGoalWithProgress[];
  readonly expectedIncomeSources: readonly ExpectedIncomeSource[];
}

/**
 * Displays a saved account transaction, with the controls for posting its accounts.
 */
const AccountTransactionView = function ({
  accountTransaction,
  preview,
  funds,
  fundGoals,
  expectedIncomeSources,
}: AccountTransactionViewProps): JSX.Element {
  const { source, destinations, payDetails } =
    createAccountTransactionDraft(accountTransaction);
  const { expectedIncomeSourceId, transactionType } = accountTransaction;
  const recurringCharge = accountTransaction.recurringCharge ?? null;
  return (
    <TransactionSourceDestinationLayout
      sourceFrame={
        <AccountTransactionSourceFrame
          transaction={accountTransaction}
          source={source}
          balanceEvent={preview.source.account ?? null}
          amount={accountTransaction.amount}
        >
          {transactionType === TransactionType.Income ? (
            <ExpectedIncomeSourceEntryField
              expectedIncomeSources={expectedIncomeSources}
              value={expectedIncomeSourceId}
              setValue={null}
            />
          ) : null}
          {payDetails === null ? null : (
            <>
              <IncomeItemSection
                title="Income Lines"
                items={payDetails.incomeLines}
              />
              {payDetails.incomeDeductions.length === 0 ? null : (
                <IncomeItemSection
                  title="Deductions"
                  items={payDetails.incomeDeductions}
                />
              )}
            </>
          )}
        </AccountTransactionSourceFrame>
      }
      destinationFrames={destinations.map((destination, index) => (
        <AccountTransactionDestinationFrame
          key={`destination-${index}`}
          type={transactionType}
          funds={funds}
          fundGoals={fundGoals}
          transaction={accountTransaction}
          destination={destination}
          balances={preview.destinations[index] ?? null}
          isPlanned={expectedIncomeSourceId !== null}
        >
          {index === 0 && recurringCharge !== null ? (
            <RecurringChargeEntryField
              value={recurringCharge}
              setValue={null}
            />
          ) : null}
        </AccountTransactionDestinationFrame>
      ))}
    />
  );
};

export default AccountTransactionView;
