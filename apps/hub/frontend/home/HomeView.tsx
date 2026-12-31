import AppCard from "@/home/AppCard";
import CardResponsiveGrid from "@shared/ui/view/CardResponsiveGrid";
import type { JSX } from "react";
import PageLayout from "@shared/ui/view/PageLayout";
import { People } from "@mui/icons-material";
import { Typography } from "@mui/material";
import WorkspaceEmptyState from "@shared/ui/view/WorkspaceEmptyState";
import appIcon from "@/home/appIcon";
import getCurrentUser from "@/framework/auth/currentUser";

/**
 * The launcher's home page: a card for each app the user may use, and for administrators the user administration.
 */
const HomeView = async function (): Promise<JSX.Element> {
  const currentUser = await getCurrentUser();
  // Apps not deployed have no address, so there is nowhere to send the user.
  const apps = (currentUser?.apps ?? []).filter(
    ({ app }) => typeof app.url === "string",
  );
  const isAdministrator = currentUser?.user.isAdministrator ?? false;

  return (
    <PageLayout>
      <Typography variant="h4">Apps</Typography>
      {apps.length === 0 && !isAdministrator ? (
        <WorkspaceEmptyState
          title="No Apps Yet"
          message="You don't have access to any apps yet. Ask an administrator to give you access."
        />
      ) : (
        <CardResponsiveGrid minimumColumnWidth={280}>
          {apps.map(({ app }) => (
            <AppCard
              key={app.id}
              name={app.name}
              description={app.description}
              icon={appIcon(app.icon)}
              href={app.url ?? "/"}
            />
          ))}
          {isAdministrator ? (
            <AppCard
              name="Users"
              description="Invite people, and choose which apps each user may use"
              icon={<People fontSize="large" />}
              href="/users"
            />
          ) : null}
        </CardResponsiveGrid>
      )}
    </PageLayout>
  );
};

export default HomeView;
