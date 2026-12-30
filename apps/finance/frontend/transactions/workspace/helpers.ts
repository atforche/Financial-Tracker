import dayjs, { type Dayjs } from "dayjs";
import type { AccountingPeriod } from "@/accounting-periods/types";
import type { TransactionWorkspaceSearchParams } from "@/transactions/workspace/TransactionWorkspace";
import { buildUrl } from "@/framework/routes/helpers";
import { compareAccountingPeriods } from "@/accounting-periods/helpers";
import { getCurrencyDifference } from "@/framework/currencyHelpers";
import { isNotNullOrUndefined } from "@/framework/nullHelpers";
import propertyName from "@/framework/data/propertyName";

/**
 * Gets the default accounting period from a list of accounting periods.
 */
const getDefaultAccountingPeriod = function (
  accountingPeriods: AccountingPeriod[],
): AccountingPeriod | null {
  return accountingPeriods.reduce<AccountingPeriod | null>(
    (latestAccountingPeriod, accountingPeriod) =>
      latestAccountingPeriod === null ||
      compareAccountingPeriods(accountingPeriod, latestAccountingPeriod) > 0
        ? accountingPeriod
        : latestAccountingPeriod,
    null,
  );
};

/**
 * Gets the default date from an accounting period: today during the period's own month, or otherwise its first day. A
 * payment that is expected during the period uses that date instead, except that it isn't dated later than today during
 * that month.
 */
const getDefaultDate = function (
  accountingPeriod: AccountingPeriod | null,
  expectedDate: string | null = null,
  today: Dayjs = dayjs().startOf("day"),
): Dayjs | null {
  if (accountingPeriod === null) {
    return null;
  }
  const firstDay = dayjs(
    `${accountingPeriod.year}-${accountingPeriod.month}-01`,
  );
  const isThisMonth = today.isSame(firstDay, "month");
  const expected = dayjs(expectedDate);
  if (
    expected.isSame(firstDay, "month") &&
    !(isThisMonth && expected.isAfter(today))
  ) {
    return expected;
  }
  return isThisMonth ? today : firstDay;
};

/**
 * Adds the provided transaction ID to the redirect URL as a query parameter.
 */
const redirectWithSelectedTransaction = function (
  redirectUrl: string,
  transactionId: string,
): string {
  const [pathname, search = ""] = redirectUrl.split("?");
  const params = new URLSearchParams(search);
  params.set(
    propertyName<TransactionWorkspaceSearchParams>("selectedTransactionId"),
    transactionId,
  );
  return buildUrl(`${pathname}/${transactionId}`, params);
};

/**
 * Validates the shared transaction details section.
 */
const validateDetails = function (
  accountingPeriod: AccountingPeriod | null,
  date: Dayjs | null,
  defaultDate: Dayjs | null,
): boolean {
  return accountingPeriod !== null && (date !== null || defaultDate !== null);
};

/**
 * Validates the shared transaction summary section.
 */
const validateSummary = function (
  sourceAmount: number | null | undefined,
  destinationAmount: number,
  destinationCount: number,
): boolean {
  return (
    isNotNullOrUndefined(sourceAmount) &&
    destinationCount > 0 &&
    getCurrencyDifference(sourceAmount, destinationAmount) === 0
  );
};

export {
  getDefaultAccountingPeriod,
  getDefaultDate,
  redirectWithSelectedTransaction,
  validateDetails,
  validateSummary,
};
