"use client";

import type { App, User } from "@/users/types";
import { Checkbox, FormControlLabel, Stack, Typography } from "@mui/material";
import {
  ComboBoxEntryField,
  type ComboBoxOption,
} from "@shared/ui/forms/ComboBoxEntryField";
import { type JSX, useState, useTransition } from "react";
import { setAdministrator, setGrant, setUserEnabled } from "@/users/actions";
import ActionIconButton from "@shared/ui/view/ActionIconButton";
import ConfirmActionDialog from "@shared/ui/dialog/ConfirmActionDialog";
import ErrorAlert from "@shared/ui/alerts/ErrorAlert";
import FormDialog from "@shared/ui/dialog/FormDialog";
import { UserStatusModel } from "@/framework/data/api";
import roleLabel from "@/users/roleLabel";

/**
 * Returns a user's role in each app, with null for no access.
 */
const currentRoles = function (
  user: User,
  apps: readonly App[],
): Record<string, string | null> {
  return Object.fromEntries(
    apps.map((app) => [
      app.id,
      user.grants.find((grant) => grant.appId === app.id)?.role ?? null,
    ]),
  );
};

/**
 * The user page's actions: editing what the user may do, and disabling or enabling their sign-in. The only active
 * administrator keeps the flag and can't be disabled, which the controls say.
 */
const UserActions = function ({
  user,
  apps,
  isLastAdministrator,
}: {
  readonly user: User;
  readonly apps: readonly App[];
  readonly isLastAdministrator: boolean;
}): JSX.Element {
  const [editOpen, setEditOpen] = useState(false);
  const [isAdministrator, setIsAdministrator] = useState(user.isAdministrator);
  const [roles, setRoles] = useState(currentRoles(user, apps));
  const [error, setError] = useState<string | null>(null);
  const [statusSucceeded, setStatusSucceeded] = useState(false);
  const [pending, startTransition] = useTransition();
  const isActive = user.status === UserStatusModel.Active;

  const openEdit = function (): void {
    setIsAdministrator(user.isAdministrator);
    setRoles(currentRoles(user, apps));
    setError(null);
    setEditOpen(true);
  };

  const saveAccess = function (): void {
    startTransition(async () => {
      const previous = currentRoles(user, apps);
      if (isAdministrator !== user.isAdministrator) {
        const failure = await setAdministrator(user.id, isAdministrator);
        if (failure !== null) {
          setError(failure);
          return;
        }
      }
      for (const app of apps) {
        const role = roles[app.id] ?? null;
        if (role !== (previous[app.id] ?? null)) {
          // Stops at the first refusal, so the error says which change failed.
          // eslint-disable-next-line no-await-in-loop
          const failure = await setGrant(user.id, app.id, role);
          if (failure !== null) {
            setError(failure);
            return;
          }
        }
      }
      setEditOpen(false);
    });
  };

  return (
    <Stack direction="row" spacing={0.5} sx={{ alignItems: "center" }}>
      <ActionIconButton action="edit" label="Edit access" onClick={openEdit} />
      <ConfirmActionDialog
        trigger={(openDialog) => (
          <ActionIconButton
            action={isActive ? "disable" : "enable"}
            label={
              isLastAdministrator
                ? "The only active administrator can't be disabled"
                : isActive
                  ? "Disable user"
                  : "Enable user"
            }
            disabled={isLastAdministrator}
            onClick={() => {
              setError(null);
              setStatusSucceeded(false);
              openDialog();
            }}
          />
        )}
        title={isActive ? "Disable User" : "Enable User"}
        confirmationCopy={
          isActive
            ? "They won't be able to sign in to any app, and keep their access for when they're enabled again."
            : "They'll be able to sign in again, with the access they had."
        }
        confirmLabel={isActive ? "Disable" : "Enable"}
        confirmButtonProps={{ color: isActive ? "error" : "primary" }}
        pending={pending}
        success={statusSucceeded}
        errorTitle={error}
        onConfirm={() => {
          startTransition(async () => {
            const failure = await setUserEnabled(user.id, !isActive);
            setError(failure);
            setStatusSucceeded(failure === null);
          });
        }}
      />
      <FormDialog
        open={editOpen}
        title="Edit Access"
        onClose={() => {
          setEditOpen(false);
        }}
        pending={pending}
        submitLabel="Save"
        onSubmit={saveAccess}
      >
        <Stack spacing={2}>
          <ErrorAlert errorMessage={error} unmappedErrors={null} />
          <Stack spacing={0.5}>
            <FormControlLabel
              control={
                <Checkbox
                  checked={isAdministrator}
                  disabled={isLastAdministrator}
                  onChange={(event) => {
                    setIsAdministrator(event.target.checked);
                  }}
                />
              }
              label="Administrator"
            />
            {isLastAdministrator ? (
              <Typography variant="body2" color="text.secondary">
                The only active administrator keeps the flag until someone else
                is made an administrator.
              </Typography>
            ) : null}
          </Stack>
          {apps.map((app) => {
            const options: ComboBoxOption<string>[] = [
              { label: "No access", value: null },
              ...app.roles.map((role) => ({
                label: roleLabel(role),
                value: role,
              })),
            ];
            return (
              <ComboBoxEntryField
                key={app.id}
                label={app.name}
                options={options}
                value={
                  options.find(
                    (option) => option.value === (roles[app.id] ?? null),
                  ) ?? null
                }
                setValue={(option) => {
                  setRoles({ ...roles, [app.id]: option?.value ?? null });
                }}
                disableClearable
              />
            );
          })}
        </Stack>
      </FormDialog>
    </Stack>
  );
};

export default UserActions;
