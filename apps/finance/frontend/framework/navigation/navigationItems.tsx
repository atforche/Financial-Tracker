import {
  AccountBalance,
  Assessment,
  CalendarMonth,
  EventRepeat,
  GridView,
  Place,
  ReceiptLong,
  Timeline,
  Workspaces,
} from "@mui/icons-material";
import type { NavigationLink } from "@shared/ui/navigation/navigationLinkTypes";
import accountRoutes from "@/accounts/routes";
import accountingPeriodRoutes from "@/accounting-periods/routes";
import fundRoutes from "@/funds/routes";
import recurringChargeRoutes from "@/recurring-charges/routes";
import transactionRoutes from "@/transactions/routes";

/**
 * Navigation items for the application shell.
 */
const navigationItems = function (): NavigationLink[] {
  const items: NavigationLink[] = [
    { name: "Overview", href: "/", icon: <GridView /> },
    {
      name: "Accounting Periods",
      href: accountingPeriodRoutes.workspace({}),
      icon: <CalendarMonth />,
      childLinks: [
        {
          name: "Workspace",
          href: accountingPeriodRoutes.workspace({}),
          icon: <Workspaces />,
        },
        {
          name: "Trends",
          href: accountingPeriodRoutes.trends({}),
          icon: <Timeline />,
        },
      ],
    },
    {
      name: "Accounts",
      href: accountRoutes.workspace({}),
      icon: <AccountBalance />,
      childLinks: [
        {
          name: "Workspace",
          href: accountRoutes.workspace({}),
          icon: <Workspaces />,
        },
        { name: "Trends", href: accountRoutes.trends({}), icon: <Timeline /> },
      ],
    },
    {
      name: "Funds",
      href: fundRoutes.workspace({}),
      icon: <Assessment />,
      childLinks: [
        {
          name: "Workspace",
          href: fundRoutes.workspace({}),
          icon: <Workspaces />,
        },
        { name: "Trends", href: fundRoutes.trends({}), icon: <Timeline /> },
      ],
    },
    {
      name: "Locations",
      href: "/locations",
      icon: <Place />,
    },
    {
      name: "Recurring Charges",
      href: recurringChargeRoutes.workspace(),
      icon: <EventRepeat />,
    },
    {
      name: "Transactions",
      href: transactionRoutes.workspace({}),
      icon: <ReceiptLong />,
    },
  ];
  return items;
};

export default navigationItems;
