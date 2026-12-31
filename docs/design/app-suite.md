# App suite: design notes

Status: agreed (2026-12-30). Steps 1 to 4 of the plan are done.

## Problem

The Financial Tracker is the only app deployed, and it owns sign-in, users, invitations, and roles. More personal apps are
planned for the same domain. Each one would otherwise repeat the Google sign-in, the token refresh, the invitation flow,
and the admin pages, and a person would sign in and be managed separately in every app. The apps should also share one
look and one tech stack without republishing shared code to many repositories.

## Goals

- One place where people sign in, and from where they move between the apps they may use.
- One place to invite people, and to decide which apps they see and what they may do in each.
- Shared UI, tooling, and deployment across every app, including the hub.
- Still invite-only, with nothing public. A public portfolio may be added later without changing the design.
- Runs on the current server: one Lightsail instance with 2 GB RAM, 2 vCPUs, and 60 GB SSD.

## Decisions

### A hub that is the suite's identity provider

A new app, the **hub**, is an OpenID Connect provider for the suite and its launcher. It is built like the Financial
Tracker:

- **Hub backend (.NET, OpenIddict).** The only part of the suite that talks to Google. It owns users, invitations, app
  grants, and the admin audit log, and it issues the tokens every app uses.
- **Hub frontend (Next.js).** The launcher and the admin pages, built on the shared UI package.

Other options were considered and rejected:

- **One Auth.js cookie shared across the domain.** Every app would need the same secret, and each would still check
  Google tokens and repeat the refresh logic.
- **A self-hosted identity server** (Keycloak, Authentik, Zitadel). It is too heavy for 2 GB, and it is a separate system
  to learn and configure outside the stack.

### Apps on subdomains

The hub's launcher is at the root domain, its identity service at `auth.<domain>`, and apps are on subdomains
(`finance.<domain>`, ...). [hub.md](../../apps/hub/docs/design/hub.md) explains the split. Each app has its own origin, so a
bug in one app cannot send requests to another with the user's cookies, and the apps' cookies cannot collide. Apps need
no Next.js `basePath`. DNS needs one wildcard record, and Caddy obtains a certificate per host. The old Financial
Tracker URL redirects to its subdomain.

### Roles per app, and apps hidden without a grant

A person can use an app only with a **grant** for it, which names their role in that app. The launcher shows only apps
the person has a grant for. The hub issues no token for an app without a grant, so a typed URL ends at the access-denied
page. Each app checks only the role in its own token.

Being a suite administrator is a flag on the user in the hub, not a role in any app. Today the Financial Tracker's
Administrator role controls only user and invitation management, so it moves entirely to the hub, and the Financial
Tracker keeps two roles: `standard` and `read-only`.

The flag is independent of grants: an administrator can be `read-only` in an app, or have no grant for it. Because an
administrator can grant themselves anything, the flag amounts to full control of the suite. Today's safety rules apply
to the flag: the last active administrator cannot lose the flag or be disabled, and when there is no active
administrator, the migrator creates an administrator invitation for `BOOTSTRAP_ADMIN_EMAIL`. Administrators of a single app are not needed now, but could be added later as a
per-app permission.

### One deployed instance

The deployed suite is one Compose project, with one Caddy, one release manifest naming every image, one deployment,
one rollback, and one backup. A Compose project per app was the first plan, but the apps cannot move separately: at the
switch-over finance depends on the hub, a rollback must take both databases back together, and the proxy in front of
them is shared anyway. Apps can move to their own projects once one needs to release on its own.

The deployment's settings name only the root domain (`PUBLIC_ORIGIN`). The hosts of the identity service (`auth.`) and
each app are derived from it. Secrets that only the suite's containers share, such as each app's client secret at the
hub, are generated once and kept in the instance's dotenv file, so they need no secret store.

### The domain stays out of the repository

