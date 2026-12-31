# Hub: design notes

Status: agreed (2026-12-30). The identity service, step 2 of the plan in
[app-suite.md](../../../../docs/design/app-suite.md), is implemented. Finance signs in through the hub locally, step 3; the hub frontend, step 4,
is not built yet.

## What the hub is

The hub is two pieces, built like the Financial Tracker:

- **Identity service (`apps/hub/backend`).** ASP.NET Core with OpenIddict. It is the suite's OpenID Connect provider,
  and the only part of the suite that talks to Google. It owns users, invitations, app grants, and the audit log, and
  serves the admin API.
- **Launcher (`apps/hub/frontend`).** Next.js on the shared UI. It shows each user the apps they may use, and gives
  administrators the users and activity pages. It signs in through the identity service like any other app.

## Hosts

| Host                    | Serves                                                                                 |
| ----------------------- | -------------------------------------------------------------------------------------- |
| `auth.<domain>`         | The identity service: OpenID Connect endpoints, the Google callback, and the admin API |
| `<domain>`              | The launcher                                                                           |
| `finance.<domain>`, ... | The apps                                                                               |

This puts the identity service on its own subdomain rather than at the root, which changes `app-suite.md` slightly:

- **Its session cookie is isolated.** The cookie that keeps a user signed in to the suite belongs to `auth.<domain>`
  only, so no app or the launcher ever receives it.
- **The launcher is an ordinary client.** It signs in, refreshes tokens, and calls an API exactly as finance does, so
  it uses the same shared sign-in package and needs no special case.
- **Routing stays by host.** Caddy sends each host to one service, with no path rules.

## Data model

| Entity     | Fields                                                                                                                                                         | Rules                                                                                                  |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| User       | Id, GoogleSubject, Email, NormalizedEmail, DisplayName, IsAdministrator, Status (Active, Disabled), CreatedAt, ActivatedAt, LastSignInAt, UpdatedAt            | GoogleSubject and NormalizedEmail are unique. Id is the `sub` in every token.                          |
| AppGrant   | UserId, AppId, Role, GrantedAt, GrantedBy                                                                                                                      | One per user per app. Role is one of the app's roles. No grant means no access, and the app is hidden. |
| Invitation | Email, NormalizedEmail, IsAdministrator, Grants (AppId, Role), Status (Pending, Accepted, Revoked), ExpiresAt (optional), InvitedBy, AcceptedUserId, CreatedAt | At most one pending invitation per email address.                                                      |
| AuditEvent | At, Actor, Action, TargetUser or TargetInvitation, AppId, PreviousValue, NewValue                                                                              | Written for every admin change and every first sign-in.                                                |

**Apps are defined in committed configuration**, not in the database, because they change only with a deployment:

```
apps:
  finance:
    name: Financial Tracker
    description: Budgets, accounts, funds, and transactions
    roles: [standard, read-only]
```

Each app's URL and client secret come from deploy-time configuration, keyed by the same id, because the domain never
appears in the repository. At startup the identity service registers each app as an OpenID Connect client from both.

**Audit actions:** InvitationCreated, InvitationRevoked, InvitationAccepted, GrantAdded, GrantRoleChanged,
GrantRemoved, AdministratorAdded, AdministratorRemoved, UserDisabled, UserEnabled, and
DevelopmentUserBootstrapped.

## Rules carried over from the Financial Tracker

The finance user management rules move to the hub unchanged:

- Sign-in requires a verified email address from Google.
- A returning user is found by Google subject. Their email and display name refresh from Google at each sign-in,
  unless the new email belongs to someone else, in which case sign-in is refused.
- A new Google account signs in only with a pending, unexpired invitation for its email address. Accepting the
  invitation creates the user, their grants, and their administrator flag in one transaction.
- Disabled users cannot sign in.
- The last active administrator cannot lose the flag or be disabled.
- When there is no active administrator, the hub's migrator creates an administrator invitation for
  `BOOTSTRAP_ADMIN_EMAIL`, as finance's migrator does now.

Every refusal shows the same message, so it reveals nothing about which check failed.

## Sign-in

Every client, including the launcher, uses the authorization code flow with PKCE and a client secret.

1. Someone opens an app without a session. Better Auth redirects to `auth.<domain>/connect/authorize`, asking for
   `openid profile email offline_access` and the app's own scope (for example `finance`).
