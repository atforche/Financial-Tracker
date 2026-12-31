"use client";

import { Avatar, Box, Button, Stack, Typography } from "@mui/material";
import Apps from "@mui/icons-material/Apps";
import ColorSchemeSelector from "@shared/ui/navigation/ColorSchemeSelector";
import type { CurrentApplicationUser } from "@/framework/auth/currentApplicationUser";
import type { JSX } from "react";
import signOutAction from "@/framework/auth/signOutAction";

/**
 * Props for the CurrentUserMenu component.
 */
interface CurrentUserMenuProps {
  readonly applicationUser: CurrentApplicationUser | null;
  readonly onNavigate?: (() => void) | undefined;
}

/**
 * Displays the signed-in user's identity, a link to the suite's other apps, and signing out.
 */
const CurrentUserMenu = function ({
  applicationUser,
  onNavigate,
}: CurrentUserMenuProps): JSX.Element | null {
  if (applicationUser === null) {
    return null;
  }

  const name =
    applicationUser.name === "" ? applicationUser.email : applicationUser.name;

  return (
    <Box sx={{ mt: "auto", p: 2 }}>
      <Stack direction="row" spacing={1.5} alignItems="center">
        <Avatar alt="">{name.slice(0, 1).toUpperCase()}</Avatar>
        <Box sx={{ minWidth: 0 }}>
          <Typography noWrap variant="body2">
            {name}
          </Typography>
          <Typography noWrap color="text.secondary" variant="caption">
            {applicationUser.email}
          </Typography>
        </Box>
      </Stack>
      <ColorSchemeSelector />
      <Button
        fullWidth
        href="/launcher"
        startIcon={<Apps />}
        sx={{ mt: 2 }}
        variant="outlined"
        {...(onNavigate === undefined ? {} : { onClick: onNavigate })}
      >
        All apps
      </Button>
      <Button
        fullWidth
        sx={{ mt: 1 }}
        variant="outlined"
        onClick={() => {
          signOutAction().catch(() => undefined);
        }}
      >
        Sign out
      </Button>
    </Box>
  );
};

export default CurrentUserMenu;
