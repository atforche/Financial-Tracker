"use client";

import { Alert, Chip, Stack, Typography } from "@mui/material";
import ContentSurface from "@/framework/view/ContentSurface";
import type { JSX } from "react";
import { changeRecurringChargeDate } from "@/recurring-charges/actions";
import { formatShortDate } from "@/framework/dateHelpers";
import useRecurringChargeAction from "@/recurring-charges/useRecurringChargeAction";
import { useWriteAccess } from "@/framework/auth/ApplicationUserProvider";

/**
 * Props for the SkippedDates component.
 */
interface SkippedDatesProps {
  readonly recurringChargeId: string;
  readonly dates: readonly string[];
}

/**
 * Lists the dates that a recurring charge was skipped on. Removing one expects the charge on that date again.
 */
const SkippedDates = function ({
  recurringChargeId,
  dates,
}: SkippedDatesProps): JSX.Element | null {
  const canWrite = useWriteAccess();
  const { pending, error, run } = useRecurringChargeAction();
  if (dates.length === 0) {
    return null;
  }
  return (
    <ContentSurface>
      <Stack spacing={1.5}>
        <Typography variant="h5">Skipped</Typography>
        {error === null ? null : <Alert severity="error">{error}</Alert>}
        <Stack direction="row" useFlexGap spacing={1} sx={{ flexWrap: "wrap" }}>
          {dates.map((date) => {
            const day = formatShortDate(new Date(`${date}T00:00:00`));
            return (
              <Chip
                key={date}
                label={day}
                variant="outlined"
                disabled={pending}
                {...(canWrite
                  ? {
                      "aria-label": `Undo skipping ${day}`,
                      title: "Undo skipping",
                      onDelete: (): void => {
                        run(async () =>
                          changeRecurringChargeDate(
                            recurringChargeId,
                            "unskip",
                            date,
                          ),
                        );
                      },
                    }
                  : {})}
              />
            );
          })}
        </Stack>
      </Stack>
    </ContentSurface>
  );
};

export default SkippedDates;
