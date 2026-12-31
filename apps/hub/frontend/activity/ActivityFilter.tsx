"use client";

import {
  ComboBoxEntryField,
  type ComboBoxOption,
} from "@shared/ui/forms/ComboBoxEntryField";
import type { JSX } from "react";
import ResetFiltersButton from "@shared/ui/view/ResetFiltersButton";
import { Stack } from "@mui/material";
import useSearchParamUpdater from "@shared/ui/routes/useSearchParamUpdater";
import { useSearchParams } from "next/navigation";

const filterNames = ["user", "app", "action"] as const;

/**
 * Filters the activity log by user, app, and kind of change, kept in the URL.
 */
const ActivityFilter = function ({
  users,
  apps,
  actions,
}: {
  readonly users: ComboBoxOption<string>[];
  readonly apps: ComboBoxOption<string>[];
  readonly actions: ComboBoxOption<string>[];
}): JSX.Element {
  const searchParams = useSearchParams();
  const updateSearchParams = useSearchParamUpdater(["page"]);
  const options = { user: users, app: apps, action: actions };
  const labels = { user: "User", app: "App", action: "Change" };

  return (
    <Stack
      direction={{ xs: "column", sm: "row" }}
      spacing={1.5}
      sx={{ alignItems: { sm: "center" }, width: "100%" }}
    >
      {filterNames.map((name) => {
        const value = searchParams.get(name) ?? "";
        return (
          <Stack key={name} sx={{ minWidth: 200 }}>
            <ComboBoxEntryField
              label={labels[name]}
              size="small"
              options={options[name]}
              value={
                options[name].find((option) => option.value === value) ?? null
              }
              setValue={(option) => {
                updateSearchParams((params) => {
                  if (option?.value === null || option?.value === undefined) {
                    params.delete(name);
                  } else {
                    params.set(name, option.value);
                  }
                });
              }}
            />
          </Stack>
        );
      })}
      <ResetFiltersButton
        active={filterNames.some(
          (name) => (searchParams.get(name) ?? "") !== "",
        )}
        onClick={() => {
          updateSearchParams((params) => {
            filterNames.forEach((name) => {
              params.delete(name);
            });
          });
        }}
      />
    </Stack>
  );
};

export default ActivityFilter;
