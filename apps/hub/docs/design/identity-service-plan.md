# Identity service: build plan

Status: draft (2026-12-30), for review. This is step 2 of the plan in
[app-suite.md](../../../../docs/design/app-suite.md), building the identity service that [hub.md](hub.md) describes.
Delete this plan in the change that completes it.

## Goal

A working identity service in `apps/hub/backend`, run and tested locally:

- It signs users in with Google, or with the development identities locally.
- It issues tokens for each app a user has a grant for, and refuses the rest.
- It serves the admin API.
- It imports finance's users.

Nothing deploys, and finance is unchanged, until steps 3 to 5.

## What the documentation confirmed

Checked against the OpenIddict documentation and release notes on 2026-12-30:

- **Version.** OpenIddict 7.10.1 is the latest stable release, and supports ASP.NET Core 10.
- **Encryption.** The server encrypts every token type by default. `DisableAccessTokenEncryption()` turns it off for
  access tokens only. Authorization codes and refresh tokens stay encrypted, which suits the design, since only the
  identity service reads those.
- **Refresh token reuse.** Since 7.10, the release notes say that replaying a token revokes the authorization it
  belongs to, and the client has to sign in again. That is the reuse handling the design wants.
- **Passthrough.** `EnableAuthorizationEndpointPassthrough()`, `EnableTokenEndpointPassthrough()`, and
  `EnableEndSessionEndpointPassthrough()` hand each request to our own controller after OpenIddict has validated it.
  That is where the grant, status, and 7-day checks go.
- **Credentials.** Production should use two RSA keys, one for signing and one for encryption, separate from the HTTPS
  certificate. They can be given as raw keys (`AddSigningKey`, `AddEncryptionKey`). The development certificates are
  only for local use.
- **Google.** OpenIddict's client includes a Google web provider. ASP.NET Core's own Google handler is the other
  choice.

The questions the documentation did not answer were settled by the spike in step 1.

## Steps

Each step leaves the full CI pipeline passing.

### 1. Spike the open questions (done)

A throwaway OpenIddict 7.10.1 server and API, outside the repository, answered these on 2026-12-30:

- **The standard JWT bearer handler works.** With access token encryption off, the API validated OpenIddict's tokens
  with Microsoft's handler from the published metadata, checking issuer and audience, and mapped `role` to its role
  policy. A tampered token was refused.
- **SQLite works** with OpenIddict's Entity Framework Core stores. The spike created its schema directly, so
  migrations are first exercised in step 3.
- **Refresh tokens rotate** on each use. Reusing an old one inside the default leeway still succeeds. With no leeway,
  reuse is refused and the newer refresh token from the same sign-in stops working too, so the whole sign-in is
  revoked.
- **Key files work.** Signing and encryption keys created as PEM files on first start and loaded with
  `AddSigningKey` and `AddEncryptionKey` survive restarts.
- **Packages.** OpenIddict 7.10.1 pulls in `Microsoft.Bcl.Cryptography` 10.0.2, which has a high-severity advisory.
  The hub pins 10.0.16, the first patched version, centrally, and `SQLitePCLRaw.bundle_e_sqlite3` as finance does.

Google sign-in was decided in step 4: ASP.NET Core's OpenID Connect handler, pointed at Google.

### 2. Tooling for a second app

Done: the `forche` command, per-app command groups and the app list (`orchestrator/core/apps.py`), and per-app local
data (`debug/finance/`, compose project `finance-dev`). Left for step 3, when the hub has code to build: the hub's
entry in the app list, CI jobs and path filters per app, container builds per app, and debug environment values per
app, since `debug/.env` holds only finance's database and log paths today.

Today the orchestrator's commands act on finance alone, and it still carries the Financial Tracker's names. This step
comes before any hub code.

- **The `forche` command.** The orchestrator is installed as `forche` instead of `ft`, and its Python package is
  renamed from `financial-tracker-orchestrator`. The README, `AGENTS.md` files, workflows, and editor tasks follow.
