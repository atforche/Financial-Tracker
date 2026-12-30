"use client";

import {
  Divider,
  IconButton,
  Menu,
  MenuItem,
  Stack,
  Typography,
} from "@mui/material";
import { type JSX, useState } from "react";
import {
  changeRecurringChargeDate,
  deleteRecurringCharge,
  endRecurringCharge,
} from "@/recurring-charges/actions";
import dayjs, { type Dayjs } from "dayjs";
import {
  formatDestinationNames,
  isNextDateValid,
  maximumNextDate,
  minimumNextDate,
} from "@/recurring-charges/helpers";
import DateEntryField from "@/framework/forms/DateEntryField";
import FormDialog from "@/framework/dialog/FormDialog";
import Link from "next/link";
import MoreVert from "@mui/icons-material/MoreVert";
import type { RecurringCharge } from "@/recurring-charges/types";
import routes from "@/recurring-charges/routes";
import useRecurringChargeAction from "@/recurring-charges/useRecurringChargeAction";
import { useRouter } from "next/navigation";
import { useWriteAccess } from "@/framework/auth/ApplicationUserProvider";

/**
 * Props for the RecurringChargeActions component.
 */
interface RecurringChargeActionsProps {
  readonly recurringCharge: RecurringCharge;
}

/**
 * Edits, ends, resumes, or deletes a recurring charge from its page.
 */
const RecurringChargeActions = function ({
  recurringCharge,
}: RecurringChargeActionsProps): JSX.Element | null {
  const canWrite = useWriteAccess();
  const router = useRouter();
  const { pending, error, clearError, run } = useRecurringChargeAction();
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null);
  const [dialog, setDialog] = useState<"end" | "resume" | "delete" | null>(
    null,
  );
  const [resumeDate, setResumeDate] = useState<Dayjs | null>(null);
  const { id, destinations } = recurringCharge;
  const name = formatDestinationNames(destinations);
  const hasEnded = recurringCharge.nextDate === null;

  const openDialog = function (newDialog: "end" | "resume" | "delete"): void {
    setMenuAnchor(null);
    clearError();
    setResumeDate(dayjs().startOf("day"));
    setDialog(newDialog);
  };
  const closeDialog = function (): void {
    setDialog(null);
  };

  if (!canWrite) {
    return null;
  }

  const errorMessage =
    error === null ? null : <Typography color="error">{error}</Typography>;
  return (
    <>
      <IconButton
        aria-label="Recurring charge actions"
        onClick={(event) => {
          setMenuAnchor(event.currentTarget);
        }}
      >
        <MoreVert />
      </IconButton>
      <Menu
        anchorEl={menuAnchor}
        open={menuAnchor !== null}
        onClose={() => {
          setMenuAnchor(null);
        }}
      >
        {hasEnded ? (
          <MenuItem
            onClick={() => {
              openDialog("resume");
            }}
          >
            Resume
          </MenuItem>
        ) : (
          [
            <MenuItem key="edit" component={Link} href={routes.edit(id)}>
              Edit
            </MenuItem>,
            <MenuItem
              key="end"
              onClick={() => {
                openDialog("end");
              }}
            >
              End
            </MenuItem>,
          ]
        )}
        <Divider />
        <MenuItem
          sx={{ color: "error.main" }}
          onClick={() => {
            openDialog("delete");
          }}
        >
          Delete
        </MenuItem>
      </Menu>
      <FormDialog
        open={dialog === "end"}
        title="End Recurring Charge"
        onClose={closeDialog}
        pending={pending}
        submitLabel="End"
        onSubmit={() => {
          run(async () => endRecurringCharge(id), closeDialog);
        }}
      >
        <Stack spacing={1}>
          <Typography>
            {name} won&apos;t be listed as due anymore. Its past payments stay
            here, and you can resume it later.
          </Typography>
          {errorMessage}
        </Stack>
      </FormDialog>
      <FormDialog
        open={dialog === "resume"}
        title="Resume Recurring Charge"
        onClose={closeDialog}
        pending={pending}
        submitLabel="Resume"
        canSubmit={isNextDateValid(resumeDate)}
        onSubmit={() => {
          if (resumeDate !== null) {
            run(
              async () =>
                changeRecurringChargeDate(
                  id,
                  "resume",
                  resumeDate.format("YYYY-MM-DD"),
                ),
              closeDialog,
            );
          }
        }}
      >
        <Stack spacing={2} sx={{ pt: 1 }}>
          <DateEntryField
            label="Next Date"
            value={resumeDate}
            setValue={setResumeDate}
            minDate={minimumNextDate}
            maxDate={maximumNextDate}
          />
          {errorMessage}
        </Stack>
      </FormDialog>
      <FormDialog
        open={dialog === "delete"}
        title="Delete Recurring Charge"
        onClose={closeDialog}
        pending={pending}
        submitLabel="Delete"
        onSubmit={() => {
          run(
            async () => deleteRecurringCharge(id),
            () => {
              router.push(routes.workspace());
            },
          );
        }}
        submitButtonProps={{ color: "error" }}
      >
        <Stack spacing={1}>
          <Typography>Delete {name}?</Typography>
          <Typography variant="body2" color="text.secondary">
            Its transactions are kept, but no longer say that they paid it. To
            keep its history, end it instead.
          </Typography>
          {errorMessage}
        </Stack>
      </FormDialog>
    </>
  );
};

export default RecurringChargeActions;
