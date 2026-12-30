import type { JSX } from "react";
import RecurringChargeForm from "@/recurring-charges/RecurringChargeForm";
import getRecurringCharge from "@/recurring-charges/getRecurringCharge";
import getRecurringChargeFormData from "@/recurring-charges/getRecurringChargeFormData";
import { redirect } from "next/navigation";
import routes from "@/recurring-charges/routes";

/**
 * Page for editing a recurring charge.
 */
const RecurringChargeEditPage = async function ({
  params,
}: {
  readonly params: Promise<{ readonly recurringChargeId: string }>;
}): Promise<JSX.Element> {
  const { recurringChargeId } = await params;
  const [formData, recurringCharge] = await Promise.all([
    getRecurringChargeFormData(),
    getRecurringCharge(recurringChargeId),
  ]);
  if (recurringCharge === null) {
    redirect(routes.workspace());
  }
  // One that ended has no schedule to edit until it resumes
  if (recurringCharge.nextDate === null) {
    redirect(routes.detail(recurringCharge.id));
  }
  return (
    <RecurringChargeForm {...formData} recurringCharge={recurringCharge} />
  );
};

export default RecurringChargeEditPage;
