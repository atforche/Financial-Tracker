"use client";

import { Alert, Box, Stack, Typography } from "@mui/material";
import {
  formatDestinationNames,
  formatExpectedAmount,
} from "@/recurring-charges/helpers";
import ActionIconButton from "@/framework/view/ActionIconButton";
import Add from "@mui/icons-material/Add";
import ContentSurface from "@/framework/view/ContentSurface";
import type { JSX } from "react";
import type { RecurringChargeOccurrence } from "@/recurring-charges/types";
import RowList from "@/framework/view/RowList";
import { changeRecurringChargeDate } from "@/recurring-charges/actions";
import dayjs from "dayjs";
import transactionRoutes from "@/transactions/routes";
import useRecurringChargeAction from "@/recurring-charges/useRecurringChargeAction";
import { useWriteAccess } from "@/framework/auth/ApplicationUserProvider";

/**
 * Props for the OutstandingChargeList component.
 */
interface OutstandingChargeListProps {
  readonly title: string;

  /**
   * Dates that aren't entered yet, earliest first.
   */
  readonly occurrences: readonly RecurringChargeOccurrence[];

  /**
   * How many dates to list before the rest are asked for, or all of them when not given.
   */
  readonly initialCount?: number;

  /**
   * Whether this is a card of its own that names each charge's account, instead of part of one account's transactions.
   */
  readonly isCard?: boolean;
  readonly returnUrl: string;
}

/**
 * Lists dates of recurring charges that aren't entered yet. Each opens the form to enter it, filled in, or can be
 * skipped when it didn't happen.
 */
const OutstandingChargeList = function ({
  title,
  occurrences,
  initialCount = occurrences.length,
  isCard = false,
  returnUrl,
}: OutstandingChargeListProps): JSX.Element | null {
  const canWrite = useWriteAccess();
  const { pending, error, run } = useRecurringChargeAction();
  if (!canWrite || occurrences.length === 0) {
    return null;
  }
  const list = (
    <>
      {initialCount === 0 ? (
        <Typography variant="body2" color="text.secondary">
          Nothing is due in the next 7 days.
        </Typography>
      ) : null}
      <RowList
        rows={occurrences.map(({ recurringCharge, date }) => {
          const { id, destinations, accountName } = recurringCharge;
          const name = formatDestinationNames(destinations);
          const day = dayjs(date).format("MMM D");
          return {
            key: `${id}|${date}`,
            href: transactionRoutes.workspaceCreate({
              recurringChargeId: id,
              recurringChargeDate: date,
              returnUrl,
            }),
            leading: day,
            title: name,
            detail: [
              // First, because a phone cuts off the end
              formatExpectedAmount(recurringCharge),
              ...(isCard ? [accountName] : []),
            ].join(" · "),
            value: "",
            icon: <Add fontSize="small" color="primary" />,
            actions: [
              {
                key: "skip",
                button: (
                  <ActionIconButton
                    action="skip"
                    label={`Skip ${name}, ${day}`}
                    disabled={pending}
                    onClick={() => {
                      run(async () =>
                        changeRecurringChargeDate(id, "skip", date),
                      );
                    }}
                  />
                ),
              },
            ],
          };
        })}
        stateKey={title}
        initialRowCount={initialCount}
      />
      {error === null ? null : <Alert severity="error">{error}</Alert>}
    </>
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

export default OutstandingChargeList;
