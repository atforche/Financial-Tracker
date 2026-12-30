"use server";

import createApiClient from "@/framework/data/createApiClient";

/**
 * Server action that gets every fund's posted balance through the end of the provided date, by fund ID, or null when
 * they cannot be retrieved.
 */
const getFundBalancesOnDate = async function (
  date: string,
): Promise<Readonly<Record<string, number>> | null> {
  const client = await createApiClient();
  const { data } = await client.GET("/funds/date-range", {
    params: { query: { "Range.Start": date, "Range.End": date } },
  });
  return data === undefined
    ? null
    : Object.fromEntries(
        data.funds.items.map((fund) => [fund.id, fund.endingBalance]),
      );
};

export default getFundBalancesOnDate;