The repository is public. The domain, subdomains, the hub's issuer URL, and Google redirect URIs are set at deploy time,
as `PUBLIC_HOST` and `PUBLIC_ORIGIN` are today, and never committed.

### One monorepo: `forche-apps`

This repository becomes the monorepo and is renamed `forche-apps`, so its history, CI, and orchestrator carry over.
Shared code changes in one pull request, path-filtered CI rebuilds only what changed, and each app is still built and
deployed on its own.

```
apps/
  hub/                frontend/ + backend/
  finance/            frontend/ + backend/   (the Financial Tracker)
shared/               code shared by every app; the frontend code is imported as @shared/<name>
  ui/                 MUI theme and the shared framework components
  auth-client/        Better Auth setup for signing in through the hub
  eslint-config/
  tsconfig/
  dotnet/
    Shared.Authentication/   validating hub tokens and app role policies
orchestrator/         deploys any app, and the edge proxy
config/proxy/         one Caddy for every host
```

`Directory.Build.props`, `Directory.Packages.props`, and `global.json` sit at the root, where MSBuild and the SDK find
them for every app.

Apps import shared code through an `@shared` path alias in their `tsconfig.json`, not as npm packages, so the name
needs no npm scope. The folder is named `shared/` after that alias: nothing in it is published or installed as a
package. The root `AGENTS.md` describes the package boundaries and how the workspace is built.

Every app moves to new versions of the .NET SDK, Node, and shared packages at the same time. That keeps the apps
consistent, at the cost of upgrading them together.

### One design language, and shared code by default

The suite should look and behave like one product. Someone moving from the launcher to an app, or between apps, should
find the same layout, controls, colours, wording, and feedback everywhere. That matters as much as sharing sign-in, and
it is the main reason for the monorepo.

What is shared:

- **Look and layout (`shared/ui`).** The theme, including colour schemes and the color-scheme selector, the
  application shell with its navigation and current-user menu, page layouts and surfaces, dialogs, alerts and toasts,
  form fields, tables, cards, empty states, and chart framing and styles. The current-user menu links back to the
  launcher in every app but the launcher itself.
- **Settings.** Settings that apply in every app live on the launcher's Settings page, not in each app. The colour
  scheme is the first: it is kept in one cookie (`forche-color-scheme`) set for the launcher's host, the root domain,
  so every app's subdomain receives it. Each app's server reads it, so pages draw in the chosen scheme from the start.
- **Frontend behaviour.** The typed API client and its error handling, form error mapping, page state in the URL, date
  and currency helpers, and the access-denied and session-expired pages.
- **Sign-in (`shared/auth-client`).** One Better Auth setup used by every app frontend, including the hub's.
- **Logos.** Every app has its own logo, with whatever shape suits it. Logos share the suite's blue (`#6191F1`) and a
  flat, simple style, so they sit together in the launcher and in browser tabs. A new app gets its logo as part of
  being added, as its frontend's `app/icon.svg`, which the app serves at `/icon.svg` without sign-in; the launcher shows
  it from there. An app never reuses another app's logo.
- **Backend (`shared/dotnet/`).** Hub token validation and role policies, problem-details errors, rate limiting, forwarded
  headers, Serilog logging, health checks, and the build and analyzer settings.
- **Tooling.** ESLint and TypeScript configs, Playwright configuration and helpers, Dockerfiles, compose templates, and
  the orchestrator.

Rules:

- **Shared first.** A new component or helper goes in a shared package unless only one app could ever use it.
  Something written for one app that a second app needs moves to the shared package; it is not copied.
- **Apps do not restyle shared components.** An app that needs something different changes the shared component for
  every app, or asks why it differs. No app creates its own theme or overrides the shared one.
- **App-specific code stays in the app.** Not everything in today's `framework/` is generic. Balance trend charts, goal
  history, period navigation, and balance change chips belong to finance and stay in `apps/finance`. The restructure
  sorts `framework/` into shared and finance-only code.
