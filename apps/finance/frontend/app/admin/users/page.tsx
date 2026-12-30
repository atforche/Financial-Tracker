import ContentSurface from "@shared/ui/view/ContentSurface";
import type { JSX } from "react";
import PageLayout from "@shared/ui/view/PageLayout";
import { Typography } from "@mui/material";
import UserManagement from "@/users/UserManagement";
import { UserRoleModel } from "@/framework/data/api";
import createApiClient from "@/framework/data/createApiClient";
import getCurrentApplicationUser from "@/framework/auth/currentApplicationUser";
import unwrapApiResponse from "@shared/ui/data/unwrapApiResponse";

/**
 * Displays administration controls for application users and invitations.
 */
const UserManagementPage = async function (): Promise<JSX.Element> {
  const currentUser = await getCurrentApplicationUser();
  if (currentUser.user?.role !== UserRoleModel.Admin) {
    return (
      <PageLayout>
        <ContentSurface>
          <Typography variant="h5" color="error" sx={{ mb: 2 }}>
            Administrator Access Required
          </Typography>
          <Typography>
            Your current role cannot manage application users or invitations.
          </Typography>
        </ContentSurface>
      </PageLayout>
    );
  }

  const apiClient = await createApiClient();
  const [usersResponse, invitationsResponse] = await Promise.all([
    apiClient.GET("/users"),
    apiClient.GET("/user-invitations"),
  ]);
  const users = unwrapApiResponse(
    usersResponse,
    "Application users could not be loaded.",
  );
  const invitations = unwrapApiResponse(
    invitationsResponse,
    "User invitations could not be loaded.",
  );

  return (
    <UserManagement
      currentUserId={currentUser.user.id}
      invitations={invitations.items}
      users={users.items}
    />
  );
};

export default UserManagementPage;
