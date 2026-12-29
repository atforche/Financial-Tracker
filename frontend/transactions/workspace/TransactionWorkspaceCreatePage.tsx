import {
  getLocationFundSuggestions,
  getTransactionById,
  getTransactionWorkspaceReferenceData,
} from "@/transactions/workspace/getTransactionWorkspaceData";
import CreateTransactionForm from "@/transactions/workspace/CreateTransactionForm";
import type { JSX } from "react";
import PageLayout from "@/framework/view/PageLayout";
import TransactionWorkspacePageHeader from "@/transactions/workspace/TransactionWorkspacePageHeader";
import type { TransactionWorkspaceSearchParams } from "@/transactions/workspace/TransactionWorkspace";
import { asAccountTransaction } from "@/transactions/types";
import getTransactionPageBackLink from "@/transactions/workspace/getTransactionPageBackLink";
import isEntityId from "@/framework/data/isEntityId";
import routes from "@/transactions/routes";
import { toRepeatedSearchParams } from "@/framework/routes/helpers";

/**
 * Props for the TransactionWorkspaceCreatePage component.
 */
interface TransactionWorkspaceCreatePageProps {
  readonly searchParams: Promise<TransactionWorkspaceSearchParams>;
}

/**
 * Page for creating a new transaction within the workspace.
 */
const TransactionWorkspaceCreatePage = async function ({
  searchParams,
}: TransactionWorkspaceCreatePageProps): Promise<JSX.Element> {
  const resolvedSearchParams = await searchParams;
  const workspaceSearchParams = { ...resolvedSearchParams };
  delete workspaceSearchParams.selectedTransactionId;
  delete workspaceSearchParams.repeatTransactionId;
  delete workspaceSearchParams.repeatAmount;
  delete workspaceSearchParams.repeatDate;
  const {
    repeatTransactionId = "",
    repeatAmount,
    repeatDate,
  } = resolvedSearchParams;
  const { returnUrl } = workspaceSearchParams;
  const [
    {
      openAccountingPeriods,
      accounts,
      funds,
      fundGoals,
      expectedIncomeSources,
      locations,
    },
    fundSuggestions,
    repeatedTransaction,
  ] = await Promise.all([
    getTransactionWorkspaceReferenceData(),
    getLocationFundSuggestions(),
    isEntityId(repeatTransactionId)
      ? getTransactionById(repeatTransactionId)
      : null,
  ]);

  const linkedPeriodIds = toRepeatedSearchParams(
    workspaceSearchParams.accountingPeriodIds,
  );
  const linkedAccountIds = toRepeatedSearchParams(
    workspaceSearchParams.accountIds,
  );
  const workspaceUrl = routes.workspace(workspaceSearchParams);
  const repeatedAccountTransaction =
    repeatedTransaction === null
      ? null
      : asAccountTransaction(repeatedTransaction);
  const back = getTransactionPageBackLink(returnUrl, workspaceUrl);

  return (
    <PageLayout>
      <TransactionWorkspacePageHeader
        backHref={back.href}
        backLabel={back.label}
        title="Create Transaction"
      />
      <CreateTransactionForm
        accountingPeriods={openAccountingPeriods}
        accounts={accounts}
        funds={funds}
        fundGoals={fundGoals}
        expectedIncomeSources={expectedIncomeSources}
        locations={locations}
        fundSuggestions={fundSuggestions}
        redirectUrl={workspaceUrl}
        linkedAccountingPeriodId={
          linkedPeriodIds.length === 1 ? (linkedPeriodIds[0] ?? null) : null
        }
        linkedAccountId={
          linkedAccountIds.length === 1 ? (linkedAccountIds[0] ?? null) : null
        }
        repeated={
          repeatedAccountTransaction === null
            ? null
            : {
                transaction: repeatedAccountTransaction,
                keepsAmount: repeatAmount === "true",
                expectedDate: repeatDate ?? null,
              }
        }
      />
    </PageLayout>
  );
};

export default TransactionWorkspaceCreatePage;
