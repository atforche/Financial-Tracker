"use client";

import type { App, User } from "@/users/types";
import {
  Button,
  FormControlLabel,
  Stack,
  Switch,
  Typography,
} from "@mui/material";
import {
  ComboBoxEntryField,
  type ComboBoxOption,
} from "@shared/ui/forms/ComboBoxEntryField";
import { type JSX, useState, useTransition } from "react";
import { setAdministrator, setGrant, setUserEnabled } from "@/users/actions";
import ContentSurface from "@shared/ui/view/ContentSurface";
import ErrorAlert from "@shared/ui/alerts/ErrorAlert";
import { UserStatusModel } from "@/framework/data/api";
import roleLabel from "@/users/roleLabel";

/**
 * Changes what a user may do: administer the suite, sign in at all, and their role in each app. Each change saves at
 * once. The last active administrator can't lose the flag or be disabled, which the panel says beside the controls.
 */
const UserAccessPanel = function ({
  user,
  apps,
  isLastAdministrator,
}: {
  readonly user: User;
  readonly apps: readonly App[];
  readonly isLastAdministrator: boolean;
}): JSX.Element {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const isActive = user.status === UserStatusModel.Active;
  const run = function (change: () => Promise<string | null>): void {
    startTransition(async () => {
      setError(await change());
    });
  };

  return (
    <ContentSurface>
      <Stack spacing={3}>
        <ErrorAlert errorMessage={error} unmappedErrors={null} />
        <Stack spacing={1}>
          <Typography variant="h6">Access</Typography>
          <FormControlLabel
            control={
              <Switch
                checked={user.isAdministrator}
                disabled={
                  pending || (user.isAdministrator && isLastAdministrator)
                }
                onChange={(event) => {
                  const { checked } = event.target;
                  run(async () => setAdministrator(user.id, checked));
                }}
              />
            }
            label="Administrator"
          />
          {isLastAdministrator ? (
            <Typography variant="body2" color="text.secondary">
              This is the only active administrator, so they keep the flag and
              can&apos;t be disabled until someone else is made an
              administrator.
            </Typography>
          ) : null}
        </Stack>
        <Stack spacing={2}>
          <Typography variant="h6">Apps</Typography>
          {apps.map((app) => {
            const options: ComboBoxOption<string>[] = [
              { label: "No access", value: null },
              ...app.roles.map((role) => ({
                label: roleLabel(role),
                value: role,
              })),
            ];
            const current =
              user.grants.find((grant) => grant.appId === app.id)?.role ?? null;
            return (
              <ComboBoxEntryField
                key={app.id}
                label={app.name}
                options={options}
                value={
                  options.find((option) => option.value === current) ?? null
                }
                setValue={(option) => {
                  const role = option?.value ?? null;
                  if (role !== current) {
                    run(async () => setGrant(user.id, app.id, role));
                  }
                }}
                disableClearable
              />
            );
          })}
        </Stack>
        <Stack spacing={1} sx={{ alignItems: "flex-start" }}>
          <Typography variant="h6">Sign-in</Typography>
          <Typography variant="body2" color="text.secondary">
            {isActive
              ? "A disabled user can't sign in to any app, and keeps their access for when they're enabled again."
              : "This user can't sign in. Enabling them restores the access they had."}
          </Typography>
          <Button
            variant="outlined"
            color={isActive ? "error" : "primary"}
            disabled={pending || (isActive && isLastAdministrator)}
            onClick={() => {
              run(async () => setUserEnabled(user.id, !isActive));
            }}
          >
            {isActive ? "Disable" : "Enable"}
          </Button>
        </Stack>
      </Stack>
    </ContentSurface>
  );
};

export default UserAccessPanel;
