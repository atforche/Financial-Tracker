import { Drawer, type DrawerProps, Toolbar, Typography } from "@mui/material";
import type { AppIdentity } from "./AppIdentity";
import CurrentUserMenu from "./CurrentUserMenu";
import Image from "next/image";
import type { JSX } from "react";
import type { NavigationLink } from "./navigationLinkTypes";
import NavigationLinks from "./NavigationLinks";
import type { ShellUser } from "./ShellUser";

/**
 * Width of the navigation drawer.
 */
const navigationWidth = 280;

/**
 * Props for the Navigation component.
 */
interface NavigationProps {
  readonly app: AppIdentity;
  readonly links: readonly NavigationLink[];
  readonly user: ShellUser;
  readonly launcherHref: string | null;
  readonly onSignOut: () => Promise<void>;
  readonly variant?: DrawerProps["variant"];
  readonly open?: boolean;
  readonly onClose?: () => void;
  readonly showBranding?: boolean;
  readonly visibility?: "desktop" | "mobile";
}

/**
 * Displays the navigation using either a permanent or temporary drawer.
 */
const Navigation = function ({
  app,
  links,
  user,
  launcherHref,
  onSignOut,
  variant = "permanent",
  open = true,
  onClose,
  showBranding = true,
  visibility,
}: NavigationProps): JSX.Element {
  return (
    <Drawer
      variant={variant}
      open={open}
      onClose={onClose}
      ModalProps={variant === "temporary" ? { keepMounted: true } : undefined}
      sx={{
        [`& .MuiToolbar-root`]: { padding: "12px" },
        display:
          visibility === "desktop"
            ? { xs: "none", xl: "block" }
            : visibility === "mobile"
              ? { xs: "block", xl: "none" }
              : undefined,
        flexShrink: 0,
        width: navigationWidth,
        "& .MuiDrawer-paper": { width: navigationWidth },
      }}
    >
      <Toolbar>
        {showBranding ? (
          <>
            <Image
              src={app.iconSrc}
              height={60}
              width={60}
              alt={`${app.name} Icon`}
            />
            <Typography variant="h6" sx={{ marginLeft: 2 }}>
              {app.name}
            </Typography>
          </>
        ) : null}
      </Toolbar>
      <NavigationLinks
        links={links}
        isTemporary={variant === "temporary"}
        onNavigate={variant === "temporary" ? onClose : undefined}
      />
      <CurrentUserMenu
        user={user}
        launcherHref={launcherHref}
        onSignOut={onSignOut}
        onNavigate={variant === "temporary" ? onClose : undefined}
      />
    </Drawer>
  );
};

export default Navigation;
