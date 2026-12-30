import {
  formatBalanceEventCounterparty,
  formatNamesAndNote,
} from "@/balance-events/helpers";
import type { AccountType } from "@/accounts/types";
import type { AccountingPeriod } from "@/accounting-periods/types";
import { BalanceEventType } from "@/balance-events/types";
import type { Route } from "next";
import { formatShortDate } from "@/framework/dateHelpers";
import { formatSignedCurrency } from "@/framework/currencyHelpers";
import { isDebtAccountType } from "@/accounts/helpers";
import routes from "@/transactions/routes";

/**
 * Balance event fields needed to list a transaction's effect on an account or fund.
 */
interface EntityEvent {
  readonly transactionId: string;
  readonly transactionDate: string;
  readonly eventDate?: string | null;
  readonly note?: string | null;

  /**
   * Funds the transaction is assigned to, given for events on an account.
   */
  readonly fundNames?: readonly string[];

  /**
   * Accounts the money moved through, given for events on a fund.
   */
  readonly accountNames?: readonly string[];
  readonly type: BalanceEventType;
  readonly amount: number;
  readonly isPosted: boolean;
  readonly source:
    | { readonly displayName: string }
    | readonly { readonly displayName: string }[];
  readonly destinations: readonly { readonly displayName: string }[];
  readonly account?: {
    readonly id: string;
    readonly name: string;
    readonly type: AccountType;
  };
  readonly accountingPeriod?: AccountingPeriod;
}

/**
 * Gets the detail shown beside the other party: the funds on an account's events or the accounts on a fund's, then the note.
 */
const getEventDetail = function (event: EntityEvent): string {
  return formatNamesAndNote(
    event.fundNames ?? event.accountNames ?? [],
    event.note,
  );
};

/**
 * Builds the list row for a balance event. The value shows how the balance moved, and green marks a credit. Identical events can share every field, so the row's index keeps its key unique.
 */
const getTransactionRow = function (
  event: EntityEvent,
  index: number,
  returnUrl: string,
): {
  readonly key: string;
  readonly href: Route;
  readonly leading: string;
  readonly title: string;
  readonly detail: string;
  readonly value: string;
  readonly valueColor?: string;
} {
  const isCredit = event.type === BalanceEventType.Credit;
  // A credit is good for every account, but it lowers the balance of a debt account, so the sign follows the balance
  const raisesBalance =
    event.account !== undefined && isDebtAccountType(event.account.type)
      ? !isCredit
      : isCredit;
  return {
    key: `${event.transactionId}-${index.toString()}`,
    href: routes.workspaceDetail(event.transactionId, { returnUrl }),
    leading: formatShortDate(
      new Date(`${event.eventDate ?? event.transactionDate}T00:00:00`),
    ),
    title: formatBalanceEventCounterparty(event),
    detail: getEventDetail(event),
    value: formatSignedCurrency(raisesBalance ? event.amount : -event.amount),
    ...(isCredit ? { valueColor: "success.main" } : {}),
  };
};

export { getEventDetail, type EntityEvent };
export default getTransactionRow;
