import { Stack, Typography } from "@mui/material";
import { formatCurrency, getCurrencyTotal } from "@/framework/currencyHelpers";
import {
  formatDestinationFunds,
  formatDestinationNames,
  formatExpectedAmount,
  formatInterval,
  formatNextDate,
} from "@/recurring-charges/helpers";
import ContentSurface from "@/framework/view/ContentSurface";
import CreateRecurringChargeButton from "@/recurring-charges/CreateRecurringChargeButton";
import type { JSX } from "react";
import PageLayout from "@/framework/view/PageLayout";
import type { RecurringCharge } from "@/recurring-charges/types";
import RecurringChargeSuggestionList from "@/recurring-charges/RecurringChargeSuggestionList";
import ResponsiveGrid from "@/framework/view/ResponsiveGrid";
import RowList from "@/framework/view/RowList";
import StatCard from "@/framework/view/StatCard";
import WorkspaceEmptyState from "@/framework/view/WorkspaceEmptyState";
import createApiClient from "@/framework/data/createApiClient";
import getRecurringChargeSuggestions from "@/recurring-charges/getRecurringChargeSuggestions";
import routes from "@/recurring-charges/routes";
import unwrapApiResponse from "@/framework/data/unwrapApiResponse";

/**
 * Lists recurring charges, which each open their own page.
 */
const RecurringChargeList = function ({
  title,
  recurringCharges,
  stateKey,
}: {
  readonly title: string;
  readonly recurringCharges: readonly RecurringCharge[];
  readonly stateKey: string;
}): JSX.Element {
  return (
    <ContentSurface>
      <Stack spacing={1.5}>
        <Typography variant="h5">{title}</Typography>
        <RowList
          stateKey={stateKey}
          initialRowCount={recurringCharges.length}
          rows={recurringCharges.map((recurringCharge) => ({
            key: recurringCharge.id,
            href: routes.detail(recurringCharge.id),
            leading: formatNextDate(recurringCharge.nextDate),
            title: formatDestinationNames(recurringCharge.destinations),
            detail: [
              formatInterval(
                recurringCharge.intervalCount,
                recurringCharge.intervalUnit,
              ),
              recurringCharge.accountName,
              formatDestinationFunds(recurringCharge.destinations),
            ].join(" · "),
            value:
              recurringCharge.amount === null
                ? "Varies"
                : formatExpectedAmount(recurringCharge),
          }))}
        />
      </Stack>
    </ContentSurface>
  );
};

/**
 * Shows every recurring charge by when it is due next, what they come to, and spending that looks like more of them.
 */
const RecurringChargeWorkspace = async function (): Promise<JSX.Element> {
  const apiClient = await createApiClient();
  const [response, suggestions] = await Promise.all([
    apiClient.GET("/recurring-charges"),
    getRecurringChargeSuggestions(),
  ]);
  const recurringCharges = unwrapApiResponse(
    response,
    "Failed to fetch recurring charges",
  );
  const ongoing = recurringCharges.filter(({ nextDate }) => nextDate !== null);
  const ended = recurringCharges.filter(({ nextDate }) => nextDate === null);
  const monthly = getCurrencyTotal(
    ongoing.map(({ averageMonthlyAmount }) => averageMonthlyAmount),
  );
  const unknownCount = ongoing.filter(
    ({ averageMonthlyAmount }) => averageMonthlyAmount === null,
  ).length;

  return (
    <PageLayout>
      <Stack
        direction="row"
        sx={{ alignItems: "center", justifyContent: "space-between" }}
      >
        <Typography variant="h4">Recurring Charges</Typography>
        <CreateRecurringChargeButton />
      </Stack>
      {ongoing.length === 0 ? null : (
        <ResponsiveGrid columns={{ xs: 2, lg: 4 }}>
          <StatCard
            label="Per month"
            value={formatCurrency(monthly)}
            caption={
              unknownCount === 0
                ? "On average"
                : `Without ${unknownCount.toString()} not paid yet`
            }
          />
          <StatCard
            label="Per year"
            value={formatCurrency(monthly * 12)}
            caption={`${ongoing.length.toString()} recurring ${ongoing.length === 1 ? "charge" : "charges"}`}
          />
        </ResponsiveGrid>
      )}
      <RecurringChargeSuggestionList suggestions={suggestions} />
      {ongoing.length > 0 ? (
        <RecurringChargeList
          title="Next Due"
          recurringCharges={ongoing}
          stateKey="ongoing"
        />
      ) : (
        <WorkspaceEmptyState
          title="No recurring charges yet"
          message="Set up subscriptions and bills to see them listed when they are due."
        />
      )}
      {ended.length === 0 ? null : (
        <RecurringChargeList
          title="Ended"
          recurringCharges={ended}
          stateKey="ended"
        />
      )}
    </PageLayout>
  );
};

export default RecurringChargeWorkspace;
