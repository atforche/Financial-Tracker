import AccessDeniedView from "@shared/ui/view/AccessDeniedView";
import type { JSX } from "react";
import signOutAction from "@/framework/auth/signOutAction";

/**
 * Explains a sign-in the hub refused, such as for a user without access to the Financial Tracker.
 */
const AccessDeniedPage = function (): JSX.Element {
  return (
    <AccessDeniedView appName="Financial Tracker" onSignOut={signOutAction} />
  );
};

export default AccessDeniedPage;
