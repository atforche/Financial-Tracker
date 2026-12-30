"use server";

import createApiClient from "@/framework/data/createApiClient";

/**
 * Server action that gets an account's posted balance through the end of the provided date, or null when it cannot be
 * retrieved.
 */
const getPostedBalanceOnDate = async function ({
  accountId,
  date,
}: {
  readonly accountId: string;
  readonly date: string;
}): Promise<number | null> {
  const client = await createApiClient();
  const { data } = await client.GET("/accounts/date-range", {
    params: {
      query: {
        "Range.Start": date,
        "Range.End": date,
        "Filter.Ids": [accountId],
      },
    },
  });
  return data?.accounts.items[0]?.endingBalance ?? null;
};

export { getPostedBalanceOnDate };
