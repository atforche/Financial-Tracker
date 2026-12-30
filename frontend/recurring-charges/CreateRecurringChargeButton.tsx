"use client";

import ActionIconButton from "@/framework/view/ActionIconButton";
import type { JSX } from "react";
import routes from "@/recurring-charges/routes";
import { useWriteAccess } from "@/framework/auth/ApplicationUserProvider";

/**
 * Opens the form for setting up a recurring charge.
 */
const CreateRecurringChargeButton = function (): JSX.Element | null {
  return useWriteAccess() ? (
    <ActionIconButton
      action="add"
      label="Create recurring charge"
      href={routes.create({})}
    />
  ) : null;
};

export default CreateRecurringChargeButton;