2. Without a hub session, the identity service sends them to Google, through ASP.NET Core's OpenID Connect handler,
   which reads Google's identity token, including `email_verified`. On return it applies the rules above. If they
   pass, it sets its own session cookie, so later sign-ins to other apps skip Google. If not, it shows its own
   refused page.
3. The identity service checks that the user is active and holds a grant for the app the client belongs to. If
   not, it returns an `access_denied` error and the app shows its access-denied page. It asks for no consent, because
   every client is part of the suite.
4. The app exchanges the code for tokens and keeps them in its Better Auth session cookies.

**Tokens:**

| Token          | Lifetime                                                                        | Contents                                                                      |
| -------------- | ------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| Access token   | 10 minutes                                                                      | `sub`, `aud` (the app's id), `role` (their role in that app), `name`, `email` |
| Refresh token  | Rotated at each use, and revoked with its whole sign-in if an old one is reused |                                                                               |
| Identity token | Short                                                                           | `sub`, `name`, `email`                                                        |

- **Refreshing re-checks access.** When an app refreshes, the identity service checks again that the user is
  active and still holds the grant, and refuses the refresh otherwise. Removing access or disabling someone therefore
  ends their app sessions within 10 minutes.
- **Sessions end 7 days after sign-in,** as today, however often they refresh. The identity service records when the
  user signed in, and refuses refreshes after 7 days.
- **Signing out** of any app ends the hub session through the end-session endpoint, and revokes the user's
  refresh tokens for every app. Other apps' sessions end within 10 minutes.
- **Administrator rights** go only into tokens for the launcher (`aud` hub, `role` administrator or member), because
  the admin API is the only thing that uses them.

**Signing keys** for tokens are kept in the identity service's data volume, created on first start, and readable only
by its container user. Deploys and rollbacks leave them in place, and backups leave them out, since losing them only
signs everyone out.

### Validating tokens in the apps

Access tokens are **signed, not encrypted**, and each app backend checks the signature itself.

- **How apps check tokens.** `Shared.Authentication` (`shared/dotnet/`) configures the standard ASP.NET Core JWT bearer
  handler for the hub's issuer and the app's audience, using the hub's published public keys, and adds the role
  policies. Checking needs no call to the hub, so apps keep working for signed-in users while the hub restarts.
  It accepts only tokens of type `at+jwt`, so an identity token can't stand in for an access token. An app gives its
  id, and sets `HUB_ISSUER`, plus `HUB_METADATA_ADDRESS` for the hub's internal address in the Docker network. It
  builds its policies from roles (`HubAuthorizationPolicies.AddRolePolicy`), and reads the user with
  `ICurrentHubUserAccessor`.
- **Why not encrypted.** OpenIddict encrypts access tokens by default, so the identity service turns that off.
  Encryption would hide a token's contents from whoever holds one. Here that is only the app servers, which are meant
  to read them, and the contents (user id, app, role, name, email) are not secret from them. Encryption would not stop
  a stolen token from being used. Apps would also need either a decryption key shared by every app, or a call to the
  hub on every request (introspection), which makes every app depend on the hub being up.
- **Revocation takes up to 10 minutes**, the access token's lifetime. Checking each token with the hub would make it
  immediate, at the cost above. Shortening the lifetime is the way to narrow the window if that is ever needed.

Inside the Docker network, the identity service's public host is an alias of the proxy, so apps fetch its metadata and
keys, and exchange codes for tokens, at the issuer's own HTTPS address without leaving the host. The identity service
requires HTTPS outside development, and its own address inside the network has none.

### Protecting tokens

A stolen token can be used until it expires, whether or not it is encrypted, so the design keeps tokens from being
taken, and limits what a stolen one is worth:

- **Browsers never hold tokens.** They stay inside each app's Better Auth session cookies, which Better Auth encrypts with
  the app's own secret, and which is `HttpOnly`, `Secure`, and `SameSite`.
- **Tokens are never logged.** No service writes the `Authorization` header, a token, or the session cookie to its
  logs. A test in each backend sends authenticated requests with every log level captured, and checks that no secret
  appears in the output. In the identity service that covers codes, PKCE verifiers, refresh and ID tokens, the session
  cookie, and client secrets too. OpenIddict redacts most of these in its request logs but not the PKCE verifier, so
  its dispatcher logs only warnings. Finance gains its test when it moves onto hub tokens.
- **Refresh tokens rotate, and reuse is caught.** Each refresh issues a new refresh token. If an old one is used
  again, which means a copy exists, the identity service revokes every token from that sign-in, signing the user out
  of that session. OpenIddict does this itself, revoking the authorization that a replayed token belongs to. It allows reuse
  within a short leeway by default, so that two requests refreshing at the same moment do not sign the user out. The
  leeway is kept, set to a few seconds.
- **Sessions end 7 days after sign-in**, and signing out revokes the refresh tokens, so a copied session cookie stops
  working within 10 minutes.
- **Tokens bound to their holder** (DPoP) would make a stolen token useless on its own. Every holder here is one of
  the suite's own servers, on the machine whose APIs it calls, so this is not planned.

### The shared sign-in package

`shared/auth-client` holds the Better Auth setup that every frontend uses (the choice is in the suite note's "Sign-in library"):

- the hub as a generic OpenID Connect provider, through Better Auth's Generic OAuth plugin
- a proxy that sends a request without a session to the hub, and returns to the requested page after sign-in
- refreshing the access token in that proxy, two minutes before it expires. Pages and server components can't set
  cookies, so a refresh there would lose the rotated refresh token, and the hub would take the old one's reuse as
  theft. Better Auth refreshes only within five seconds of expiry, which is why the proxy refreshes first. A refused
  refresh clears the session and starts sign-in again.
- signing out of the app and then of the hub, built from the identity token in the session cookie. Better Auth's own
  provider sign-out needs a session database.
- the access-denied handling: a refused sign-in returns to the app's access-denied page with the hub's error code
- signing in again when the backend refuses a token: pages redirect to the app's session-expired route, which clears
  the app's session and returns to the page, and the hub signs the user in again without asking while its own session
  lasts. The return path is checked to stay on the app.

An app supplies its id, which is also its scope, its URLs, and its secrets. Finance's `auth.ts` keeps nothing of its Google-specific
refresh and consent code.

### Local development

- The identity service has a development mode in which the sign-in page offers the development identities instead
  of Google: Administrator, Standard user, and Read-only user. It still issues real tokens for them, so apps run the
  same code as in production.
- The development identities are fixed (`local-developer`, `local-standard`, `local-read-only`, the subjects finance
  used) and created on start, along with any grant one of them lacks for an app added since. The administrator and standard user get each app's first role, and the
  read-only user gets `read-only` where an app has it, and no grant where it does not.
- `forche hub debug create` and `forche hub debug backend` run the identity service natively on port 8082, beside
  finance's local stack. Its database is under `debug/hub`, and it imports finance's native debug users the first
  time. Finance's local container stack runs the identity service too, from its own image. Finance's containers share
  the hub container's network, so `localhost:8082` is the same issuer to the browser, the frontend, and the backend,
  and the stack publishes every port on the hub container. The container smoke test runs the same way.
- Browser tests sign in through the development page, so they cover the real sign-in flow.

## Admin API

The identity service serves the admin API, which accepts only launcher tokens with the administrator role:

| Endpoint                                                            | Purpose                                                 |
| ------------------------------------------------------------------- | ------------------------------------------------------- |
| `GET /users`                                                        | Users with their status, administrator flag, and grants |
| `GET /users/{id}`                                                   | One user, with their recent activity                    |
| `PUT /users/{id}/grants/{appId}`                                    | Grant an app or change the role                         |
| `DELETE /users/{id}/grants/{appId}`                                 | Remove an app                                           |
| `PUT /users/{id}/administrator`                                     | Add or remove the administrator flag                    |
| `PUT /users/{id}/status`                                            | Disable or enable                                       |
| `GET /invitations`, `POST /invitations`, `DELETE /invitations/{id}` | List, create, and revoke invitations                    |
| `GET /activity`                                                     | The audit log, filtered by user, app, or action         |
| `GET /apps`                                                         | The configured apps and their roles                     |

`GET /users/me` returns the current user's own apps and roles, and any signed-in launcher token may call it. The
launcher uses it for the home page.

- **Launcher tokens.** The launcher's client identifier, audience, and scope are all `hub`. Every active user may sign
  in to it, as `administrator` or `member`. The identity service validates these tokens itself, with OpenIddict's
  validation library reading its own keys, so app tokens are refused here by their audience.
- **Two checks for administrators.** The token's role admits a request, and an authorization handler checks the
  database again, so someone who loses the flag is refused at once, not when their token expires.
- **Changes are serialized.** Each change runs in a serializable transaction, so rules such as keeping one active
  administrator hold when two changes race.
- **Errors** are problem responses: 403 when the caller may not, 422 with errors by field for invalid input, 404 for
  an unknown user or invitation, and 409 for a change that conflicts with the current state. Enums are sent as names, and lists come as
  `{ items, totalCount }`, as in the Financial Tracker.

## Launcher and admin pages

All of these are built from `shared/ui`, and any piece they lack goes there.

- **Home.** A card for each app the user may use, with its name, description, and logo, which the launcher loads from the app's own address (`/icon.svg`). Administrators also get
  a card for Users. Someone with no apps sees a short explanation, without a list of what exists.
- **Users** (administrators). One table of users and pending invitations together. A column per app shows each
  user's role there, or nothing. Status shows Active, Disabled, or Invited. Filters cover status and app.
- **User** (a page, not a dialog, so it has room for activity):
  - their administrator flag, and Disable or Enable
  - a role picker per app, where "No access" removes the grant
  - their recent activity
  - the last-administrator rule shown inline, rather than as an error after saving
- **Invite.** A dialog with an email address, the administrator flag, a role picker per app, and an optional expiry.
  The hub sends no email, so the administrator tells the user to sign in.
- **Activity.** The audit log, filterable by user, app, and action, newest first.

Every app's current-user menu gains a link back to the launcher, and **Sign out** signs out of the whole suite.

## Moving finance onto the hub

**Data.** On its first start, the hub's migrator imports finance's users, invitations, and audit events from the
database at `FINANCE_DATABASE_PATH`, read-only, when the hub has no users yet. It reads finance's tables with SQL, since
apps never reference each other, and keeps every identifier, so audit events still point at what they describe:

| Finance                 | Hub                                                                                                                  |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------- |
| User with role Admin    | User with the administrator flag and a `finance` grant as `standard`                                                 |
| User with role Standard | User with a `finance` grant as `standard`                                                                            |
| User with role ReadOnly | User with a `finance` grant as `read-only`                                                                           |
| Invitation              | Invitation with the same email, status, expiry, and a matching `finance` grant, and the administrator flag for Admin |
| Audit event             | Audit event with the same actor, target, and time                                                                    |
| Role change             | An administrator flag change, a `finance` grant role change, or both                                                 |

Google subjects carry over, so everyone signs in as themselves.

**Code.** Finance drops its user, invitation, and identity endpoints and its user pages. Its backend validates hub
tokens through `Shared.Authentication`, and its frontend signs in through `shared/auth-client`. The framework code
that step 1 left in finance moves to `shared/ui`, as `app-suite.md` lists.

**Keeping a way back.** Finance's user tables stay in its database, unused, for one release after the switch. If the
hub has to be rolled back, the previous finance release still works with them. A later release removes them with a
migration.

**Cutover.** The hub and the new finance release deploy together. Everyone signs in once again, through Google, on the
hub. The old finance URL redirects to `finance.<domain>`.

## Testing

- **Identity service tests** cover the carried-over rules, and token issuance: which grants produce which tokens, and
  refused refreshes after a grant is removed, after disabling, after 7 days, and after a reused refresh token.
- **Log tests** in every backend check that no token reaches the logs.
- **Admin API tests** cover each endpoint and the last-administrator rule.
- **Migration tests** import a finance database holding each role, a pending invitation, and audit events.
- **Finance tests** swap their test authentication for tokens shaped like the hub's.
- **The container smoke test** brings up the hub and finance together and signs in through the development page as
  each identity, checking what each one may reach.

## Memory

On the server, `free -m` shows about 1,000 MB available with finance running. The identity service and launcher are
expected to need about 250 to 400 MB together, which leaves roughly 600 to 750 MB. Both get container memory limits,
and the .NET service runs with workstation garbage collection and a heap limit.

## Open questions

- Whether a user's own recent activity is shown to them, or only to administrators.
- The access-denied page's wording, and whether it names the administrator to ask.
