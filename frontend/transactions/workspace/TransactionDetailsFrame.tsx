import type { JSX, ReactNode } from "react";
import TransactionSection, {
  type FrameColor,
} from "@/transactions/workspace/TransactionSection";
import { getMaximumDate, getMinimumDate } from "@/accounting-periods/helpers";
import type { AccountingPeriod } from "@/accounting-periods/types";
import AccountingPeriodEntryField from "@/accounting-periods/AccountingPeriodEntryField";
import Add from "@mui/icons-material/Add";
import { Button } from "@mui/material";
import ConstrainedContent from "@/framework/view/ConstrainedContent";
import DateEntryField from "@/framework/forms/DateEntryField";
import type { Dayjs } from "dayjs";
import ResponsiveGrid from "@/framework/view/ResponsiveGrid";
import StringEntryField from "@/framework/forms/StringEntryField";
import TransactionTypeField from "@/transactions/workspace/TransactionTypeField";

/**
 * Props for the TransactionDetailsFrame component.
 */
interface TransactionDetailsFrameProps {
  readonly accountingPeriods: AccountingPeriod[];
  readonly accountingPeriod: AccountingPeriod | null;
  readonly setAccountingPeriod:
    ((accountingPeriod: AccountingPeriod | null) => void) | null;
  readonly date: Dayjs | null;
  readonly setDate: ((date: Dayjs | null) => void) | null;
  readonly note: string;
  readonly setNote: ((note: string) => void) | null;

  /**
   * Whether to show the entry field for a note that is still empty.
   */
  readonly isNoteOpen?: boolean;
  readonly onAddNote?: () => void;
  readonly headerContent?: ReactNode;
  readonly color?: FrameColor;
}

/**
 * Displays the shared type, accounting period, and date fields for transaction forms. Most transactions need no note, so its field
 * appears only once the user asks for it or the transaction already has one.
 */
const TransactionDetailsFrame = function ({
  accountingPeriods,
  accountingPeriod,
  setAccountingPeriod,
  date,
  setDate,
  note,
  setNote,
  isNoteOpen = false,
  onAddNote,
  headerContent,
  color = "info",
}: TransactionDetailsFrameProps): JSX.Element {
  const showNote = note !== "" || isNoteOpen;
  const canAddNote = setNote !== null && !showNote;
  return (
    <ConstrainedContent maxWidth={1200}>
      <TransactionSection
        title="Details"
        incomplete={color === "error"}
        headerContent={headerContent}
      >
        <TransactionTypeField />
        {/* Viewing fits the period and date side by side on phones */}
        <ResponsiveGrid
          minimumColumnWidth={setDate === null ? 140 : 220}
          spacing={2}
        >
          <AccountingPeriodEntryField
            label="Accounting Period"
            options={accountingPeriods}
            value={accountingPeriod}
            setValue={setAccountingPeriod}
          />
          <DateEntryField
            label="Date"
            value={date}
            setValue={setDate}
            minDate={accountingPeriod ? getMinimumDate(accountingPeriod) : null}
            maxDate={accountingPeriod ? getMaximumDate(accountingPeriod) : null}
          />
        </ResponsiveGrid>
        {showNote ? (
          <StringEntryField
            label="Note"
            value={note}
            setValue={setNote}
            autoFocus={isNoteOpen}
          />
        ) : null}
        {canAddNote ? (
          <Button
            size="small"
            startIcon={<Add />}
            onClick={onAddNote}
            sx={{ alignSelf: "flex-start" }}
          >
            Add note
          </Button>
        ) : null}
      </TransactionSection>
    </ConstrainedContent>
  );
};

export default TransactionDetailsFrame;
