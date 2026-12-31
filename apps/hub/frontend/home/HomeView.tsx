import CardResponsiveGrid from "@shared/ui/view/CardResponsiveGrid";
import type { JSX } from "react";
import LinkCard from "@shared/ui/view/LinkCard";
import PageLayout from "@shared/ui/view/PageLayout";
import { People } from "@mui/icons-material";
import WorkspaceEmptyState from "@shared/ui/view/WorkspaceEmptyState";
import WorkspaceHeader from "@shared/ui/view/WorkspaceHeader";
import appLogo from "@/home/appLogo";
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
      <WorkspaceHeader title="Apps" action={null}>
        {null}
      </WorkspaceHeader>
      {apps.length === 0 && !isAdministrator ? (
        <WorkspaceEmptyState
          title="No Apps Yet"
          message="You don't have access to any apps yet. Ask an administrator to give you access."
        />
      ) : (
        <CardResponsiveGrid minimumColumnWidth={280}>
          {apps.map(({ app }) => (
            <LinkCard
              key={app.id}
              title={app.name}
              description={app.description}
              icon={appLogo(app.url)}
              href={app.url ?? "/"}
            />
          ))}
          {isAdministrator ? (
            <LinkCard
              title="Users"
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
