"use client";

import { Chip, Stack, Typography } from "@mui/material";
import { type JSX, useState, useTransition } from "react";
import PagedTable, { type PagedTableColumn } from "@shared/ui/view/PagedTable";
import type { RowStatus, UserRow } from "@/users/userRows";
import type { App } from "@/users/types";
import ErrorAlert from "@shared/ui/alerts/ErrorAlert";
import FormDialog from "@shared/ui/dialog/FormDialog";
import { revokeInvitation } from "@/users/actions";
import roleLabel from "@/users/roleLabel";
import { useRouter } from "next/navigation";

const statusChips: Readonly<
  Record<RowStatus, { label: string; color: "success" | "default" | "info" }>
> = {
  active: { label: "Active", color: "success" },
  disabled: { label: "Disabled", color: "default" },
  invited: { label: "Invited", color: "info" },
};

/**
 * Lists users and pending invitations, with a column per app showing each one's role there. A user opens their page;
 * an invitation offers to be revoked.
 */
const UsersTable = function ({
  rows,
  totalCount,
  apps,
}: {
  readonly rows: readonly UserRow[];
  readonly totalCount: number;
  readonly apps: readonly App[];
}): JSX.Element {
  const router = useRouter();
  const [invitation, setInvitation] = useState<UserRow | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const columns: PagedTableColumn<UserRow>[] = [
    {
      name: "name",
      header: "Name",
      getValue: (row) => row.name,
      width: "minmax(0, 2fr)",
    },
    {
      name: "status",
      header: "Status",
      getValue: (row) => (
        <Chip
          size="small"
          label={statusChips[row.status].label}
          color={statusChips[row.status].color}
        />
      ),
      width: "minmax(0, 1fr)",
    },
    {
      name: "administrator",
      header: "Administrator",
      getValue: (row) => (row.isAdministrator ? "Yes" : ""),
      width: "minmax(0, 1fr)",
      hideOnMobile: true,
    },
    ...apps.map((app): PagedTableColumn<UserRow> => ({
      name: `app-${app.id}`,
      header: app.name,
      getValue: (row): string => {
        const role = row.roles[app.id];
        return role === undefined ? "—" : roleLabel(role);
      },
      width: "minmax(0, 1fr)",
      hideOnMobile: true,
    })),
  ];

  return (
    <>
      <PagedTable
        title="Users"
        columns={columns}
        data={rows}
        getKey={(row) => row.key}
        onRowClick={(row) => {
          if (row.kind === "user") {
            router.push(`/users/${row.id}`);
          } else {
            setError(null);
            setInvitation(row);
          }
        }}
        totalCount={totalCount}
        pageParamName="page"
        emptyState={{
          title: "No Users Found",
          description: "No user or invitation matches these filters.",
        }}
      />
      <FormDialog
        open={invitation !== null}
        title="Revoke Invitation"
        onClose={() => {
          setInvitation(null);
        }}
        pending={pending}
        submitLabel="Revoke"
        submitButtonProps={{ color: "error" }}
        onSubmit={() => {
          if (invitation === null) {
            return;
          }
          startTransition(async () => {
            const failure = await revokeInvitation(invitation.id);
            setError(failure);
            if (failure === null) {
              setInvitation(null);
            }
          });
        }}
      >
        <Stack spacing={2}>
          <ErrorAlert errorMessage={error} unmappedErrors={null} />
          <Typography>
            {invitation?.email} will no longer be able to sign in with this
            invitation.
          </Typography>
        </Stack>
      </FormDialog>
    </>
  );
};

export default UsersTable;
