import { Apps } from "@mui/icons-material";
import { Box } from "@mui/material";
import type { JSX } from "react";

/**
 * Returns an app's logo, which every app serves from its own address at `/icon.svg` without sign-in, or a generic
 * icon for an app the hub has no address for.
 */
const appLogo = function (url: string | null): JSX.Element {
  if (url === null) {
    return <Apps fontSize="large" />;
  }
  return (
    <Box
      component="img"
      src={new URL("icon.svg", url).toString()}
      alt=""
      sx={{ width: 40, height: 34, objectFit: "contain" }}
    />
  );
};

export default appLogo;
