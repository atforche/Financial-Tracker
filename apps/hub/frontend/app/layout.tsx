import "@fontsource/roboto/300.css";
import "@fontsource/roboto/400.css";
import "@fontsource/roboto/500.css";
import "@fontsource/roboto/700.css";
import { type JSX, Suspense } from "react";
import AccessDeniedView from "@shared/ui/view/AccessDeniedView";
import { AppRouterCacheProvider } from "@mui/material-nextjs/v15-appRouter";
import ApplicationShell from "@shared/ui/navigation/ApplicationShell";
import ApplicationThemeProvider from "@shared/ui/theme/ApplicationThemeProvider";
import ColorSchemeScript from "@shared/ui/theme/ColorSchemeScript";
import DateLocalizationProvider from "@shared/ui/forms/DateLocalizationProvider";
import type { Metadata } from "next";
import NavigationTransitionProvider from "@shared/ui/routes/NavigationTransitionProvider";
import PageRestoration from "@shared/ui/routes/PageRestoration";
import getCurrentUser from "@/framework/auth/currentUser";
import hubAuth from "@/auth";
import navigationItems from "@/framework/navigation/navigationItems";
import readColorSchemeMode from "@shared/ui/theme/readColorSchemeMode";
import signOutAction from "@/framework/auth/signOutAction";

/**
 * Metadata for the launcher.
 */
const metadata: Metadata = {
  title: "Forche Apps",
  description: "Every app in the suite, and who may use them",
};

/**
 * Lays out the launcher: the shell for a signed-in user, or the access-denied page for one the identity service
 * refuses.
 */
const RootLayout = async function ({
  children,
}: Readonly<{
  children: JSX.Element;
}>): Promise<JSX.Element> {
  const colorSchemeMode = await readColorSchemeMode();
  // Only the access-denied page is shown without a session; the proxy signs in every other request.
  const session = await hubAuth.getUser();
  const currentUser = session === null ? null : await getCurrentUser();
  const app = { name: "Forche Apps", iconSrc: "/icon.svg" };
  const content =
    session !== null && currentUser === null ? (
      <AccessDeniedView appName="Forche Apps" onSignOut={signOutAction} />
    ) : (
      <ApplicationShell
        app={app}
        links={navigationItems(currentUser?.user.isAdministrator ?? false)}
        user={
          currentUser === null
            ? null
            : {
                name: currentUser.user.displayName ?? "",
                email: currentUser.user.email,
              }
        }
        launcherHref={null}
        onSignOut={signOutAction}
      >
        {children}
      </ApplicationShell>
    );

  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <ColorSchemeScript mode={colorSchemeMode} />
        <AppRouterCacheProvider>
          <ApplicationThemeProvider mode={colorSchemeMode}>
            <DateLocalizationProvider>
              <NavigationTransitionProvider>
                <Suspense fallback={null}>
                  <PageRestoration />
                </Suspense>
                {content}
              </NavigationTransitionProvider>
            </DateLocalizationProvider>
          </ApplicationThemeProvider>
        </AppRouterCacheProvider>
      </body>
    </html>
  );
};

export default RootLayout;
/*
 * Every page reads the session, so none is rendered when the app is built. Next.js reads this setting only from a
 * literal export, which can't join the grouped one.
 */
/* eslint-disable import/group-exports */
export { metadata };
export const dynamic = "force-dynamic";
/* eslint-enable import/group-exports */