- **The hub is built only from shared pieces.** It has no domain of its own beyond users and apps, so anything it
  needs that the shared packages lack shows a gap to fill there.
- **Shared packages are tested once.** Their unit and browser tests live with them, not repeated in each app.

### Shared agent guidance, and design documents kept current

A root `AGENTS.md` holds the coding standards every app follows, and each app and package adds an `AGENTS.md` for its
own rules only. Design notes are updated with the changes that alter them, and plans are deleted when their work is
done. The root `AGENTS.md` states both rules.

## Hub data model

| Entity     | Fields                                                                                                                                             | Notes                                                                                            |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| User       | Id, GoogleSubject, Email, NormalizedEmail, DisplayName, IsAdministrator, Status (Active, Disabled), CreatedAt, ActivatedAt, LastLoginAt, UpdatedAt | Id is what every token's `sub` carries. GoogleSubject stays the key for the Google account.      |
| App        | Id (e.g. `finance`), DisplayName, Description, Roles                                                                                               | Defined in committed config, without URLs. The URLs come from deploy config.                     |
| AppGrant   | UserId, AppId, Role, GrantedAt, GrantedBy                                                                                                          | One per user per app. Role must be one of the app's roles.                                       |
| Invitation | Email, NormalizedEmail, IsAdministrator, Grants (AppId, Role), Status, ExpiresAt, InvitedBy, CreatedAt                                             | Accepting it creates the user and their grants.                                                  |
| AuditEvent | Actor, Action, Target, Details, At                                                                                                                 | Carries over the Financial Tracker's user administration audit events, with grant actions added. |

OpenIddict keeps its own tables for clients, authorizations, and tokens.

## Sign-in and tokens

Each app frontend, including the hub's, is an OpenID Connect client of the hub backend. It uses the authorization code
flow with PKCE and has its own client secret.

1. A person opens an app with no session. Auth.js redirects to the hub.
2. Without a hub session, the hub redirects to Google. On return, it finds the user by Google subject, or accepts a
   pending invitation for that email address. A Google account with neither gets no hub account.
3. The hub checks the user is active and has a grant for the app, then returns to the app with a code.
4. The app frontend exchanges the code for an access token and a refresh token, and keeps them in its Auth.js session
   cookie.
