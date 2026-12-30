import { Divider, Stack, Typography } from "@mui/material";
import {
  type RecurringChargePayer,
  type RecurringChargeSummary,
  formatDestinationFunds,
  formatDestinationNames,
  formatInterval,
  formatNextDate,
} from "@/recurring-charges/helpers";
import ContentSurface from "@/framework/view/ContentSurface";
import type { JSX } from "react";
import ReadOnlyField from "@/framework/forms/ReadOnlyField";
import ResponsiveGrid from "@/framework/view/ResponsiveGrid";
import RowList from "@/framework/view/RowList";
import { formatCurrency } from "@/framework/currencyHelpers";
import routes from "@/recurring-charges/routes";

/**
 * Props for the PeriodRecurringCharges component.
 */
interface PeriodRecurringChargesProps {
  readonly summary: RecurringChargeSummary;

  /**
   * Whether these are an account's, which each name their funds, or a fund's, which each name their account.
   */
  readonly payerType: RecurringChargePayer["type"];
}

/**
 * Lists the recurring charges that an account or fund pays for, with what they come to per month and what is still due
 * in the period.
 */
const PeriodRecurringCharges = function ({
  summary: { charges, monthlyAmount, dueAmount },
  payerType,
}: PeriodRecurringChargesProps): JSX.Element {
  const unknownCount = charges.filter(
    (charge) => charge.monthlyAmount === null,
  ).length;
  return (
    <ContentSurface>
      <Stack spacing={1.5}>
        <Typography variant="h5">Recurring Charges</Typography>
        <ResponsiveGrid columns={{ xs: 2 }} spacing={4}>
          <ReadOnlyField
            label="Monthly average"
            value={
              unknownCount === 0
                ? formatCurrency(monthlyAmount)
                : `${formatCurrency(monthlyAmount)}, without ${unknownCount.toString()} not paid yet`
            }
          />
          <ReadOnlyField
            label="Still due this period"
            value={formatCurrency(dueAmount)}
          />
        </ResponsiveGrid>
        <Divider />
        <RowList
          stateKey="recurringCharges"
          initialRowCount={5}
          rows={charges.map(({ recurringCharge, expectedAmount }) => ({
            key: recurringCharge.id,
            href: routes.detail(recurringCharge.id),
            leading: formatNextDate(recurringCharge.nextDate),
            title: formatDestinationNames(recurringCharge.destinations),
            detail: [
              formatInterval(
                recurringCharge.intervalCount,
                recurringCharge.intervalUnit,
              ),
              payerType === "fund"
                ? recurringCharge.accountName
                : formatDestinationFunds(recurringCharge.destinations),
            ].join(" · "),
            value:
              expectedAmount === null
                ? "Varies"
                : formatCurrency(expectedAmount),
          }))}
        />
      </Stack>
    </ContentSurface>
  );
};

export default PeriodRecurringCharges;
