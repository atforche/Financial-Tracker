import { Apps, Savings } from "@mui/icons-material";
import type { JSX } from "react";

/**
 * The icons the hub's app list can name, by name.
 */
const icons: Readonly<Record<string, JSX.Element>> = {
  savings: <Savings fontSize="large" />,
};

/**
 * Returns the icon an app names, or a generic one for a name this list lacks.
 */
const appIcon = function (name: string): JSX.Element {
  return icons[name] ?? <Apps fontSize="large" />;
};

export default appIcon;
