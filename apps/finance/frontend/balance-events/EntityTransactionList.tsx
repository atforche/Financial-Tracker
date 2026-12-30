"use client";

import {
  Box,
  ButtonBase,
  Collapse,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import type { JSX, ReactNode } from "react";
import getTransactionRow, {
  type EntityEvent,
  getEventDetail,
} from "@/balance-events/getTransactionRow";
import usePageState, {
  isString,
  isStringArray,
} from "@/framework/routes/usePageState";
import ActionIconButton from "@/framework/view/ActionIconButton";
import { BalanceEventType } from "@/balance-events/types";
import ContentSurface from "@/framework/view/ContentSurface";
import ExpandMore from "@mui/icons-material/ExpandMore";
import PostTransactionButton from "@/transactions/workspace/PostTransactionButton";
import RowList from "@/framework/view/RowList";
import dayjs from "dayjs";
import { formatBalanceEventCounterparty } from "@/balance-events/helpers";
import { useWriteAccess } from "@/framework/auth/ApplicationUserProvider";

/**
 * Posted events in one calendar month.
 */
interface MonthGroup {
  readonly key: string;
  readonly events: EntityEvent[];
}

/**
 * Groups posted events by month, keeping their newest-first order.
 */
const groupByMonth = function (events: readonly EntityEvent[]): MonthGroup[] {
  const groups = new Map<string, MonthGroup>();
  events.forEach((event) => {
    const key = (event.eventDate ?? event.transactionDate).slice(0, 7);
    const group = groups.get(key) ?? { key, events: [] };
    group.events.push(event);
    groups.set(key, group);
  });
  return [...groups.values()].sort((first, second) =>
    second.key.localeCompare(first.key),
  );
};

/**
 * Lists how transactions affected an account or fund across a date range: pending ones first, then posted ones by
 * month. Transactions pending on an account can be posted to it from here. Only the newest month starts open, and a
 * search opens every month with a match.
 */
const EntityTransactionList = function ({
  entityName,
  events,
  returnUrl,
  addTransactionHref,
  children = null,
}: {
  readonly entityName: "account" | "fund";
  readonly events: readonly EntityEvent[];
  readonly returnUrl: string;
  readonly addTransactionHref: string;

  /**
   * Shown above the transactions, except while searching them.
   */
  readonly children?: ReactNode;
}): JSX.Element {
  const canWrite = useWriteAccess();
  const [search, setSearch] = usePageState("transactionSearch", "", isString);
  // Months toggled from their default, the newest open and the rest closed
  const [toggledMonths, setToggledMonths] = usePageState<string[]>(
    "transactionMonths",
    [],
    isStringArray,
  );
  const term = search.trim().toLowerCase();
  const matches = events.filter(
    (event) =>
      formatBalanceEventCounterparty(event).toLowerCase().includes(term) ||
      getEventDetail(event).toLowerCase().includes(term),
  );
  const pending = matches.filter((event) => !event.isPosted);
  const months = groupByMonth(matches.filter((event) => event.isPosted));
  const newestMonth = groupByMonth(events.filter((event) => event.isPosted)).at(
    0,
  )?.key;
  const toggleMonth = function (key: string): void {
    setToggledMonths((current) =>
      current.includes(key)
        ? current.filter((month) => month !== key)
        : [...current, key],
    );
  };
  const getRows = (
    items: readonly EntityEvent[],
  ): ReturnType<typeof getTransactionRow>[] =>
    items.map((event, index) => getTransactionRow(event, index, returnUrl));

  const pendingRows = getRows(pending).map((row, index) => {
    const event = pending[index];
    return canWrite &&
      event?.account !== undefined &&
      event.accountingPeriod !== undefined
      ? {
          ...row,
          actions: [
            {
              key: "post",
              button: (
                <PostTransactionButton
                  transactionId={event.transactionId}
                  transactionDate={event.transactionDate}
                  accountingPeriod={event.accountingPeriod}
                  account={event.account}
                  otherParty={formatBalanceEventCounterparty(event)}
                  isIncoming={event.type === BalanceEventType.Credit}
                  amount={event.amount}
                  redirectUrl={returnUrl}
                />
              ),
            },
          ],
        }
      : row;
  });

  return (
    <ContentSurface>
      <Stack spacing={1.5}>
        <Stack
          direction={{ xs: "column", sm: "row" }}
          spacing={2}
          sx={{
            alignItems: { xs: "stretch", sm: "center" },
            justifyContent: "space-between",
          }}
        >
          <Stack
            direction="row"
            spacing={1}
            sx={{ alignItems: "center", justifyContent: "space-between" }}
          >
            <Typography variant="h5">Transactions</Typography>
            {canWrite ? (
              <ActionIconButton
                action="add"
                label="Add transaction"
                href={addTransactionHref}
              />
            ) : null}
          </Stack>
          <TextField
            label="Search transactions"
            size="small"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
            }}
          />
        </Stack>
        {term === "" ? children : null}
        {matches.length === 0 ? (
          <Typography variant="body2" color="text.secondary">
            {term === ""
              ? `No transactions affected this ${entityName} in this range.`
              : "No transactions match this search."}
          </Typography>
        ) : null}
        {pending.length === 0 ? null : (
          <Box>
            <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
              Pending
            </Typography>
            <RowList rows={pendingRows} initialRowCount={pending.length} />
          </Box>
        )}
        {months.map((month) => {
          const isOpen =
            term !== "" ||
            (month.key === newestMonth) !== toggledMonths.includes(month.key);
          return (
            <Box key={month.key}>
              <ButtonBase
                aria-expanded={isOpen}
                disabled={term !== ""}
                onClick={() => {
                  toggleMonth(month.key);
                }}
                sx={{
                  display: "flex",
                  gap: 2,
                  justifyContent: "flex-start",
                  py: 0.75,
                  textAlign: "left",
                  width: "100%",
                }}
              >
                <ExpandMore
                  fontSize="small"
                  sx={{ transform: isOpen ? "none" : "rotate(-90deg)" }}
                />
                <Typography
                  variant="subtitle1"
                  sx={{ flexGrow: 1, fontWeight: 600 }}
                >
                  {dayjs(`${month.key}-01`).format("MMMM YYYY")}
                </Typography>
              </ButtonBase>
              <Collapse in={isOpen} unmountOnExit>
                <RowList
                  rows={getRows(month.events)}
                  initialRowCount={month.events.length}
                />
              </Collapse>
            </Box>
          );
        })}
      </Stack>
    </ContentSurface>
  );
};

export default EntityTransactionList;
