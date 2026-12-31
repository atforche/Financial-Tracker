import type { NextRequest, NextResponse } from "next/server";
import hubAuth from "@/auth";

/**
 * Signs requests in through the hub and keeps their access token fresh.
 */
const proxy = async function (request: NextRequest): Promise<NextResponse> {
  return hubAuth.proxy(request);
};

export default proxy;
