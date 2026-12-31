import AccessDeniedView from "@/framework/auth/AccessDeniedView";
import type { JSX } from "react";

/**
 * Explains a sign-in the hub refused, such as for a user without access to the Financial Tracker.
 */
const AccessDeniedPage = function (): JSX.Element {
  return <AccessDeniedView />;
};

export default AccessDeniedPage;
