import type {
  RecurringChargeLink,
  RecurringChargeOccurrence,
} from "@/recurring-charges/types";
import { isSameLink, toLink } from "@/recurring-charges/helpers";
import { ComboBoxEntryField } from "@/framework/forms/ComboBoxEntryField";
import type { JSX } from "react";
import ReadOnlyField from "@/framework/forms/ReadOnlyField";
import { formatCurrency } from "@/framework/currencyHelpers";
import { formatShortDate } from "@/framework/dateHelpers";

/**
 * Props for the RecurringChargeEntryField component.
 */
interface RecurringChargeEntryFieldProps {
  readonly payableCharges?: readonly RecurringChargeOccurrence[];
  readonly value: RecurringChargeLink | null;
  readonly setValue: ((link: RecurringChargeLink | null) => void) | null;
}

/**
 * What the user can choose: a date that a recurring charge is due, or none.
 */
type RecurringChargeChoice = RecurringChargeLink | "none";

const noCharges: readonly RecurringChargeOccurrence[] = [];

/**
 * Lets the user choose which date of a recurring charge spending pays, or that it doesn't pay any.
 */
const RecurringChargeEntryField = function ({
  payableCharges = noCharges,
  value,
  setValue,
}: RecurringChargeEntryFieldProps): JSX.Element {
  const getLabel = (link: RecurringChargeLink | null): string => {
    if (link === null) {
      return "Not a recurring charge";
    }
    const amount =
      payableCharges.find((occurrence) => isSameLink(toLink(occurrence), link))
        ?.recurringCharge.amount ?? null;
    const due = `Due ${formatShortDate(new Date(`${link.date}T00:00:00`))}`;
    // A location's charges are told apart by their amounts
    return amount === null ? due : `${due} · ${formatCurrency(amount)}`;
  };
  if (setValue === null) {
    return <ReadOnlyField label="Recurring Charge" value={getLabel(value)} />;
  }
  return (
    <ComboBoxEntryField<RecurringChargeChoice>
      label="Recurring Charge"
      options={[
        ...payableCharges
          .map(toLink)
          .map((link) => ({ label: getLabel(link), value: link })),
        { label: getLabel(null), value: "none" as const },
      ]}
      value={{ label: getLabel(value), value: value ?? "none" }}
      setValue={(option) => {
        const choice = option?.value ?? "none";
        setValue(choice === "none" ? null : choice);
      }}
      isOptionEqualToValue={(left, right) =>
        left.value === "none" || right.value === "none"
          ? left.value === right.value
          : isSameLink(left.value, right.value)
      }
    />
  );
};

export default RecurringChargeEntryField;
