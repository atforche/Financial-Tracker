import {
  getLocationFundSuggestions,
  getTransactionWorkspaceReferenceData,
} from "@/transactions/workspace/getTransactionWorkspaceData";
import CreateTransactionForm from "@/transactions/workspace/CreateTransactionForm";
import type { JSX } from "react";
import PageLayout from "@/framework/view/PageLayout";
import TransactionWorkspacePageHeader from "@/transactions/workspace/TransactionWorkspacePageHeader";
import type { TransactionWorkspaceSearchParams } from "@/transactions/workspace/TransactionWorkspace";
import getTransactionPageBackLink from "@/transactions/workspace/getTransactionPageBackLink";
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
  delete workspaceSearchParams.recurringChargeId;
  delete workspaceSearchParams.recurringChargeDate;
  const { recurringChargeId, recurringChargeDate } = resolvedSearchParams;
  const { returnUrl } = workspaceSearchParams;
  const [
    {
      openAccountingPeriods,
      accounts,
      funds,
      fundGoals,
      expectedIncomeSources,
      locations,
      outstandingCharges,
    },
    fundSuggestions,
  ] = await Promise.all([
    getTransactionWorkspaceReferenceData(),
    getLocationFundSuggestions(),
  ]);

  const linkedPeriodIds = toRepeatedSearchParams(
    workspaceSearchParams.accountingPeriodIds,
  );
  const linkedAccountIds = toRepeatedSearchParams(
    workspaceSearchParams.accountIds,
  );
  const workspaceUrl = routes.workspace(workspaceSearchParams);
  const enteredCharge =
    outstandingCharges.find(
      ({ recurringCharge, date }) =>
        recurringCharge.id === recurringChargeId &&
        date === recurringChargeDate,
    ) ?? null;
  const [year, month] = (enteredCharge?.date ?? "").split("-").map(Number);
  const chargePeriod = openAccountingPeriods.find(
    (period) => period.year === year && period.month === month,
  );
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
          chargePeriod?.id ??
          (linkedPeriodIds.length === 1 ? (linkedPeriodIds[0] ?? null) : null)
        }
        linkedAccountId={
          linkedAccountIds.length === 1 ? (linkedAccountIds[0] ?? null) : null
        }
        outstandingCharges={outstandingCharges}
        enteredCharge={enteredCharge}
      />
    </PageLayout>
  );
};

export default TransactionWorkspaceCreatePage;
