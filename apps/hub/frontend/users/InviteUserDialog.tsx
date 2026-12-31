"use client";

import {
  Alert,
  Button,
  Checkbox,
  FormControlLabel,
  Stack,
} from "@mui/material";
import {
  ComboBoxEntryField,
  type ComboBoxOption,
} from "@shared/ui/forms/ComboBoxEntryField";
import { type InvitationResult, createInvitation } from "@/users/actions";
import { type JSX, useState, useTransition } from "react";
import type { App } from "@/users/types";
import DateEntryField from "@shared/ui/forms/DateEntryField";
import type { Dayjs } from "dayjs";
import ErrorAlert from "@shared/ui/alerts/ErrorAlert";
import FormDialog from "@shared/ui/dialog/FormDialog";
import PersonAdd from "@mui/icons-material/PersonAdd";
import StringEntryField from "@shared/ui/forms/StringEntryField";
import roleLabel from "@/users/roleLabel";

/**
 * Returns the role choices for an app, with "No access" first.
 */
const roleOptions = function (app: App): ComboBoxOption<string>[] {
  return [
    { label: "No access", value: null },
    ...app.roles.map((role) => ({ label: roleLabel(role), value: role })),
  ];
};

/**
 * Invites someone by email, choosing whether they administer the suite, their role in each app, and an optional
 * expiry. The hub sends no email, so the dialog says to tell them.
 */
const InviteUserDialog = function ({
  apps,
}: {
  readonly apps: readonly App[];
}): JSX.Element {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [isAdministrator, setIsAdministrator] = useState(false);
  const [roles, setRoles] = useState<Readonly<Record<string, string | null>>>(
    {},
  );
  const [expiresAt, setExpiresAt] = useState<Dayjs | null>(null);
  const [result, setResult] = useState<InvitationResult | null>(null);
  const [pending, startTransition] = useTransition();

  const close = function (): void {
    setOpen(false);
    setEmail("");
    setIsAdministrator(false);
    setRoles({});
    setExpiresAt(null);
    setResult(null);
  };

  const submit = function (): void {
    startTransition(async () => {
      const outcome = await createInvitation({
        email,
        isAdministrator,
        grants: Object.entries(roles).flatMap(([appId, role]) =>
          role === null ? [] : [{ appId, role }],
        ),
        expiresAt: expiresAt?.endOf("day").toISOString() ?? null,
      });
      if (outcome.succeeded) {
        close();
      } else {
        setResult(outcome);
      }
    });
  };

  return (
    <>
      <Button
        variant="contained"
        startIcon={<PersonAdd />}
        onClick={() => {
          setOpen(true);
        }}
      >
        Invite User
      </Button>
      <FormDialog
        open={open}
        title="Invite User"
        onClose={close}
        pending={pending}
        submitLabel="Invite"
        onSubmit={submit}
        canSubmit={email.trim() !== ""}
      >
        <Stack spacing={2}>
          <Alert severity="info">
            The hub sends no email. Once invited, tell them to sign in with this
            Google account.
          </Alert>
          <ErrorAlert
            errorMessage={result?.errorTitle ?? null}
            unmappedErrors={result?.unmappedErrors ?? null}
          />
          <StringEntryField
            label="Email"
            value={email}
            setValue={setEmail}
            errorMessage={result?.email ?? null}
            autoFocus
          />
          <FormControlLabel
            control={
              <Checkbox
                checked={isAdministrator}
                onChange={(event) => {
                  setIsAdministrator(event.target.checked);
                }}
              />
            }
            label="Administrator"
          />
          {apps.map((app) => {
            const options = roleOptions(app);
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
          <DateEntryField
            label="Expires (optional)"
            value={expiresAt}
            setValue={setExpiresAt}
            errorMessage={result?.expiresAt ?? null}
          />
        </Stack>
      </FormDialog>
    </>
  );
};

export default InviteUserDialog;
