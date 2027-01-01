"use server";

import createApiClient from "@/framework/data/createApiClient";

/**
 * Server action that gets every account's posted balance through the end of the provided date, by account ID, or null
 * when they cannot be retrieved.
 */
const getAccountBalancesOnDate = async function (
  date: string,
): Promise<Readonly<Record<string, number>> | null> {
  const client = await createApiClient();
  const { data } = await client.GET("/accounts/date-range", {
    params: { query: { "Range.Start": date, "Range.End": date } },
  });
  return data === undefined
    ? null
    : Object.fromEntries(
        data.accounts.items.map((account) => [
          account.id,
          account.endingBalance,
        ]),
      );
};

export default getAccountBalancesOnDate;