5. The app's server components send the access token to the app backend, which validates the signature with the hub's
   published keys, along with the issuer, the audience (the app's Id), and the expiry. It authorizes from the `role`
   claim.

Tokens:

- **Access token:** a JWT with `sub`, `aud` (one app), `role`, `name`, and `email`, valid for about 10 minutes.
- **Refresh token:** rotated each time it is used. The hub refuses it when the user is disabled or the grant is gone,
  so revoking access ends the app session within about 10 minutes.
- **Session length:** the hub keeps the current limit of 7 days from sign-in, however often tokens are refreshed.
- **Single sign-on:** the identity service's own session cookie, set for `auth.<domain>` only, lets a second app sign in without
  showing Google again.

Signing out of any app ends the hub session and revokes the user's refresh tokens, so every app's session ends within
about 10 minutes.

Inside the Docker network, app backends fetch the hub's metadata and keys from the hub's internal address, but still
require the public issuer URL in tokens.

### Local development

The development credentials provider moves to the hub, so local sign-in still offers Administrator, Standard user, and
Read-only user identities without Google, and the hub issues real tokens for them. Each app's development setup runs
against a local hub.

## Effects on the Financial Tracker

Removed:

- the Users domain, including users, invitations, and the audit log, along with their tables and endpoints
- the identity resolution endpoint
- the Google token validation
- the development and test authentication handlers, replaced by shared ones
- the user admin pages
- the Google refresh and consent code in `auth.ts`

Changed:

- The backend validates hub tokens through `Shared.Authentication`. `ActiveUser` and `WriteCapableUser` become
  role checks.
- The frontend signs in through `shared/auth-client`.
- The current-user menu gains a link back to the launcher.

The finance data never refers to a user, so the app needs no user table of its own.

## Admin pages

The admin pages are redesigned rather than ported. To start the discussion:

- A **Users** list shows each user's status and has a column per app with their role, or nothing for no access.
- From a user, an administrator can change roles, grant or remove apps, and disable or re-enable the account.
- An administrator invites someone by email, choosing their starting apps and roles.
- Pending invitations are listed beside users, and can be revoked.
- An activity view shows the audit log.

## Moving existing users

A one-time migration copies users, invitations, and audit events from the Financial Tracker database into the hub's.
Each user keeps their Google subject, so they sign in as themselves. Their Financial Tracker role becomes a `finance`
grant: Admin becomes `standard` plus the administrator flag, Standard becomes `standard`, and ReadOnly becomes
`read-only`. Pending invitations become hub invitations with a `finance` grant of the same role. Everyone signs in again
once after the switch.

## Memory budget

Measured on 2026-12-30, `free -m` on the server shows about 1,000 MB available with the Financial Tracker running, so
the current stack and the system use about 900 MB of the 2 GB. Per container, these are still estimates:

| Piece               | Estimate                                               |
| ------------------- | ------------------------------------------------------ |
| Caddy               | ~30 MB                                                 |
| Each .NET backend   | ~100-150 MB, less with workstation GC and a heap limit |
| Each Next.js server | ~150-250 MB                                            |
| System, Docker      | ~300 MB                                                |

The hub adds about 250-400 MB, leaving roughly 600-750 MB with both running. Each further app with its own backend and frontend adds
about 300-400 MB. To make room:

- Set a memory limit on every container. Done: 96 MB for Caddy, 256 MB for each backend, and 320 MB for each Next.js
  server, to be checked against `docker stats` once deployed.
- Run .NET with workstation GC. Done; .NET already limits its heap to 75% of the container's limit.
- Add a swap file.
- Build small apps as Next.js only, with no separate backend.

Moving to the 4 GB plan is the fallback, and nothing in the design depends on it.

## Plan

1. **Restructure. Done.** The Financial Tracker is under `apps/finance`, generic frontend code is in `shared/ui`, the
   lint and TypeScript configs are shared packages, and the .NET props are at the root. CI, deployment, and backups
   work as before. The repository is renamed `forche-apps` once the change merges.
2. **Hub backend. Done.** OpenIddict, Google sign-in, the data model, the admin API, development sign-in, and the
   import of finance's users, as [hub.md](../../apps/hub/docs/design/hub.md) describes.
3. **Finance on the hub.** Add `Shared.Authentication` and `shared/auth-client`, and remove the Users domain from the
   Financial Tracker. Move to `shared/ui` the framework code that step 1 left in finance because it depends on the
   finance API or the Google token: the application shell (`ApplicationShell`, `Navigation`, `CurrentUserMenu`, and
   `NavigationLinks`, which takes its menu as a prop), the API client (`createApiClient`), and the error helpers
   (`apiError`, `describeActionFailure`, `mapActionError`, `mapApiValidationError`). `shared/auth-client` is built on
   Better Auth, which finance's sign-in also moves to (see "Sign-in library" below).
   **Done** locally: finance's backend checks hub tokens, its frontend signs in through the hub, its user pages are
   gone, its local stack and smoke test run against a local hub, and the framework code is in `shared/ui`. Signing in
   again after the backend refuses a token (the callback path check and the session-expired route) went to
   `shared/auth-client` instead, since that package sets the header it reads. Finance's production settings still name
   Google until step 5, which replaces them with the hub's, and the backup restore check, which can only see that the
   restored API refuses a request without a token, reads data again once a hub is deployed to issue one.
4. **Hub frontend.** Build the launcher and the redesigned admin pages.
   **Done** locally: `apps/hub/frontend` signs in through the hub like finance, and shows each user the apps they have
   a grant for (the hub's app list now carries each app's address). Administrators also get Users (users and pending
   invitations, filtered by status and app, with inviting and revoking), a page per user (administrator flag, enabling
   and disabling, a role per app, and the last-administrator rule shown beside the controls), and Activity (the audit
   log, filtered by user, app, and change). The access-denied and error pages moved to `shared/ui`. The hub's backend
   writes an OpenAPI document as finance's does, and its frontend's types are generated from it. The launcher image is
   built, scanned, and run by the smoke test, and it is published with the others in step 5.
5. **Deployment.** Add the edge Caddy routing by host, the wildcard DNS record, the suite's Compose project, and the
   orchestrator changes, and the backup workflow for every app. Move Financial Tracker to its subdomain and redirect the
   old URL.
   **Done** in the repository, not yet deployed: the suite runs as one Compose project (`config/compose.yaml`, see
   "One deployed instance" below), and Caddy routes the root domain to the launcher, `auth.` to the identity service,
   and `finance.` to the Financial Tracker, redirecting finance's old links at the root. The release publishes all six
   images in one manifest. A deployment migrates finance's database and then the hub's, whose migrator imports
   finance's users, and replaces neither until both succeed. Backups hold both databases, but not the hub's signing keys, which only its container user can read; deploys and rollbacks leave the keys in place. Left for
   the switch-over: the DNS record, the hub's redirect URI in Google's OAuth client, and the first deployment. The
   backup restore check still only sees that the restored API refuses a request without a token; reading data needs a
   token, and so a user's sign-in.

Steps 2 to 5 go live together, because the Financial Tracker can't switch to the hub until the hub can be deployed.
They can be built and tested locally in that order.

## Sign-in library

Every app frontend signs in through the hub with Better Auth (decided 2026-12-31), not Auth.js.

- Auth.js became part of Better Auth in September 2025 and now gets only security and urgent fixes. Its README
  recommends Better Auth for new projects.
- Better Auth's Generic OAuth plugin is an OpenID Connect client: it reads the hub's discovery document, uses PKCE, and
  checks the issuer and ID token. Its callback path is configurable, so it keeps the hub's registered
  `api/auth/callback/hub`.
- Sessions are stateless, with no database in the frontend: the session and the hub's tokens are in encrypted
  cookies. A spike against the local hub on Next.js 16's App Router signed in and read a hub access token (about 1 KB)
  on a server-rendered page. The token cookie is about 6.6 KB, which Better Auth splits into two cookies under the
  browser's per-cookie limit.
- A stateless session can't be revoked on its own. That costs little here: the app refreshes through the hub every 10
  minutes, and the hub refuses disabled and removed users.

## Follow-ups from the restructure

- Measure memory per container on the server with `sudo docker stats --no-stream`, to replace the per-container estimates.
- Check that Dependabot's NuGet job finds `Directory.Packages.props` at the root.
- Add a unit test runner to `shared/ui` with its first test.
- Find a way to check for unused exports in packages. `import/no-unused-modules` is off there, because a package's
  exports are used by the apps.

## Other decisions

- **Name.** The suite is called **Forche Apps** in the launcher and page titles. "Hub", "launcher", and "identity
  service" are names for the code only: nothing a user sees says them. Users see Forche Apps, its apps page, and the
  apps themselves.
- **Backups.** The current workflow runs a restic backup of one instance nightly and verifies it weekly. It becomes one
  nightly workflow that backs up every app's data, hub included, by looping over the deployed apps in one run, and
  the weekly check verifies each of them. One app's failure does not skip the others, but fails the run. Adding an app
  needs no workflow change, only its entry in the deploy config.
- **No invitation emails.** The people using the suite are immediate family, so the administrator tells them, as today.
  The hub needs no email provider.
- **The launcher is always shown.** Someone with a grant for only one app still lands on the launcher after signing in,
  so it works the same for everyone.
