import createHubAuth from "@shared/auth-client/createHubAuth";

/**
 * Returns a required environment variable, or explains which one is missing.
 */
const requireEnvironment = function (name: string): string {
  const value = process.env[name];
  if (typeof value === "undefined" || value.trim() === "") {
    throw new Error(`${name} must be configured to sign in through the hub.`);
  }
  return value;
};

/**
 * Signs users in to the launcher through the identity service, as the `hub` client. The settings are read when the app first signs a request
 * in, since they exist only when it runs.
 */
const hubAuth = createHubAuth(() => ({
  appId: "hub",
  clientSecret: requireEnvironment("HUB_CLIENT_SECRET"),
  hubUrl: requireEnvironment("HUB_ISSUER"),
  appUrl: requireEnvironment("PUBLIC_ORIGIN"),
  secret: requireEnvironment("AUTH_SECRET"),
  accessDeniedPath: "/access-denied",
}));

export default hubAuth;
