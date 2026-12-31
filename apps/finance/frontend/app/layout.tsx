import "@fontsource/roboto/300.css";
import "@fontsource/roboto/400.css";
import "@fontsource/roboto/500.css";
import "@fontsource/roboto/700.css";
import { type JSX, Suspense } from "react";
import AccessDeniedView from "@shared/ui/view/AccessDeniedView";
import { AppRouterCacheProvider } from "@mui/material-nextjs/v15-appRouter";
import ApplicationShell from "@shared/ui/navigation/ApplicationShell";
import ApplicationThemeProvider from "@shared/ui/theme/ApplicationThemeProvider";
import ApplicationUserProvider from "@/framework/auth/ApplicationUserProvider";
import ColorSchemeScript from "@shared/ui/theme/ColorSchemeScript";
import DateLocalizationProvider from "@shared/ui/forms/DateLocalizationProvider";
import type { Metadata } from "next";
import NavigationTransitionProvider from "@shared/ui/routes/NavigationTransitionProvider";
import PageRestoration from "@shared/ui/routes/PageRestoration";
import getCurrentApplicationUser from "@/framework/auth/currentApplicationUser";
import hubAuth from "@/auth";
import navigationItems from "@/framework/navigation/navigationItems";
import readColorSchemeMode from "@shared/ui/theme/readColorSchemeMode";
import signOutAction from "@/framework/auth/signOutAction";

/**
 * Metadata for the application, including title and description.
 */
const metadata: Metadata = {
  title: "Financial Tracker",
  description: "A comprehensive financial tracking application",
};

/**
 * Component that displays the main layout for the application.
 */
const RootLayout = async function ({
  children,
}: Readonly<{
  children: JSX.Element;
}>): Promise<JSX.Element> {
  const colorSchemeMode = await readColorSchemeMode();
  // Only the access-denied page is shown without a session; the proxy signs in every other request.
  const currentApplicationUser =
    (await hubAuth.getUser()) === null
      ? { accessDenied: false, user: null }
      : await getCurrentApplicationUser();
  const { user } = currentApplicationUser;
  const shell = (
    <ApplicationShell
      app={{ name: "Financial Tracker", iconSrc: "/icon.svg" }}
      links={navigationItems()}
      user={user}
      launcherHref="/launcher"
      onSignOut={signOutAction}
    >
      {children}
    </ApplicationShell>
  );
  const content = currentApplicationUser.accessDenied ? (
    <AccessDeniedView appName="Financial Tracker" onSignOut={signOutAction} />
  ) : user === null ? (
    shell
  ) : (
    <ApplicationUserProvider user={user}>{shell}</ApplicationUserProvider>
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
