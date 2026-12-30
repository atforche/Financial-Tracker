import {
  getTransactionById,
  getTransactionWorkspaceDetailReferenceData,
} from "@/transactions/workspace/getTransactionWorkspaceData";
import type { JSX } from "react";
import PageLayout from "@/framework/view/PageLayout";
import RecurringChargeSuggestionList from "@/recurring-charges/RecurringChargeSuggestionList";
import TransactionWorkspacePageHeader from "@/transactions/workspace/TransactionWorkspacePageHeader";
import type { TransactionWorkspaceSearchParams } from "@/transactions/workspace/TransactionWorkspace";
import ViewTransactionForm from "@/transactions/workspace/ViewTransactionForm";
import { createSuggestionFromTransaction } from "@/recurring-charges/helpers";
import getFullyPostedTransaction from "@/transactions/workspace/getFullyPostedTransaction";
import getRecurringChargeSuggestions from "@/recurring-charges/getRecurringChargeSuggestions";
import getTransactionPageBackLink from "@/transactions/workspace/getTransactionPageBackLink";
import recurringChargeRoutes from "@/recurring-charges/routes";
import { redirect } from "next/navigation";
import routes from "@/transactions/routes";

/**
 * Props for the TransactionWorkspaceDetailPage component.
 */
interface TransactionWorkspaceDetailPageProps {
  readonly params: Promise<{
    transactionId: string;
  }>;
  readonly searchParams: Promise<TransactionWorkspaceSearchParams>;
}

/**
 * Page for viewing details of a single transaction within the workspace.
 */
const TransactionWorkspaceDetailPage = async function ({
  params,
  searchParams,
}: TransactionWorkspaceDetailPageProps): Promise<JSX.Element> {
  const { transactionId } = await params;
  const resolvedSearchParams = await searchParams;
  const workspaceSearchParams = { ...resolvedSearchParams };
  delete workspaceSearchParams.selectedTransactionId;
  const { returnUrl } = workspaceSearchParams;
  const transaction = await getTransactionById(transactionId);

  const selectedWorkspaceSearchParams: TransactionWorkspaceSearchParams = {
    ...workspaceSearchParams,
    selectedTransactionId: transactionId,
  };
  const workspaceUrl = routes.workspace(selectedWorkspaceSearchParams);
  const back = getTransactionPageBackLink(returnUrl, workspaceUrl);

  if (transaction === null) {
    redirect(back.href);
  }

  // Only spending that doesn't pay a recurring charge yet can become one
  const canRecur = createSuggestionFromTransaction(transaction) !== null;
  const [referenceData, fullyPostedTransaction, suggestions] =
    await Promise.all([
      getTransactionWorkspaceDetailReferenceData(
        transaction.accountingPeriodId,
      ),
      getFullyPostedTransaction(transaction),
      canRecur ? getRecurringChargeSuggestions() : [],
    ]);
  const currentUrl = routes.workspaceDetail(
    transaction.id,
    selectedWorkspaceSearchParams,
  );

  return (
    <PageLayout>
      <TransactionWorkspacePageHeader
        backHref={back.href}
        backLabel={back.label}
        title="Transaction Details"
      />
      <RecurringChargeSuggestionList
        title="This looks recurring"
        suggestions={suggestions.filter(({ transactionIds }) =>
          transactionIds.includes(transaction.id),
        )}
        returnUrl={currentUrl}
      />
      <ViewTransactionForm
        transaction={transaction}
        fullyPostedTransaction={fullyPostedTransaction}
        transactionAccountingPeriod={referenceData.accountingPeriod}
        funds={referenceData.funds}
        fundGoals={referenceData.fundGoals}
        currentUrl={currentUrl}
        makeRecurringUrl={
          canRecur
            ? recurringChargeRoutes.create({
                transactionId: transaction.id,
                returnUrl: currentUrl,
              })
            : null
        }
        editUrl={routes.workspaceEdit(
          transaction.id,
          selectedWorkspaceSearchParams,
        )}
        deleteRedirectUrl={back.href}
      />
    </PageLayout>
  );
};

export default TransactionWorkspaceDetailPage;
