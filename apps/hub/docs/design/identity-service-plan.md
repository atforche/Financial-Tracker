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

Not answered by the documentation, so step 1 tests them:

- Whether apps can validate tokens with Microsoft's JWT bearer handler, which the design assumes. The documentation
  only shows OpenIddict's own validation library.
- Whether OpenIddict's Entity Framework Core stores work on SQLite. The documentation's examples all use SQL Server.
- Whether refresh tokens rotate by default, and how much leeway there is before reuse counts.

## Steps

Each step leaves the full CI pipeline passing.

### 1. Spike the open questions

A small throwaway server and API, kept out of the repository, to answer the questions above:

- OpenIddict on SQLite with Entity Framework Core migrations.
- Access tokens without encryption, validated by an API using Microsoft's JWT bearer handler, with the issuer and
  audience checked.
- Refresh tokens: rotation on each use, a reused one revoking the sign-in, and the leeway setting.
- Signing in with Google through OpenIddict's client, compared with ASP.NET Core's Google handler. Choose the one
  needing less code around the authorization endpoint.

Record the answers in `hub.md`. If the JWT bearer handler cannot validate the tokens, apps use OpenIddict's
validation library instead, which the documentation supports, and `hub.md` changes to say so.

### 2. Tooling for a second app

Today the orchestrator's commands act on finance alone, and it still carries the Financial Tracker's names. This step
is its own pull request, before any hub code.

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

- **Projects.** `apps/hub/backend` mirrors finance: `Domain`, `Data`, `Models`, `Rest`, `Migrator`, and `Tests`, in
  one solution, using the root props.
- **Domain.** User, AppGrant, Invitation, and AuditEvent, with `UserManagementService` ported from finance and
  extended for grants and the administrator flag. Finance's user management tests are ported with it.
- **Data.** A SQLite database with Entity Framework Core, holding both these tables and OpenIddict's own.
- **Apps.** The committed app list (id, name, description, icon, roles) lives in the identity service's configuration.
  Each app's URL and client secret come from environment variables. At startup the service registers or updates an
  OpenID Connect client for each app.

### 4. Sign-in and tokens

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

The endpoints in `hub.md`, accepting only launcher tokens with the administrator role, plus `GET /me` for any launcher
token.

### 6. Migrator

- Apply migrations, and create the bootstrap invitation for `BOOTSTRAP_ADMIN_EMAIL` when there is no active
  administrator.
- Import finance's users, invitations, and audit events when the hub's database is empty and a finance database
  path is given, mapping roles as `hub.md` describes.

### 7. Logging and tests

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
