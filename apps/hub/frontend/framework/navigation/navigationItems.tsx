import { Apps, History, People, Settings } from "@mui/icons-material";
import type { NavigationLink } from "@shared/ui/navigation/navigationLinkTypes";

/**
 * The launcher's navigation: its home page and settings for everyone, and the administration pages for
 * administrators.
 */
const navigationItems = function (isAdministrator: boolean): NavigationLink[] {
  return [
    { name: "Apps", href: "/", icon: <Apps /> },
    ...(isAdministrator
      ? [
          { name: "Users", href: "/users", icon: <People /> },
          { name: "Activity", href: "/activity", icon: <History /> },
        ]
      : []),
    { name: "Settings", href: "/settings", icon: <Settings /> },
  ];
};

export default navigationItems;
