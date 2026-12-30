import { type DateRange, defaultDateRange } from "@/framework/routes/dateRange";
import {
  OverviewAttentionKindModel,
  type components,
} from "@/framework/data/api";
import {
  formatCurrency,
  formatSignedCurrency,
} from "@/framework/currencyHelpers";
import type { Route } from "next";
import accountingPeriodRoutes from "@/accounting-periods/routes";
import { expectedIncomeSourcesId } from "@/accounting-periods/workspace/helpers";
import { formatShortDate } from "@/framework/dateHelpers";
import transactionRoutes from "@/transactions/routes";

/**
 * A group of related items needing attention.
 */
type OverviewAttentionGroup =
  components["schemas"]["OverviewAttentionGroupModel"];

/**
 * Search params for the overview page.
 */
interface OverviewSearchParams {
  history?: string;
}

/**
 * Gets the overview URL showing the provided balance history length. The default length is left out, so the URL
 * matches a direct visit to the overview.
 */
const getOverviewUrl = function (history: DateRange): Route {
  return history === defaultDateRange ? "/" : `/?history=${history}`;
};

/**
 * Formats a count with its noun, adding an "s" when there is not exactly one.
 */
const pluralize = function (count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? "" : "s"}`;
};

/**
 * One item listed for a group needing attention, with an optional amount that is highlighted after its name.
 */
interface OverviewAttentionItemDescription {
  readonly text: string;
  readonly amount?: string;
}

/**
 * What the overview says about a group of items needing attention, and where to resolve it. Items are listed together,
 * followed by how many more there are, while each fact is a separate piece of supporting information.
 */
interface OverviewAttentionDescription {
  readonly title: string;
  readonly amount: string;
  readonly items: readonly OverviewAttentionItemDescription[];
  readonly remainingItemCount: number;
  readonly facts: readonly string[];
  readonly href: Route;
}

/**
 * Describes a group of items needing attention, with links that return to the provided URL. Goal groups link to the
 * current period's Fund Goals, and income groups to its Expected Income Sources.
 */
const describeAttentionGroup = function (
  group: OverviewAttentionGroup,
  currentPeriodId: string | null,
  returnUrl: string,
): OverviewAttentionDescription {
  const remainingItemCount = group.itemCount - group.topItems.length;
  const getGoalsHref = (tab: string): Route =>
    currentPeriodId === null
      ? accountingPeriodRoutes.workspace({ returnUrl })
      : accountingPeriodRoutes.workspaceDetail(currentPeriodId, {
          returnUrl,
          tab,
        });
  const describeOutOfRange = (
    kind: string,
    tab: string,
  ): OverviewAttentionDescription => ({
    title: `${group.count.toString()} ${kind} ${group.count === 1 ? "goal" : "goals"} outside range`,
    amount: `${formatCurrency(group.amount)} off goal`,
    items: group.topItems.map((item) => ({
      text: item.name,
      amount: formatSignedCurrency(item.amount),
    })),
    remainingItemCount,
    facts: [],
    href: getGoalsHref(tab),
  });
  const oldestDate =
    typeof group.oldestDate === "string"
      ? formatShortDate(new Date(`${group.oldestDate}T00:00:00`))
      : null;

  switch (group.kind) {
    case OverviewAttentionKindModel.FundGoalsOutOfRange:
      return describeOutOfRange("fund", "funds");
    case OverviewAttentionKindModel.AccountGoalsOutOfRange:
      return describeOutOfRange("account", "accounts");
    case OverviewAttentionKindModel.GoalsBehind:
      return {
        title: `${pluralize(group.count, "fund goal")} not fully funded`,
        amount: `${formatCurrency(group.amount)} remaining`,
        items: group.topItems.map((item) => ({
          text: item.name,
          amount: formatCurrency(item.amount),
        })),
        remainingItemCount,
        facts: [],
        href: getGoalsHref("funds"),
      };
    case OverviewAttentionKindModel.UnpostedTransactions:
      return {
        title: `${pluralize(group.count, "transaction")} not posted`,
        amount: `${formatSignedCurrency(group.amount)} pending`,
        items: group.topItems.map((item) => ({
          text: `${item.name} (${item.count ?? 0})`,
        })),
        remainingItemCount,
        facts: oldestDate === null ? [] : [`Oldest ${oldestDate}`],
        href: transactionRoutes.workspace({
          fullyPosted: "false",
          returnUrl,
        }),
      };
    case OverviewAttentionKindModel.IncomeNotReceived:
    default:
      return {
        title: `${pluralize(group.count, "income source")} behind`,
        amount: `${formatCurrency(group.amount)} short`,
        items: group.topItems.map((item) => ({
          text: item.name,
          amount: formatSignedCurrency(-item.amount),
        })),
        remainingItemCount,
        facts: [
          ...(group.income === null || group.income === undefined
            ? []
            : [
                `${formatCurrency(group.income.receivedAmount)} of ${formatCurrency(group.income.expectedAmount)} received`,
              ]),
          ...(oldestDate === null ? [] : [`Behind since ${oldestDate}`]),
        ],
        href:
          currentPeriodId === null
            ? accountingPeriodRoutes.workspace({ returnUrl })
            : `${accountingPeriodRoutes.workspaceDetail(currentPeriodId, { returnUrl })}#${expectedIncomeSourcesId}`,
      };
  }
};

export { describeAttentionGroup, getOverviewUrl };
export type { OverviewSearchParams };
