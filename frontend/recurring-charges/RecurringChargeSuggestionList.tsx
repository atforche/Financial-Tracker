"use client";

import { Alert, Stack, Typography } from "@mui/material";
import {
  dismissSuggestion,
  setUpSuggestion,
} from "@/recurring-charges/actions";
import {
  formatDestinationFunds,
  formatDestinationNames,
  formatInterval,
} from "@/recurring-charges/helpers";
import ActionIconButton from "@/framework/view/ActionIconButton";
import ContentSurface from "@/framework/view/ContentSurface";
import type { JSX } from "react";
import type { RecurringChargeSuggestion } from "@/recurring-charges/types";
import RowList from "@/framework/view/RowList";
import dayjs from "dayjs";
import { formatCurrency } from "@/framework/currencyHelpers";
import routes from "@/recurring-charges/routes";
import useRecurringChargeAction from "@/recurring-charges/useRecurringChargeAction";
import { useWriteAccess } from "@/framework/auth/ApplicationUserProvider";

/**
 * Props for the RecurringChargeSuggestionList component.
 */
interface RecurringChargeSuggestionListProps {
  readonly title?: string;
  readonly suggestions: readonly RecurringChargeSuggestion[];

  /**
   * The page that this is on, when it isn't the list of recurring charges.
   */
  readonly returnUrl?: string;
}

/**
 * Lists charges that recent spending looks like but that aren't set up yet. Each can be set up as it is, opened to change
 * it first, or dismissed.
 */
const RecurringChargeSuggestionList = function ({
  title: heading = "These look recurring",
  suggestions,
  returnUrl,
}: RecurringChargeSuggestionListProps): JSX.Element | null {
  const canWrite = useWriteAccess();
  const { pending, error, run } = useRecurringChargeAction();
  if (!canWrite || suggestions.length === 0) {
    return null;
  }
  return (
    <ContentSurface>
      <Stack spacing={1.5}>
        <Typography variant="h5">{heading}</Typography>
        {error === null ? null : <Alert severity="error">{error}</Alert>}
        <RowList
          stateKey="suggestions"
          initialRowCount={suggestions.length}
          rows={suggestions.map((suggestion) => {
            const { destinations, accountName, amount, lastAmount } =
              suggestion;
            const title = formatDestinationNames(destinations);
            const transactionId = suggestion.transactionIds.at(-1) ?? "";
            const name = `${title}, ${formatCurrency(lastAmount)}`;
            return {
              key: transactionId,
              href: routes.create({
                transactionId,
                ...(returnUrl === undefined ? {} : { returnUrl }),
              }),
              leading: dayjs(suggestion.nextDate).format("MMM D"),
              title,
              detail: [
                formatInterval(
                  suggestion.intervalCount,
                  suggestion.intervalUnit,
                ),
                accountName,
                formatDestinationFunds(destinations),
              ].join(" · "),
              value: amount === null ? "Varies" : formatCurrency(amount),
              actions: [
                {
                  key: "dismiss",
                  button: (
                    <ActionIconButton
                      action="dismiss"
                      label={`Stop suggesting ${title}`}
                      disabled={pending}
                      onClick={() => {
                        run(async () => dismissSuggestion(suggestion));
                      }}
                    />
                  ),
                },
                {
                  key: "setUp",
                  button: (
                    <ActionIconButton
                      action="add"
                      label={`Set up ${name}`}
                      disabled={pending}
                      onClick={() => {
                        run(async () => setUpSuggestion(suggestion));
                      }}
                    />
                  ),
                },
              ],
            };
          })}
        />
      </Stack>
    </ContentSurface>
  );
};

export default RecurringChargeSuggestionList;
