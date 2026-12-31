"use client";

import { Avatar, Box, Button, Stack, Typography } from "@mui/material";
import Apps from "@mui/icons-material/Apps";
import ColorSchemeSelector from "./ColorSchemeSelector";
import type { JSX } from "react";
import type { ShellUser } from "./ShellUser";

/**
 * Props for the CurrentUserMenu component.
 */
interface CurrentUserMenuProps {
  readonly user: ShellUser;
  readonly launcherHref: string | null;
  readonly onSignOut: () => Promise<void>;
  readonly onNavigate?: (() => void) | undefined;
}

/**
 * Displays the signed-in user's identity, a link to the suite's other apps, and signing out.
 */
const CurrentUserMenu = function ({
  user,
  launcherHref,
  onSignOut,
  onNavigate,
}: CurrentUserMenuProps): JSX.Element {
  const name = user.name === "" ? user.email : user.name;

  return (
    <Box sx={{ mt: "auto", p: 2 }}>
      <Stack direction="row" spacing={1.5} alignItems="center">
        <Avatar alt="">{name.slice(0, 1).toUpperCase()}</Avatar>
        <Box sx={{ minWidth: 0 }}>
          <Typography noWrap variant="body2">
            {name}
          </Typography>
          <Typography noWrap color="text.secondary" variant="caption">
            {user.email}
          </Typography>
        </Box>
      </Stack>
      <ColorSchemeSelector />
      {launcherHref === null ? null : (
        <Button
          fullWidth
          href={launcherHref}
          startIcon={<Apps />}
          sx={{ mt: 2 }}
          variant="outlined"
          {...(onNavigate === undefined ? {} : { onClick: onNavigate })}
        >
          All apps
        </Button>
      )}
      <Button
        fullWidth
        sx={{ mt: launcherHref === null ? 2 : 1 }}
        variant="outlined"
        onClick={() => {
          onSignOut().catch(() => undefined);
        }}
      >
        Sign out
      </Button>
    </Box>
  );
};

export default CurrentUserMenu;
