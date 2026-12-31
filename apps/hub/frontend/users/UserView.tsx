import { activityNames, appNames } from "@/activity/activityNames";
import { formatLongDate, formatShortDate } from "@shared/ui/dateHelpers";
import {
  getPageOffset,
  normalizePageValue,
  rowsPerPage,
} from "@shared/ui/view/pagination";
import ActivityTable from "@/activity/ActivityTable";
import AdministratorsOnly from "@/framework/auth/AdministratorsOnly";
import type { JSX } from "react";
import PageLayout from "@shared/ui/view/PageLayout";
import ResponsiveGrid from "@shared/ui/view/ResponsiveGrid";
import ReturnLink from "@shared/ui/view/ReturnLink";
import StatCard from "@shared/ui/view/StatCard";
import { Typography } from "@mui/material";
import UserActions from "@/users/UserActions";
import { UserStatusModel } from "@/framework/data/api";
import WorkspaceHeader from "@shared/ui/view/WorkspaceHeader";
import { countActiveAdministrators } from "@/users/userRows";
import createApiClient from "@/framework/data/createApiClient";
import getCurrentUser from "@/framework/auth/currentUser";
import { notFound } from "next/navigation";
import roleLabel from "@/users/roleLabel";
import unwrapApiResponse from "@shared/ui/data/unwrapApiResponse";

/**
 * One user's page, for administrators: what they may do, and their recent activity.
 */
const UserView = async function ({
  params,
  searchParams,
}: {
  readonly params: Promise<{ userId: string }>;
  readonly searchParams: Promise<{ activityPage?: string }>;
}): Promise<JSX.Element> {
  if ((await getCurrentUser())?.user.isAdministrator !== true) {
    return <AdministratorsOnly />;
  }
  const { userId } = await params;
  const offset = getPageOffset(
    normalizePageValue((await searchParams).activityPage),
  );
  const client = await createApiClient();
  const [detail, users, invitations, apps] = await Promise.all([
    client.GET("/users/{userId}", { params: { path: { userId } } }),
    client.GET("/users"),
    client.GET("/invitations"),
    client.GET("/apps"),
  ]);
  if (detail.response.status === 404) {
    notFound();
  }
  const { user, activity } = unwrapApiResponse(
    detail,
    "Failed to fetch this user",
  );
  const userList = unwrapApiResponse(users, "Failed to fetch the users").items;
  const appList = unwrapApiResponse(apps, "Failed to fetch the apps").items;
  const isLastAdministrator =
    user.isAdministrator &&
    user.status === UserStatusModel.Active &&
    countActiveAdministrators(userList) <= 1;
  const name =
    user.displayName === null || user.displayName === ""
      ? user.email
      : user.displayName;

  return (
    <PageLayout>
      <ReturnLink
        returnUrl={undefined}
        fallback={{ href: "/users", label: "Back to Users" }}
      />
      <WorkspaceHeader
        title={name}
        action={
          <UserActions
            user={user}
            apps={appList}
            isLastAdministrator={isLastAdministrator}
          />
        }
      >
        <Typography color="text.secondary" sx={{ overflowWrap: "anywhere" }}>
          {user.email}
        </Typography>
      </WorkspaceHeader>
      <ResponsiveGrid columns={{ xs: 2, lg: 4 }}>
        <StatCard
          label="Status"
          value={user.status === UserStatusModel.Active ? "Active" : "Disabled"}
          caption={`Joined ${formatLongDate(new Date(user.createdAt))}`}
        />
        <StatCard
          label="Administrator"
          value={user.isAdministrator ? "Yes" : "No"}
          caption={
            user.isAdministrator
              ? "Manages users and their access"
              : "Uses only the apps below"
          }
        />
        {appList.map((app) => {
          const role = user.grants.find(
            (grant) => grant.appId === app.id,
          )?.role;
          return (
            <StatCard
              key={app.id}
              label={app.name}
              value={role === undefined ? "No access" : roleLabel(role)}
              caption={
                role === undefined
                  ? "Not shown in the launcher"
                  : "Role in this app"
              }
            />
          );
        })}
        <StatCard
          label="Last signed in"
          value={
            user.lastSignInAt === null
              ? "Never"
              : formatShortDate(new Date(user.lastSignInAt))
          }
          caption="Through the identity service"
        />
      </ResponsiveGrid>
      <ActivityTable
        title="Recent Activity"
        events={activity.slice(offset, offset + rowsPerPage)}
        totalCount={activity.length}
        names={activityNames(
          userList,
          unwrapApiResponse(invitations, "Failed to fetch the invitations")
            .items,
        )}
        appNames={appNames(appList)}
        pageParamName="activityPage"
      />
    </PageLayout>
  );
};

export default UserView;
