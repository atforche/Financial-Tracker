import { buildUserRows, filterUserRows } from "@/users/userRows";
import {
  getPageOffset,
  normalizePageValue,
  rowsPerPage,
} from "@shared/ui/view/pagination";
import AdministratorsOnly from "@/framework/auth/AdministratorsOnly";
import InviteUserDialog from "@/users/InviteUserDialog";
import type { JSX } from "react";
import PageLayout from "@shared/ui/view/PageLayout";
import UsersFilter from "@/users/UsersFilter";
import UsersTable from "@/users/UsersTable";
import WorkspaceHeader from "@shared/ui/view/WorkspaceHeader";
import createApiClient from "@/framework/data/createApiClient";
import getCurrentUser from "@/framework/auth/currentUser";
import unwrapApiResponse from "@shared/ui/data/unwrapApiResponse";

/**
 * Search parameters of the users page.
 */
interface UsersSearchParams {
  status?: string;
  app?: string;
  page?: string;
}

/**
 * Administrators' list of users and pending invitations, filtered by status and app, with inviting someone new.
 */
const UsersView = async function ({
  searchParams,
}: {
  readonly searchParams: Promise<UsersSearchParams>;
}): Promise<JSX.Element> {
  if ((await getCurrentUser())?.user.isAdministrator !== true) {
    return <AdministratorsOnly />;
  }
  const { status, app, page } = await searchParams;
  const client = await createApiClient();
  const [users, invitations, apps] = await Promise.all([
    client.GET("/users"),
    client.GET("/invitations"),
    client.GET("/apps"),
  ]);
  const appList = unwrapApiResponse(apps, "Failed to fetch the apps").items;
  const rows = filterUserRows(
    buildUserRows(
      unwrapApiResponse(users, "Failed to fetch the users").items,
      unwrapApiResponse(invitations, "Failed to fetch the invitations").items,
    ),
    { status, app },
  );
  const offset = getPageOffset(normalizePageValue(page));

  return (
    <PageLayout>
      <WorkspaceHeader
        title="Users"
        action={<InviteUserDialog apps={appList} />}
      >
        <UsersFilter apps={appList} />
      </WorkspaceHeader>
      <UsersTable
        rows={rows.slice(offset, offset + rowsPerPage)}
        totalCount={rows.length}
        apps={appList}
      />
    </PageLayout>
  );
};

export default UsersView;
