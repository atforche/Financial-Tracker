import { Stack, Typography } from "@mui/material";
import {
  formatDestinationFunds,
  formatDestinationNames,
  formatExpectedAmount,
  formatInterval,
  getPartyId,
} from "@/recurring-charges/helpers";
import ContentSurface from "@/framework/view/ContentSurface";
import type { JSX } from "react";
import OutstandingChargeList from "@/recurring-charges/OutstandingChargeList";
import PageLayout from "@/framework/view/PageLayout";
import ReadOnlyField from "@/framework/forms/ReadOnlyField";
import RecurringChargeActions from "@/recurring-charges/RecurringChargeActions";
import ResponsiveGrid from "@/framework/view/ResponsiveGrid";
import ReturnLink from "@/framework/view/ReturnLink";
import RowList from "@/framework/view/RowList";
import SkippedDates from "@/recurring-charges/SkippedDates";
import StatCard from "@/framework/view/StatCard";
import { formatCurrency } from "@/framework/currencyHelpers";
import { formatShortDate } from "@/framework/dateHelpers";
import getLastOpenDate from "@/recurring-charges/getLastOpenDate";
import getRecurringCharge from "@/recurring-charges/getRecurringCharge";
import { redirect } from "next/navigation";
import routes from "@/recurring-charges/routes";
import transactionRoutes from "@/transactions/routes";

/**
 * Shows one recurring charge: what it comes to, the dates that aren't entered yet, and its past payments.
 */
const RecurringChargeDetailPage = async function ({
  params,
}: {
  readonly params: Promise<{ readonly recurringChargeId: string }>;
}): Promise<JSX.Element> {
  const { recurringChargeId } = await params;
  const [recurringCharge, lastDate] = await Promise.all([
    getRecurringCharge(recurringChargeId),
    getLastOpenDate(),
  ]);
  if (recurringCharge === null) {
    redirect(routes.workspace());
  }
  const { averageMonthlyAmount, destinations, nextDate, payments } =
    recurringCharge;
  const name = formatDestinationNames(destinations);
  const currentUrl = routes.detail(recurringCharge.id);
  const formatDate = (date: string): string =>
    formatShortDate(new Date(`${date}T00:00:00`));

  return (
    <PageLayout>
      <ReturnLink
        returnUrl={undefined}
        fallback={{
          href: routes.workspace(),
          label: "Back to Recurring Charges",
        }}
      />
      <Stack
        direction="row"
        sx={{ alignItems: "center", justifyContent: "space-between" }}
      >
        <Typography variant="h4" sx={{ overflowWrap: "anywhere" }}>
          {name}
        </Typography>
        <RecurringChargeActions recurringCharge={recurringCharge} />
      </Stack>
      <ResponsiveGrid columns={{ xs: 2, lg: 4 }}>
        <StatCard
          label="Next due"
          value={nextDate === null ? "Ended" : formatDate(nextDate)}
          caption={formatInterval(
            recurringCharge.intervalCount,
            recurringCharge.intervalUnit,
          )}
        />
        <StatCard
          label="Amount"
          value={
            recurringCharge.amount === null
              ? "Varies"
              : formatCurrency(recurringCharge.amount)
          }
          caption={
            recurringCharge.amount === null && payments.length > 0
              ? formatExpectedAmount(recurringCharge)
              : "Each time"
          }
        />
        <StatCard
          label="Per month"
          value={
            averageMonthlyAmount === null
              ? "—"
              : formatCurrency(averageMonthlyAmount)
          }
          caption="On average"
        />
        <StatCard
          label="Per year"
          value={
            averageMonthlyAmount === null
              ? "—"
              : formatCurrency(averageMonthlyAmount * 12)
          }
          caption="On average"
        />
      </ResponsiveGrid>
      <ContentSurface>
        <ResponsiveGrid
          columns={{ xs: 1, sm: destinations.length === 1 ? 2 : 3 }}
        >
          <ReadOnlyField label="Account" value={recurringCharge.accountName} />
          {destinations.length === 1 ? (
            <ReadOnlyField
              label="Fund"
              value={formatDestinationFunds(destinations)}
            />
          ) : null}
          {destinations.length === 1
            ? null
            : destinations.map((destination) => (
                <ReadOnlyField
                  key={getPartyId(destination)}
                  label={destination.name}
                  value={[
                    ...(destination.amount === null
                      ? []
                      : [formatCurrency(destination.amount)]),
                    destination.fundName,
                  ].join(" · ")}
                />
              ))}
        </ResponsiveGrid>
      </ContentSurface>
      <OutstandingChargeList
        title="Not Entered"
        // The rest can't be entered until their accounting period is created
        occurrences={recurringCharge.outstandingDates
          .filter((date) => lastDate !== null && date <= lastDate)
          .map((date) => ({ recurringCharge, date }))}
        isCard
        returnUrl={currentUrl}
      />
      <ContentSurface>
        <Stack spacing={1.5}>
          <Typography variant="h5">Payments</Typography>
          {payments.length === 0 ? (
            <Typography variant="body2" color="text.secondary">
              No transactions have paid this yet.
            </Typography>
          ) : (
            <RowList
              rows={payments.map(
                ({ transactionId, date, dueDate, amount }) => ({
                  key: transactionId,
                  href: transactionRoutes.workspaceDetail(transactionId, {
                    returnUrl: currentUrl,
                  }),
                  leading: formatDate(date),
                  title: name,
                  detail: date === dueDate ? "" : `Due ${formatDate(dueDate)}`,
                  value: formatCurrency(amount),
                }),
              )}
            />
          )}
        </Stack>
      </ContentSurface>
      <SkippedDates
        recurringChargeId={recurringCharge.id}
        dates={recurringCharge.skippedDates}
      />
    </PageLayout>
  );
};

export default RecurringChargeDetailPage;
