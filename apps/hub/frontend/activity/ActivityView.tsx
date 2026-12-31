import { activityNames, appNames } from "@/activity/activityNames";
import {
  getPageOffset,
  normalizePageValue,
  rowsPerPage,
} from "@shared/ui/view/pagination";
import ActivityFilter from "@/activity/ActivityFilter";
import ActivityTable from "@/activity/ActivityTable";
import AdministratorsOnly from "@/framework/auth/AdministratorsOnly";
import { AuditActionModel } from "@/framework/data/api";
import type { JSX } from "react";
import PageLayout from "@shared/ui/view/PageLayout";
import WorkspaceHeader from "@shared/ui/view/WorkspaceHeader";
import auditActionLabels from "@/activity/auditActionLabels";
import createApiClient from "@/framework/data/createApiClient";
import getCurrentUser from "@/framework/auth/currentUser";
import parseEnumValue from "@shared/ui/data/parseEnumValue";
import unwrapApiResponse from "@shared/ui/data/unwrapApiResponse";

/**
 * Search parameters of the activity page.
 */
interface ActivitySearchParams {
  user?: string;
  app?: string;
  action?: string;
  page?: string;
}

/**
 * Administrators' view of the audit log, newest first, filtered by user, app, and kind of change.
 */
const ActivityView = async function ({
  searchParams,
}: {
  readonly searchParams: Promise<ActivitySearchParams>;
}): Promise<JSX.Element> {
  if ((await getCurrentUser())?.user.isAdministrator !== true) {
    return <AdministratorsOnly />;
  }
  const { user, app, action, page } = await searchParams;
  const parsedAction = parseEnumValue(AuditActionModel, action ?? "");
  const client = await createApiClient();
  const [events, users, invitations, apps] = await Promise.all([
    client.GET("/activity", {
      params: {
        query: {
          ...(user === undefined || user === "" ? {} : { UserId: user }),
          ...(app === undefined || app === "" ? {} : { AppId: app }),
          ...(parsedAction === null ? {} : { Action: parsedAction }),
        },
      },
    }),
    client.GET("/users"),
    client.GET("/invitations"),
    client.GET("/apps"),
  ]);
  const userList = unwrapApiResponse(users, "Failed to fetch the users").items;
  const appList = unwrapApiResponse(apps, "Failed to fetch the apps").items;
  const eventList = unwrapApiResponse(
    events,
    "Failed to fetch the activity",
  ).items;
  const offset = getPageOffset(normalizePageValue(page));
  const names = activityNames(
    userList,
    unwrapApiResponse(invitations, "Failed to fetch the invitations").items,
  );

  return (
    <PageLayout>
      <WorkspaceHeader title="Activity" action={null}>
        <ActivityFilter
          users={userList.map((entry) => ({
            label: names[entry.id] ?? entry.email,
            value: entry.id,
          }))}
          apps={appList.map((entry) => ({
            label: entry.name,
            value: entry.id,
          }))}
          actions={Object.values(AuditActionModel).map((value) => ({
            label: auditActionLabels[value],
            value,
          }))}
        />
      </WorkspaceHeader>
      <ActivityTable
        events={eventList.slice(offset, offset + rowsPerPage)}
        totalCount={eventList.length}
        names={names}
        appNames={appNames(appList)}
      />
    </PageLayout>
  );
};

export default ActivityView;
