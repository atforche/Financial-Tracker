"use client";

import { Box, Stack, Typography } from "@mui/material";
import Add from "@mui/icons-material/Add";
import ContentSurface from "@/framework/view/ContentSurface";
import type { JSX } from "react";
import RowList from "@/framework/view/RowList";
import type { UsualSpending } from "@/locations/types";
import dayjs from "dayjs";
import { formatCurrency } from "@/framework/currencyHelpers";
import transactionRoutes from "@/transactions/routes";
import { useWriteAccess } from "@/framework/auth/ApplicationUserProvider";

/**
 * Props for the UsualSpendingList component.
 */
interface UsualSpendingListProps {
  readonly accountingPeriod: {
    readonly id: string;
    readonly year: number;
    readonly month: number;
  };
  readonly items: readonly UsualSpending[];

  /**
   * Whether this is a card of its own that names each payment's account, instead of part of one account's transactions.
   */
  readonly isCard?: boolean;
  readonly returnUrl: string;
}

/**
 * Lists the payments that an accounting period will likely have but that aren't entered yet. Each opens the form to
 * enter it, filled in from last time.
 */
const UsualSpendingList = function ({
  accountingPeriod,
  items,
  isCard = false,
  returnUrl,
}: UsualSpendingListProps): JSX.Element | null {
  const canWrite = useWriteAccess();
  if (!canWrite || items.length === 0) {
    return null;
  }
  const month = dayjs(
    new Date(accountingPeriod.year, accountingPeriod.month - 1),
  );
  const title = dayjs().isSame(month, "month")
    ? "Usually this month"
    : `Usually in ${month.format("MMMM")}`;
  const list = (
    <RowList
      rows={items.map((item) => ({
        key: item.location.id,
        href: transactionRoutes.workspaceCreate({
          accountingPeriodIds: [accountingPeriod.id],
          repeatTransactionId: item.lastTransactionId,
          repeatAmount: item.isAmountRepeated ? "true" : "false",
          repeatDate: item.expectedDate,
          returnUrl,
        }),
        leading: `~ ${dayjs(item.expectedDate).format("MMM D")}`,
        title: item.location.name,
        detail: [
          // First, because a phone cuts off the end
          `${formatCurrency(item.lastAmount)} last time`,
          ...(isCard ? [item.accountName] : []),
        ].join(" · "),
        value: "",
        icon: <Add fontSize="small" color="primary" />,
      }))}
      initialRowCount={items.length}
    />
  );
  return isCard ? (
    <ContentSurface>
      <Stack spacing={1.5}>
        <Typography variant="h5">{title}</Typography>
        {list}
      </Stack>
    </ContentSurface>
  ) : (
    <Box>
      <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
        {title}
      </Typography>
      {list}
    </Box>
  );
};

export default UsualSpendingList;