- **Command groups per app.** Commands that belong to one app sit under that app's name: `forche finance backend
test`, `forche finance frontend models`, `forche finance debug stack-up`, `forche hub backend test`. Commands for
  the whole repository stay at the top level: `ci`, `python`, `deps`, `security`, `env`, `release`, `deploy`, and
  `backup`. `forche ci <job>` still runs a job for every app.
- **An app list.** Each app's groups are registered from a short list giving its folder and which kinds of commands
  it has (backend, frontend, API models, debug stack). A new app is one entry, and its commands appear in
  `forche --help`.
- **Per-app local data.** `debug/` holds one folder per app (`debug/finance/`), and the dev compose project is named
  per app (`finance-dev`).
- **CI.** The verification workflow gets path filters and jobs per app, calling the per-app commands, so a change to
  one app does not rebuild another.
- **Docker.** Container builds per app. Finance's image names (`financial-tracker-*`) stay as they are, because
  releases, deployments, and rollbacks refer to them. Step 5 renames them along with the rest of the deployment.

Finance's builds, tests, releases, and deployments must work exactly as before at the end of this step.

### 3. Projects and data model

Done, with the step 2 work it waited for:

- The hub is in the app list, with backend commands only (`forche hub backend ...`).
- One backend CI job, and the NuGet vulnerability scan, cover every app with a backend, and the backend path filters
  match any app. Jobs per app can come when the hub has a frontend and images.
- Users, grants, invitations, and the audit log are in `Domain` and `Data`, with one migration that also creates
  OpenIddict's tables. Each configured app is registered as a client at startup.
- Packages: the Microsoft 10.0 family moved to 10.0.16 for every app (OpenIddict 7.10.1 needs at least 10.0.15, and 10.0.16 fixes CVE-2026-128145), and
  `Microsoft.OpenApi` to 2.13.1 to match. Central transitive pinning holds `Microsoft.Bcl.Cryptography` at 10.0.16.

Planned:

- **Projects.** `apps/hub/backend` mirrors finance: `Domain`, `Data`, `Models`, `Rest`, `Migrator`, and `Tests`, in
  one solution, using the root props.
- **Domain.** User, AppGrant, Invitation, and AuditEvent, with `UserManagementService` ported from finance and
  extended for grants and the administrator flag. Finance's user management tests are ported with it.
- **Data.** A SQLite database with Entity Framework Core, holding both these tables and OpenIddict's own.
- **Apps.** The committed app list (id, name, description, icon, roles) lives in the identity service's configuration.
  Each app's URL and client secret come from environment variables. At startup the service registers or updates an
  OpenID Connect client for each app.

### 4. Sign-in and tokens

Done. Tests sign in through the development page as a client would, and cover tokens, refresh, a missing grant,
removed access, disabled users, the 7-day limit, refresh token reuse, and signing out of every app. The service reads
`AUTH_MODE`, `HUB_ISSUER`, `KEYS_DIRECTORY`, and, with Google, `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`; the suite
plan's deployment step adds them to the environment profiles. Signing in with a real Google account is checked by hand once a
Google client exists for the hub.

Planned:

- **Session.** A cookie for `auth.<domain>` keeps a user signed in to the suite.
- **Google sign-in**, with the method chosen in step 1, applying the rules carried over from finance.
- **Authorization endpoint.** It checks the session, the user's status, and their grant for the client's app. It then
  issues a code whose token claims are `sub`, `aud`, `role`, `name`, and `email`.
- **Token endpoint.** Code exchange, and refresh with the checks repeated: status, grant, and the 7-day limit from
  sign-in.
- **End-session endpoint.** It ends the hub session and revokes the user's authorizations for every app.
- **Keys.** On first start the service creates the signing and encryption keys in its data volume. Later starts load
  them from there, so they are backed up with the database.
- **Development mode.** A sign-in page listing the development identities instead of Google. They are created on
  first start with grants for every app.

### 5. Admin API

Done: the endpoints in `hub.md` as controllers, with tests that call them with real launcher tokens and an app token
that they refuse.

### 6. Migrator

Done: the migrator applies migrations, imports finance's users when `FINANCE_DATABASE_PATH` is set, and then creates the
bootstrap invitation if there is still no administrator. The import is tested against a finance database with each
role, each invitation status, and role changes in both directions, and was checked against a copy of a real finance
database.

### 7. Logging and tests

Done. The log test found that OpenIddict writes the PKCE code verifier in its request logs, so its dispatcher now logs
only warnings. The hub's logging settings match finance's. Coverage is above the minimums.

Planned:

- **Logging.** No log ever includes the `Authorization` header, a token, or a cookie. A test sends an authenticated
  request, and checks that the token appears nowhere in the captured log output.
- **Sign-in tests.** An integration test acting as a client signs in through the development page, exchanges the
  code, calls a protected endpoint, and refreshes.
- **Refusal tests.** Signing in is refused without a grant, and refreshing is refused after the grant is removed,
  after disabling, after 7 days, and after a reused refresh token.
- **Other tests.** The admin API, the last-administrator rule, and the finance import.
- **Coverage.** The same coverage minimums as finance.

## Done when

- The identity service runs locally beside finance's dev stack, which itself is unchanged.
- The development identities can sign in through a test client and receive the right tokens.
- Every rule in `hub.md` has a test.
- `hub.md` records the spike's answers.

## Open questions

- **Auth.js's future.** Auth.js says it is now part of Better Auth. Before step 3 of the suite plan builds the shared
  sign-in package on it, check whether Auth.js is still maintained for Next.js, or whether Better Auth is the better
  choice. Finance's current Google sign-in is also on Auth.js.
