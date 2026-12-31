# Auth client

Signs an app frontend in through the hub, with Better Auth. Apps import it as `@shared/auth-client/<path>`. The
design is in the hub's [design notes](../../apps/hub/docs/design/hub.md) ("The shared sign-in package"), and the
suite-wide standards are in the root [AGENTS.md](../../AGENTS.md).

- Nothing here knows about any app. An app passes `createHubAuth` a function that returns its id, URLs, and secrets;
  this package reads no environment variables. The function is called on first use, because an app's settings exist
  only when it runs, not while Next.js builds it.
- Sessions are stateless: Better Auth keeps the session and the hub's tokens in encrypted cookies, with no database.
- Tokens are refreshed only in the proxy, a few minutes before they expire. Pages and server components cannot set
  cookies, so a refresh there would lose the rotated refresh token, and the hub would see the old one reused.
- Tokens never reach the browser or the logs.
- Files import each other by relative path.
