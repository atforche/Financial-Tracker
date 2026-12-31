"use client";

import {
  AppBar,
  Box,
  IconButton,
  Stack,
  Toolbar,
  Typography,
} from "@mui/material";
import { type JSX, type ReactNode, useState } from "react";
import type { AppIdentity } from "./AppIdentity";
import Image from "next/image";
import Menu from "@mui/icons-material/Menu";
import Navigation from "./Navigation";
import type { NavigationLink } from "./navigationLinkTypes";
import type { ShellUser } from "./ShellUser";

/**
 * Props for the ApplicationShell component.
 */
interface ApplicationShellProps {
  readonly children: ReactNode;
  readonly app: AppIdentity;
  readonly links: readonly NavigationLink[];

  /**
   * The signed-in user, or null to show the page without navigation, as for a user with no access.
   */
  readonly user: ShellUser | null;

  /**
   * The app's route that leads to the launcher, where the user's other apps are, or null in the launcher itself.
   */
  readonly launcherHref: string | null;

  /**
   * Signs the user out, as a server action.
   */
  readonly onSignOut: () => Promise<void>;
}

/**
 * Lays out an app: its navigation, as a permanent drawer on wide screens and a menu button on narrow ones, beside
 * the main content region.
 */
const ApplicationShell = function ({
  app,
  links,
  user,
  launcherHref,
  onSignOut,
  children,
}: ApplicationShellProps): JSX.Element {
  const [mobileNavigationOpen, setMobileNavigationOpen] = useState(false);

  // Without a signed-in user, as on the access-denied page, there is nothing to navigate.
  if (user === null) {
    return (
      <Box component="main" sx={{ minHeight: "100vh" }}>
        {children}
      </Box>
    );
  }

  return (
    <Stack direction="row" sx={{ minHeight: "100vh" }}>
      <AppBar
        position="fixed"
        color="inherit"
        elevation={0}
        sx={{
          display: { xs: "block", xl: "none" },
          zIndex: (theme) => theme.zIndex.drawer + 1,
        }}
      >
        <Toolbar>
          <IconButton
            aria-label="Open navigation"
            size="large"
            edge="start"
            color="inherit"
            onClick={() => {
              setMobileNavigationOpen(true);
            }}
            sx={{ mr: 2 }}
          >
            <Menu />
          </IconButton>
          <Image
            src={app.iconSrc}
            height={60}
            width={60}
            alt={`${app.name} Icon`}
          />
          <Typography variant="h6" sx={{ marginLeft: 2 }}>
            {app.name}
          </Typography>
        </Toolbar>
      </AppBar>
      <Navigation
        app={app}
        links={links}
        user={user}
        launcherHref={launcherHref}
        onSignOut={onSignOut}
        visibility="desktop"
      />
      <Navigation
        app={app}
        links={links}
        user={user}
        launcherHref={launcherHref}
        onSignOut={onSignOut}
        variant="temporary"
        open={mobileNavigationOpen}
        onClose={() => {
          setMobileNavigationOpen(false);
        }}
        showBranding={false}
        visibility="mobile"
      />
      <Box
        component="main"
        sx={{ minWidth: 0, width: "100%", p: { xs: 2, sm: 3 } }}
      >
        <Toolbar sx={{ display: { xs: "flex", xl: "none" } }} />
        {children}
      </Box>
    </Stack>
  );
};

export default ApplicationShell;
