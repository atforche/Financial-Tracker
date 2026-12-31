import type { JSX } from "react";
import PageLayout from "@shared/ui/view/PageLayout";
import WorkspaceEmptyState from "@shared/ui/view/WorkspaceEmptyState";

/**
 * Shown in place of an administration page to a user who isn't an administrator.
 */
const AdministratorsOnly = function (): JSX.Element {
  return (
    <PageLayout>
      <WorkspaceEmptyState
        title="Administrators Only"
        message="Only administrators can manage users and see their activity."
      />
    </PageLayout>
  );
};

export default AdministratorsOnly;
