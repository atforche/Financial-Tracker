"use server";

import type { Location } from "@/locations/types";
import createApiClient from "@/framework/data/createApiClient";
import describeActionFailure from "@/framework/forms/describeActionFailure";
import { revalidatePath } from "next/cache";

/**
 * Renames a location, returning why it failed or null on success.
 */
const renameLocation = async function (
  locationId: string,
  name: string,
): Promise<string | null> {
  const client = await createApiClient();
  const { error } = await client.POST("/locations/{locationId}", {
    params: { path: { locationId } },
    body: { name: name.trim() },
  });
  if (error !== undefined) {
    return describeActionFailure(error, "Unable to rename this location.");
  }
  revalidatePath("/locations", "layout");
  return null;
};

/**
 * Deletes a location that no transaction uses, returning why it failed or null on success.
 */
const deleteLocation = async function (
  locationId: string,
): Promise<string | null> {
  const client = await createApiClient();
  const { error } = await client.DELETE("/locations/{locationId}", {
    params: { path: { locationId } },
  });
  if (error !== undefined) {
    return describeActionFailure(
      error,
      "This location cannot be deleted while transactions use it.",
    );
  }
  revalidatePath("/locations", "layout");
  return null;
};

/**
 * Moves every transaction from one location to another and removes the first, returning why it failed or null on
 * success.
 */
const mergeLocation = async function (
  sourceLocationId: string,
  targetLocationId: string,
): Promise<string | null> {
  const client = await createApiClient();
  const { error } = await client.POST(
    "/locations/{sourceLocationId}/consolidate",
    {
      params: { path: { sourceLocationId } },
      body: { targetLocationId },
    },
  );
  if (error !== undefined) {
    return describeActionFailure(error, "Unable to merge these locations.");
  }
  revalidatePath("/locations", "layout");
  return null;
};

/**
 * Gets every location, for choosing which one to merge into.
 */
const getLocationOptions = async function (): Promise<Location[]> {
  const client = await createApiClient();
  const { data } = await client.GET("/locations");
  return data?.items ?? [];
};

export { deleteLocation, getLocationOptions, mergeLocation, renameLocation };
