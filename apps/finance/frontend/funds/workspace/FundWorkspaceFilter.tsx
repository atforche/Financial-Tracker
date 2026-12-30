"use client";

import ActionIconButton from "@shared/ui/view/ActionIconButton";
import type { FundWorkspaceSearchParams } from "@/funds/workspace/types";
import type { JSX } from "react";
import ResetFiltersButton from "@shared/ui/view/ResetFiltersButton";
import SearchBar from "@shared/ui/view/SearchBar";
import WorkspaceHeader from "@shared/ui/view/WorkspaceHeader";
import propertyName from "@shared/ui/data/propertyName";
import routes from "@/funds/routes";
import useSearchParamUpdater from "@shared/ui/routes/useSearchParamUpdater";
import { useSearchParams } from "next/navigation";
import { useWriteAccess } from "@/framework/auth/ApplicationUserProvider";

/**
 * Props for the FundWorkspaceFilter component.
 */
interface FundWorkspaceFilterProps {
  readonly isInOnboardingMode: boolean;
}

/**
 * Renders the Funds workspace header with its search and primary action.
 */
const FundWorkspaceFilter = function ({
  isInOnboardingMode,
}: FundWorkspaceFilterProps): JSX.Element {
  const canWrite = useWriteAccess();
  const searchParams = useSearchParams();
  const updateParams = useSearchParamUpdater([]);
  const searchParamName = propertyName<FundWorkspaceSearchParams>("search");
  const hasSearch = (searchParams.get(searchParamName) ?? "").trim() !== "";
  const addFundHref = isInOnboardingMode
    ? routes.workspaceOnboard({})
    : routes.workspaceCreate({});

  return (
    <WorkspaceHeader
      title="Funds"
      action={
        canWrite ? (
          <ActionIconButton
            action="add"
            label={isInOnboardingMode ? "Onboard fund" : "Create fund"}
            href={addFundHref}
          />
        ) : null
      }
    >
      <SearchBar searchParamName={searchParamName} />
      <ResetFiltersButton
        active={hasSearch}
        onClick={() => {
          updateParams((params) => {
            params.delete(searchParamName);
          });
        }}
      />
    </WorkspaceHeader>
  );
};

export default FundWorkspaceFilter;
