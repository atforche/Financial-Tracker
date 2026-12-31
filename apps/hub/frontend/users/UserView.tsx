import { Stack, Typography } from "@mui/material";
import { activityNames, appNames } from "@/activity/activityNames";
import {
  getPageOffset,
  normalizePageValue,
  rowsPerPage,
} from "@shared/ui/view/pagination";
import ActivityTable from "@/activity/ActivityTable";
import AdministratorsOnly from "@/framework/auth/AdministratorsOnly";
import type { JSX } from "react";
import PageLayout from "@shared/ui/view/PageLayout";
import ReturnLink from "@shared/ui/view/ReturnLink";
import UserAccessPanel from "@/users/UserAccessPanel";
import { countActiveAdministrators } from "@/users/userRows";
import createApiClient from "@/framework/data/createApiClient";
import { formatLongDate } from "@shared/ui/dateHelpers";
import getCurrentUser from "@/framework/auth/currentUser";
import { notFound } from "next/navigation";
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
      <Stack spacing={0.5}>
        <Typography variant="h4" sx={{ overflowWrap: "anywhere" }}>
          {name}
        </Typography>
        <Typography color="text.secondary">
          {user.email} · Joined {formatLongDate(new Date(user.createdAt))}
          {user.lastSignInAt === null
            ? ""
            : ` · Last signed in ${formatLongDate(new Date(user.lastSignInAt))}`}
        </Typography>
      </Stack>
      <UserAccessPanel
        user={user}
        apps={appList}
        isLastAdministrator={
          user.isAdministrator
            ? countActiveAdministrators(userList) <= 1
            : false
        }
      />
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
