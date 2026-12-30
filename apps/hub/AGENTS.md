# Hub

The suite's sign-in and user management: an identity service that is the suite's OpenID Connect provider, and a
launcher. The suite-wide standards are in the root [AGENTS.md](../../AGENTS.md). Design notes for the hub are in
[docs/design/](docs/design/), starting with [hub.md](docs/design/hub.md).

## Layout

- `backend/`: the identity service. `Domain` holds users, grants, invitations, the audit log, and their rules, and
  references no other project. `Data` persists them, and OpenIddict's own tables, with Entity Framework Core and
  SQLite. `Models` holds the API request and response types. `Rest` holds the controllers and the application
  setup. `Migrator` applies migrations and creates the bootstrap invitation. `Tests` covers them all.
- The launcher frontend is not built yet.

## Rules

- The hub is the only part of the suite that talks to Google or stores users. Apps learn who someone is, and their
  role, only from the hub's tokens.
- The app list, with each app's roles, is committed in `backend/Rest/appsettings.json`. Each app's URL and client
  secret are set at deployment, as `Apps__<id>__Url` and `Apps__<id>__ClientSecret`.
- Every refused sign-in gives the same message (`UserManagementService.SignInRefusedMessage`), so it reveals nothing
  about which check failed.
- A schema change comes with a migration (`forche hub backend create-migration <name>`).
