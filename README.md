# Financial Tracker

[![Release](https://github.com/atforche/Financial-Tracker/actions/workflows/release.yml/badge.svg?branch=main)](https://github.com/atforche/Financial-Tracker/actions/workflows/release.yml)
[![Production backup](https://github.com/atforche/Financial-Tracker/actions/workflows/backup-production.yml/badge.svg)](https://github.com/atforche/Financial-Tracker/actions/workflows/backup-production.yml)

A self-hosted financial planning and tracking application for managing accounts,
transactions, funds, fund goals, and accounting periods.

Financial Tracker helps organize financial activity into a coherent history of
balances and transactions, then provides summaries and trends for reviewing
progress over time.

> Project status: in development.

## Features

- Track accounts, financial institutions, account types, and balance history.
- Record income, spending, account, and fund transactions.
- Organize money into funds and fund goals.
- Set up recurring charges, see which ones are due but not entered yet, and compare them with fund goals.
- Review balances, progress, assignments, and trends by accounting period.
- Sign in through the suite's hub, which manages users, invitations, and each user's role in each app.
- Use deterministic local identities during development.

## Architecture

```mermaid
flowchart LR
    browser[Browser] --> proxy[Caddy reverse proxy]
    proxy --> frontend[Next.js frontend]
    frontend --> backend[ASP.NET Core REST API]
    backend --> database[(SQLite database)]
    google[Google identity provider] --> frontend
```

The application is composed of:

- **Frontend:** Next.js, React, TypeScript, MUI, and Recharts.
- **Backend:** ASP.NET Core REST API, domain services, Entity Framework Core,
  and SQLite.
- **Repository tooling:** A Python 3.14 command-line orchestrator exposed as
  `forche`.
- **Deployment:** Docker images behind Caddy, with GitHub Actions handling
  verification, release, deployment, and backup workflows.

## Quick start

### Prerequisites

The versions used by local development and CI are defined in
[`config/toolchain.toml`](config/toolchain.toml).

- Python 3.14
- Node.js 24.24.0 and npm
- .NET SDK 10
- Docker with the Compose plugin, when using the container stack
- Trivy 0.74.0, when running security or container verification commands. The
  dependency installer downloads it to the ignored `.tools/` directory when it
  is not already available on `PATH`.

From the repository root, install the repository tooling and its dependencies.
Use `python` instead of `python3.14` if it already refers to Python 3.14.

```sh
python3.14 -m orchestrator deps install
source .venv/bin/activate
forche deps check
```

### Run the local container stack

The container stack is the quickest way to run the complete application locally:

```sh
forche finance debug stack-up
```

The command creates the ignored `debug/.env` file, generates a local
authentication secret, builds the images, including the hub's identity service
and the apps page, applies database migrations, and waits for the services to
become healthy.

Open the application at [http://localhost:3001](http://localhost:3001). The API
and its development Swagger UI are available at
[http://localhost:8081/swagger](http://localhost:8081/swagger), and the apps
page, with user administration and settings, at
[http://localhost:3002](http://localhost:3002).

The Financial Tracker signs users in through the hub, at
[http://localhost:8082](http://localhost:8082), whose development sign-in page
offers three identities in place of Google:

- Administrator, with the `standard` role in finance
- Standard user
- Read-only user

Stop the services while retaining local database volumes:

```sh
forche finance debug stack-down
```

Stop the services and remove their Compose volumes:

```sh
forche finance debug stack-destroy
```

`stack-destroy` removes the local container database and logs. Run it only when
you are ready to recreate the local data.

## Running the hub locally

The hub's identity service runs natively beside the Financial Tracker, on port
8082, with the development sign-in page instead of Google. The native debug
frontend signs in through it, so start it before the frontend. Create its
database once; when finance's native debug database exists, its users are
imported:

```sh
forche hub debug create
forche hub debug backend
forche hub debug frontend
```

The last runs the launcher and its admin pages on port 3002, signing in through
the local identity service.

`forche hub debug destroy` removes `debug/hub`, leaving finance's data alone.

## Native VS Code debugging

Use the native workflow when you need to debug the frontend or API process
directly. Create the local configuration, SQLite database, and schema once:

```sh
forche finance debug create
```

To populate native debugging with a downloaded production backup, first stop any
native debug backend, then use either a local Restic repository:

```sh
forche finance debug restore --repository /path/to/restic-repository
```

Or download the repository directly from S3 using an AWS CLI profile:

```sh
forche finance debug restore \
  --s3-uri s3://bucket/restic-prefix \
  --aws-profile production-backups
```

The command verifies the repository, lets you select a `financial-tracker`
snapshot from a newest-first list, validates and migrates the database using
development authentication,
and atomically replaces `debug/finance/data/database.db`. The Restic password is
prompted for unless `RESTIC_PASSWORD` is already set. The previous database is
retained beside it as a rollback copy. AWS credentials are not passed into the
Restic container. This command only changes native `debug/finance/data`, not the named
data volume used by the optional Compose stack.

For S3 profile setup, see the [AWS CLI sign-in documentation](https://docs.aws.amazon.com/cli/latest/userguide/cli-configure-sign-in.html)
and [S3 sync documentation](https://docs.aws.amazon.com/cli/latest/userguide/cli-services-s3-commands.html).
Because the restored database contains production financial data, keep the debug
area local and do not expose it through a public or production-authenticated
endpoint.

For non-interactive use, select a snapshot directly with `--snapshot <id>`.

Then select a launch configuration from
[`.vscode/launch.json`](.vscode/launch.json):

- `UI (server-side)`
- `UI (client-side)`
- `REST API (swagger)`
- `REST API (UI)`

All native debug processes load their environment from the generated
`debug/.env` file. The launch profiles do not define environment-variable
overrides; update the debug template and regenerate the ignored file when the
local environment contract changes.

After adding a backend migration, update the existing native database with:

```sh
forche finance debug upgrade
```

Remove the native debug configuration, database, and logs with:

```sh
forche finance debug destroy
```

The native frontend and API use the same local ports as the container stack:
`3001` for the frontend and `8081` for the API.

## Common commands

All repository operations are available through the `forche` command. Run
`forche --help` or a command-specific `--help` for the complete interface.

| Command                                                 | Purpose                                                              |
| ------------------------------------------------------- | -------------------------------------------------------------------- |
| `forche deps install`                                   | Install Python, frontend, backend, .NET tool, and Trivy dependencies |
| `forche deps check`                                     | Verify the configured toolchain versions                             |
| `forche finance backend build`                          | Build the .NET solution                                              |
| `forche finance backend test`                           | Run backend tests                                                    |
| `forche finance backend create-migration <name>`        | Create a database migration                                          |
| `forche finance frontend build`                         | Build the Next.js application                                        |
| `forche finance frontend test`                          | Run frontend logic tests, which need no browser                      |
| `forche finance frontend install-browser`               | Install Chromium for frontend end-to-end tests                       |
| `forche ci run`                                         | Run the complete repository verification pipeline                    |
| `forche security scan-dependencies`                     | Scan application dependencies                                        |
| `forche security scan-images`                           | Scan deployable container images                                     |
| `forche env validate --profile debug --file debug/.env` | Validate local configuration                                         |

When an API contract changes, the backend-generated OpenAPI document and the
frontend models are checked together by the backend verification job.

## Configuration and authentication

The environment contract is in two parts. Settings for CI, releases,
deployment, and backups, and the deployed suite's production profile, are in
[`config/environment.toml`](config/environment.toml), and the Financial
Tracker's own settings, with its local profile, are in
[`apps/finance/config/environment.toml`](apps/finance/config/environment.toml).
The checked-in examples are generated from them:

- [`apps/finance/config/profiles/debug.env.example`](apps/finance/config/profiles/debug.env.example)
  for local development.
- [`config/profiles/production.env.example`](config/profiles/production.env.example)
  for a deployed instance's values.

The Financial Tracker signs users in through the hub. Its frontend needs
`HUB_ISSUER`, `HUB_CLIENT_SECRET`, and `AUTH_SECRET`, which encrypts its session
cookies; its backend checks the hub's access tokens against `HUB_ISSUER`. The
debug environment has local values for all of them, and generates its own
`AUTH_SECRET`.

Never commit OAuth credentials, authentication secrets, backup credentials, or
real financial data. Use ignored local environment files or an approved secret
store.

## Testing and CI

The repository uses separate workflows for verification, security scanning,
release, deployment, and backups:

- [`Verification`](.github/workflows/verification.yml) runs on pull requests.
  Each job runs only when the paths it covers change: Python checks, backend
  formatting, build, tests, and API contract, frontend formatting, linting,
  types, and tests, dependency scanning, and container smoke tests. Images are
  scanned only when their Dockerfiles or dependencies change. Branch protection
  should require the `Verification Passed` check, which also passes when jobs
  are skipped.
- [`Security Scan`](.github/workflows/security-scan.yml) scans dependencies and
  container images nightly, so newly published vulnerabilities surface without
  blocking unrelated pull requests.
- [`Release`](.github/workflows/release.yml) builds and publishes immutable
  container images when `main` changes. Its image scan is report-only: findings
  appear in the job summary without blocking the release.
- [`Backup Production`](.github/workflows/backup-production.yml) creates and
  verifies scheduled encrypted backups.

Before opening a pull request, run:

```sh
forche ci run
```

The most useful targeted checks are:

```sh
forche ci python
forche ci backend
forche ci frontend
# Run after forche ci backend when validating the generated API contract.
forche ci api-contract
forche ci container-images
# Run after forche ci container-images to scan the built images.
forche ci container-scan
```

## Production deployment

Production runs the whole suite as one Compose project,
[`config/compose.yaml`](config/compose.yaml), from immutable container images on
a self-hosted Linux GitHub Actions runner with the `production` label. The
target host must have Docker installed.

`PUBLIC_ORIGIN` is the suite's root domain, where the apps page is. The hub's
sign-in service is at `auth.` and the Financial Tracker at `finance.` on that
domain, and links to the Financial Tracker's pages at the root redirect there.
DNS needs a record for each host, or one wildcard record, pointing at the
server, and Caddy obtains a certificate for each. Google's OAuth client must
list `https://auth.<domain>/signin-google` as a redirect URI, since the hub is
now the only part of the suite that signs in with Google.

Configure the GitHub `production` environment with:

- **Variables:** `INSTANCE_PATH`, `INSTANCE_NAME`, `ENVIRONMENT` (normally
  `Production`), `PUBLIC_ORIGIN`, `GOOGLE_CLIENT_ID`, and `INITIAL_ADMIN_EMAIL`.
- **Secrets:** `GOOGLE_CLIENT_SECRET` and `AUTH_SECRET` (the Financial
  Tracker's session secret).

The deployment generates the secrets the suite's own containers share (the
apps page's session secret and each app's client secret at the hub) once, and
keeps them in the instance's `.env` file.

The release workflow publishes images and a release manifest when `main` changes.
To deploy, dispatch **Deploy Production** from `main` with the full commit SHA and
the ID of a successful release workflow run. A new instance is created when
`INSTANCE_PATH` does not exist; an existing valid instance is updated
transactionally and retains its previous release.

Each deployment migrates finance's database and then the hub's. While the hub
has no users, its migrator imports the Financial Tracker's users, invitations,
and audit events, read-only, so everyone keeps their access and signs in once
more. When there is no active administrator, `INITIAL_ADMIN_EMAIL` receives the
bootstrap administrator invitation. Further users are invited by an
administrator from the apps page.

The deployment workflow is defined in
[`deploy-production.yml`](.github/workflows/deploy-production.yml).

To roll back an instance to its previous healthy release:

```sh
forche deploy rollback --path /srv/financial-tracker
```

Rollback restores the previous release together with every database as it was
just before the latest deployment, which also undoes that deployment's migrations.
**Anything entered since that deployment is removed from the application.** The
replaced release and database are kept as the new recovery point, so running
rollback again returns to them until the next deployment replaces that recovery
point.

Only one recovery point is kept, on the application host, so still take and
verify a backup before deployments that change the database schema.

## Backups

Backups use Restic and require `RESTIC_REPOSITORY` and `RESTIC_PASSWORD`. The
production backup workflow also supports object-storage credentials through the
variables documented in [`config/environment.toml`](config/environment.toml).

For a deployed instance, the operations are:

```sh
forche backup initialize --path /srv/financial-tracker
forche backup backup --path /srv/financial-tracker
forche backup verify --path /srv/financial-tracker
```

Each backup holds finance's database and the hub's database. The hub's signing
keys stay out: restoring onto a new server makes new keys, so everyone signs in
once more.
Verification restores the latest backup, checks both databases, and upgrades
each with its release's migrator. The scheduled GitHub Actions workflow runs
regular backups and restore verification. Keep the backup repository off the
application host.

## Repository layout

```text
apps/finance/    The Financial Tracker
  backend/       ASP.NET Core API, domain, data, and tests
  frontend/      Next.js application and Playwright tests
  docs/design/   Design notes for the Financial Tracker
  compose*.yaml  Local and production container definitions
shared/          Code and configuration shared by every app
  dotnet/        .NET libraries shared by every app backend
docs/design/     Design notes for the app suite
orchestrator/    Repository management CLI
config/          Toolchain, environment contracts, and the proxy's Caddyfile
.github/         CI, release, deployment, and backup workflows
```

## Contributing

Keep changes focused and run the relevant `forche` checks before submitting a pull
request. Backend schema changes should include a migration and verification of
the generated API contract when applicable.

The coding standards for every app and package are in [AGENTS.md](AGENTS.md),
with rules for each app and package in its own `AGENTS.md`.

## License

No license file is currently included in this repository.
