import AccessDeniedView from "@shared/ui/view/AccessDeniedView";
import type { JSX } from "react";
import signOutAction from "@/framework/auth/signOutAction";

/**
 * Explains a sign-in the identity service refused, such as for a disabled user.
 */
const AccessDeniedPage = function (): JSX.Element {
  return <AccessDeniedView appName="Forche Apps" onSignOut={signOutAction} />;
};

export default AccessDeniedPage;
