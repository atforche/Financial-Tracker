import {
  getTransactionById,
  getTransactionWorkspaceReferenceData,
} from "@/transactions/workspace/getTransactionWorkspaceData";
import type { JSX } from "react";
import PageLayout from "@/framework/view/PageLayout";
import TransactionWorkspacePageHeader from "@/transactions/workspace/TransactionWorkspacePageHeader";
import type { TransactionWorkspaceSearchParams } from "@/transactions/workspace/TransactionWorkspace";
import UpdateTransactionForm from "@/transactions/workspace/UpdateTransactionForm";
import { asAccountTransaction } from "@/transactions/types";
import getFullyPostedTransaction from "@/transactions/workspace/getFullyPostedTransaction";
import { getPostedTransactionAccounts } from "@/transactions/postingHelpers";
import getRecurringCharge from "@/recurring-charges/getRecurringCharge";
import getTransactionPageBackLink from "@/transactions/workspace/getTransactionPageBackLink";
import { redirect } from "next/navigation";
import routes from "@/transactions/routes";

/**
 * Props for the TransactionWorkspaceEditPage component.
 */
interface TransactionWorkspaceEditPageProps {
  readonly params: Promise<{
    transactionId: string;
  }>;
  readonly searchParams: Promise<TransactionWorkspaceSearchParams>;
}

/**
 * Page for editing a single transaction within the workspace.
 */
const TransactionWorkspaceEditPage = async function ({
  params,
  searchParams,
}: TransactionWorkspaceEditPageProps): Promise<JSX.Element> {
  const { transactionId } = await params;
  const resolvedSearchParams = await searchParams;
  const workspaceSearchParams = { ...resolvedSearchParams };
  delete workspaceSearchParams.selectedTransactionId;
  const { returnUrl } = workspaceSearchParams;
  const [referenceData, transaction] = await Promise.all([
    getTransactionWorkspaceReferenceData(),
    getTransactionById(transactionId),
  ]);

  const selectedWorkspaceSearchParams: TransactionWorkspaceSearchParams = {
    ...workspaceSearchParams,
    selectedTransactionId: transactionId,
  };
  const workspaceUrl = routes.workspace(selectedWorkspaceSearchParams);
  const back = getTransactionPageBackLink(returnUrl, workspaceUrl);

  if (transaction === null) {
    redirect(back.href);
  }

  // Transactions that are posted or in a closed period can't be changed, only viewed
  const transactionAccountingPeriod = referenceData.openAccountingPeriods.find(
    (period) => period.id === transaction.accountingPeriodId,
  );
  if (
    transactionAccountingPeriod === undefined ||
    getPostedTransactionAccounts(transaction).length > 0
  ) {
    redirect(
      routes.workspaceDetail(transactionId, selectedWorkspaceSearchParams),
    );
  }

  const link = asAccountTransaction(transaction)?.recurringCharge ?? null;
  const [fullyPostedTransaction, recurringCharge] = await Promise.all([
    getFullyPostedTransaction(transaction),
    link === null ? null : getRecurringCharge(link.recurringChargeId),
  ]);

  return (
    <PageLayout>
      <TransactionWorkspacePageHeader
        backHref={back.href}
        backLabel={back.label}
        title="Edit Transaction"
      />
      <UpdateTransactionForm
        transaction={transaction}
        fullyPostedTransaction={fullyPostedTransaction}
        transactionAccountingPeriod={transactionAccountingPeriod}
        accounts={referenceData.accounts}
        funds={referenceData.funds}
        fundGoals={referenceData.fundGoals}
        expectedIncomeSources={referenceData.expectedIncomeSources}
        locations={referenceData.locations}
        outstandingCharges={referenceData.outstandingCharges}
        savedCharge={
          link === null || recurringCharge === null
            ? null
            : { recurringCharge, date: link.date }
        }
        redirectUrl={routes.workspaceDetail(
          transaction.id,
          selectedWorkspaceSearchParams,
        )}
      />
    </PageLayout>
  );
};

export default TransactionWorkspaceEditPage;
