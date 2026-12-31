import { redirect } from "next/navigation";

/**
 * Sends the user to the suite's launcher, which lists every app they can use.
 */
const GET = function (): never {
  const launcherUrl = process.env["LAUNCHER_URL"];
  if (typeof launcherUrl === "undefined" || launcherUrl.trim() === "") {
    throw new Error("LAUNCHER_URL must be configured to link to the launcher.");
  }
  redirect(launcherUrl);
};

export { GET };
