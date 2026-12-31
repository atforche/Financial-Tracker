"use client";

import {
  ComboBoxEntryField,
  type ComboBoxOption,
} from "@shared/ui/forms/ComboBoxEntryField";
import type { App } from "@/users/types";
import InviteUserDialog from "@/users/InviteUserDialog";
import type { JSX } from "react";
import ResetFiltersButton from "@shared/ui/view/ResetFiltersButton";
import SearchBar from "@shared/ui/view/SearchBar";
import { Stack } from "@mui/material";
import WorkspaceHeader from "@shared/ui/view/WorkspaceHeader";
import useSearchParamUpdater from "@shared/ui/routes/useSearchParamUpdater";
import { useSearchParams } from "next/navigation";

const statusOptions: ComboBoxOption<string>[] = [
  { label: "Active", value: "active" },
  { label: "Disabled", value: "disabled" },
  { label: "Invited", value: "invited" },
];

/**
 * Filters the users table by status and by access to an app, kept in the URL.
 */
const UsersFilter = function ({
  apps,
}: {
  readonly apps: readonly App[];
}): JSX.Element {
  const searchParams = useSearchParams();
  const updateSearchParams = useSearchParamUpdater(["page"]);
  const appOptions = apps.map((app): ComboBoxOption<string> => ({
    label: app.name,
    value: app.id,
  }));
  const status = searchParams.get("status") ?? "";
  const app = searchParams.get("app") ?? "";
  const setParam = function (name: string, value: string | null): void {
    updateSearchParams((params) => {
      if (value === null || value === "") {
        params.delete(name);
      } else {
        params.set(name, value);
      }
    });
  };

  return (
    <WorkspaceHeader title="Users" action={<InviteUserDialog apps={apps} />}>
      <Stack sx={{ minWidth: 200 }}>
        <ComboBoxEntryField
          label="Status"
          size="small"
          options={statusOptions}
          value={
            statusOptions.find((option) => option.value === status) ?? null
          }
          setValue={(option) => {
            setParam("status", option?.value ?? null);
          }}
        />
      </Stack>
      <Stack sx={{ minWidth: 200 }}>
        <ComboBoxEntryField
          label="App"
          size="small"
          options={appOptions}
          value={appOptions.find((option) => option.value === app) ?? null}
          setValue={(option) => {
            setParam("app", option?.value ?? null);
          }}
        />
      </Stack>
      <SearchBar searchParamName="search" pageParamName="page" />
      <ResetFiltersButton
        active={
          status !== "" ||
          app !== "" ||
          (searchParams.get("search") ?? "") !== ""
        }
        onClick={() => {
          updateSearchParams((params) => {
            params.delete("status");
            params.delete("app");
            params.delete("search");
          });
        }}
      />
    </WorkspaceHeader>
  );
};

export default UsersFilter;
