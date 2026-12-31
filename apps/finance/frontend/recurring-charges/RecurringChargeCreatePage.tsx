import type { JSX } from "react";
import type { RecurringChargeCreateSearchParams } from "@/recurring-charges/routes";
import RecurringChargeForm from "@/recurring-charges/RecurringChargeForm";
import { createSuggestionFromTransaction } from "@/recurring-charges/helpers";
import getRecurringChargeFormData from "@/recurring-charges/getRecurringChargeFormData";
import getRecurringChargeSuggestions from "@/recurring-charges/getRecurringChargeSuggestions";
import { getReturnLinkTarget } from "@/framework/routes/returnLinks";
import { getTransactionById } from "@/transactions/workspace/getTransactionWorkspaceData";
import isEntityId from "@shared/ui/data/isEntityId";

/**
 * Page for setting up a recurring charge, from a past payment if there is one.
 */
const RecurringChargeCreatePage = async function ({
  searchParams,
}: {
  readonly searchParams: Promise<RecurringChargeCreateSearchParams>;
}): Promise<JSX.Element> {
  const { transactionId = "", returnUrl } = await searchParams;
  const [formData, suggestions, transaction] = await Promise.all([
    getRecurringChargeFormData(),
    transactionId === "" ? [] : getRecurringChargeSuggestions(),
    isEntityId(transactionId) ? getTransactionById(transactionId) : null,
  ]);
  return (
    <RecurringChargeForm
      {...formData}
      recurringCharge={null}
      suggestion={
        suggestions.find(({ transactionIds }) =>
          transactionIds.includes(transactionId),
        ) ??
        (transaction === null
          ? null
          : createSuggestionFromTransaction(transaction))
      }
      returnLink={getReturnLinkTarget(returnUrl)}
    />
  );
};

export default RecurringChargeCreatePage;
