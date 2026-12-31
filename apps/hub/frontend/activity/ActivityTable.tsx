"use client";

import PagedTable, { type PagedTableColumn } from "@shared/ui/view/PagedTable";
import type { AuditEvent } from "@/users/types";
import type { JSX } from "react";
import auditActionLabels from "@/activity/auditActionLabels";
import roleLabel from "@/users/roleLabel";

/**
 * Returns how a change is shown: its old and new values, such as a role, where the event has them.
 */
const describeChange = function (event: AuditEvent): string {
  const previous = event.previousValue ?? null;
  const next = event.newValue ?? null;
  if (previous !== null && next !== null) {
    return `${roleLabel(previous)} → ${roleLabel(next)}`;
  }
  return roleLabel(next ?? previous ?? "");
};

/**
 * Lists audit events newest first, naming who acted, whom or what it was about, and the app.
 */
const ActivityTable = function ({
  events,
  totalCount,
  names,
  appNames,
  title = "Activity",
  pageParamName = "page",
}: {
  readonly events: readonly AuditEvent[];
  readonly totalCount: number;

  /**
   * Display names of users and invitations, by id, for the actor and target columns.
   */
  readonly names: Readonly<Record<string, string>>;
  readonly appNames: Readonly<Record<string, string>>;
  readonly title?: string;
  readonly pageParamName?: string;
}): JSX.Element {
  const nameOf = function (id: string | null | undefined): string {
    return id === null || id === undefined ? "—" : (names[id] ?? "Unknown");
  };
  const columns: readonly PagedTableColumn<AuditEvent>[] = [
    {
      name: "occurredAt",
      header: "When",
      getValue: (event) =>
        new Date(event.occurredAt).toLocaleString("en-US", {
          dateStyle: "medium",
          timeStyle: "short",
        }),
      width: "minmax(0, 1.3fr)",
    },
    {
      name: "action",
      header: "What",
      getValue: (event) => auditActionLabels[event.action],
      width: "minmax(0, 1.3fr)",
    },
    {
      name: "target",
      header: "Who",
      getValue: (event) =>
        nameOf(event.targetUserId ?? event.targetInvitationId),
      width: "minmax(0, 1.5fr)",
    },
    {
      name: "app",
      header: "App",
      getValue: (event) =>
        event.appId === null ? "—" : (appNames[event.appId] ?? event.appId),
      width: "minmax(0, 1fr)",
      hideOnMobile: true,
    },
    {
      name: "change",
      header: "Change",
      getValue: describeChange,
      width: "minmax(0, 1fr)",
      hideOnMobile: true,
    },
    {
      name: "actor",
      header: "By",
      getValue: (event) => nameOf(event.actorUserId),
      width: "minmax(0, 1.3fr)",
      hideOnMobile: true,
    },
  ];
  return (
    <PagedTable
      title={title}
      columns={columns}
      data={events}
      getKey={(event) => event.id}
      totalCount={totalCount}
      pageParamName={pageParamName}
      emptyState={{
        title: "No Activity",
        description: "Nothing has been changed that matches these filters.",
      }}
    />
  );
};

export default ActivityTable;
