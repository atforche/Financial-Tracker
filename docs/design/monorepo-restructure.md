# Monorepo restructure: plan

Status: agreed (2026-12-30), not started. This is step 1 of the plan in [app-suite.md](app-suite.md).

## Goal

Turn this repository into the `forche-apps` monorepo, with the Financial Tracker under `apps/finance` and its generic
frontend code in a shared package. Nothing changes for users: the same app is built, verified, released, deployed, and
backed up as before. Sign-in is untouched until step 3.

## Changes to app-suite.md

The inventory below led to two changes to the layout in the design notes:

- **.NET props stay at the repository root**, not in `dotnet/`. MSBuild finds `Directory.Build.props` and
  `Directory.Packages.props` by searching upward, so files at the root apply to every app with no imports. `global.json`
  is already there. `dotnet/` is only created when the first shared library (`Suite.Authentication`, step 3) exists.
- **Only cleanly generic code moves in this step.** The application shell, current-user menu, and API client depend on
  the finance API for the current user and the Google token. Step 3 replaces exactly those parts with hub tokens, so
  they move to shared packages then, once, instead of being made generic now and changed again.

## Target layout after step 1

```
apps/finance/
  backend/            unchanged inside (Backend.sln, Data, Domain, Migrator, Models, Rest, Tests)
  frontend/           the Next.js app, keeping finance-only framework code
  docs/design/        account-transactions.md, balance-adjustments.md
  compose.yaml, compose.dev.yaml
  AGENTS.md, CLAUDE.md
packages/
  ui/                 imported as @shared/ui
  eslint-config/      @forche-apps/eslint-config
  tsconfig/           @forche-apps/tsconfig
proxy/                Caddyfile
docs/design/          app-suite.md, this plan
orchestrator/  config/  scripts/  .github/  .devcontainer/  .vscode/
AGENTS.md  CLAUDE.md
Directory.Build.props  Directory.Packages.props  global.json  package.json  package-lock.json  pyproject.toml
```

Deployment files go straight to where they will stay, so they move once:

- **`Caddyfile` to `proxy/`.** The edge proxy is shared by every app. For now the finance compose project still runs
  the proxy container and mounts `proxy/Caddyfile`. Step 5 gives the proxy its own compose project there, adds a host
  per app to the Caddyfile, and removes the proxy service from the finance compose file.
- **Compose files to `apps/finance/`.** Each app keeps its own compose project, deployed and rolled back on its own.
  What every app's compose file repeats (container hardening, health checks, memory limits) is shared in step 5, as a
  common file each app's compose file `include`s or `extends`.

## Sorting `framework/`

`framework/` has 113 files, imported from 242 files in the app. Two framework files import finance modules directly
(`navigationItems.tsx`, `TrendFilterHeader.tsx`), and about 20 more depend on the generated finance API types, the
Google token, or finance-specific concepts.

**Moves to `packages/ui`:**

| Folder | Files |
| --- | --- |
| `theme/` | all |
| `alerts/` | all |
| `dialog/` | all |
| `forms/` | all except `GoalAmountOption`, `describeActionFailure`, `mapActionError`, `mapApiValidationError` |
| `view/` | all except `PeriodNavigation`, `TrendFilterHeader`, `BalanceChangeChip`, `BalancesUpdatingContext` |
| `routes/` | all except `dateRange`, `trendRange` |
| `charts/` | `ChartFrame`, `ChartTooltip`, `chartStyles`, `chartTheme`, `chartTypes`, `tooltipHelpers`, `BarMetricChart`, `barMetricHelpers` |
| `data/` | `parseEnumValue`, `enumValues`, `isEntityId`, `propertyName`, `unwrapApiResponse`, `useDebouncedRequest` |
| `navigation/` | `ColorSchemeSelector`, `NavigationLinkGroup`, `NavigationLinkItem`, `matchesPath`, `navigationLinkTypes` |
| root | `currencyHelpers`, `dateHelpers`, `nullHelpers` |

**Stays in `apps/finance/frontend`:**

- Finance concepts: `goals/`, the balance trend charts and their helpers, `chartPointHelpers`, `getTrendSnapshot`,
  `PeriodNavigation`, `TrendFilterHeader`, `BalanceChangeChip`, `BalancesUpdatingContext`, `GoalAmountOption`,
  `dateRange`, `trendRange`, `navigationItems`.
- Moves to shared packages in step 3: `auth/`, `ApplicationShell`, `Navigation`, `CurrentUserMenu`,
  `createApiClient`, `getGoogleIdToken`, and `apiError`, along with the three form helpers that use `apiError` to read
  API errors (`describeActionFailure`, `mapActionError`, `mapApiValidationError`). The generated `api.ts` stays with
  finance for good.
- `NavigationLinks` builds the menu from finance's `navigationItems`. It moves when the shell takes its menu as a prop.

The tables are a starting point. A shared file that turns out to depend on anything in the "stays" list either stays
too or has the dependency removed. The lint rule below makes that check mechanical rather than a judgement made per file.

The finance-only framework files keep their own folder in the app (`apps/finance/frontend/framework/`), so their
imports do not change.

## Frontend workspace

- **npm workspaces.** A root `package.json` lists `apps/*/frontend` and `packages/*`, with one root
  `package-lock.json`. Dependencies used by shared code (MUI, Emotion, React, dayjs, Recharts) are declared by
  `packages/ui` as peer dependencies, so every app has one copy.
- **Source packages, no build step.** `packages/ui` is TypeScript source, compiled by each app with its own code.
  Changing a shared component needs no publish or rebuild.
- **The `@shared` path alias.** Apps import shared code as `@shared/ui/<path>`, through a path alias in their
  `tsconfig.json` (`"@shared/*": ["../../../packages/*"]`), the same way `@/` reaches the app's own code. An npm package
  name would need a scope, and short ones such as `@shared` already belong to someone on the public registry. An
  alias never goes through npm, so it can be any name. The shared ESLint config marks `@shared/` imports as internal
  code. `packages/ui` keeps a `package.json` that records the libraries it needs, for its own lint and typecheck.
  Apps do not list it as a dependency.
- **Imports.** A codemod rewrites `@/framework/<moved path>` to `@shared/ui/<path>` across the app. Imports of
  finance-only framework files keep `@/framework/...`.
- **Boundaries enforced by lint.** An `import/no-restricted-paths` rule in `@forche-apps/eslint-config` stops packages
  from importing any app, and stops apps from importing each other.
- **Config packages.** The current ESLint config and `tsconfig.json` become `@forche-apps/eslint-config` and
  `@forche-apps/tsconfig`, which the app extends. Prettier settings move to the root.
- **Tooling dependencies at the root.** npm treats every workspace as part of the production tree, so a dependency
  listed by the ESLint config package would survive `npm prune --omit=dev` and reach the image. ESLint, its plugins,
  and Prettier are development dependencies of the root `package.json` instead, and the config package lists none.
- **Package checks.** The orchestrator's frontend format, lint, and typecheck commands also run on every package with
  a `tsconfig.json`. The moved code had no unit tests, so the package has no test runner yet. The first package test
  adds one. Browser tests stay with the app.
- **Linting packages.** `import/no-unused-modules` is off for packages, because their exports are used by the apps,
  which the rule cannot see from inside a package. Unused package exports are not caught for now.

## .NET

- `backend/` moves to `apps/finance/backend/` unchanged inside.
- `Directory.Build.props`, `Directory.Packages.props`, and `.editorconfig` move to the root so later apps share them.
  The backend Docker build context is `apps/finance/backend/`, which cannot see the root, so this happens in step 2,
  when both Dockerfiles change to build from the root.
- The dotnet tool manifest (`.config/dotnet-tools.json`) stays at the root.

## Tooling and CI

- **Orchestrator.** `RepoPaths` (`orchestrator/core`) is the only place paths are defined. It gains an
  `apps/finance` base, and the backend, frontend, and compose paths derive from it. Commands keep their names
  (`backend build`, `frontend test`, ...) and act on finance, the only app for now; per-app selection comes with the
  second app. Image names and cache scopes (`financial-tracker-*`) stay as they are, so releases, deploys, and
  rollbacks see no difference.
- **Dockerfiles.** Both build from the repository root, so the frontend can reach `packages/` and the root lockfile,
  and the backend the root props. Each has its own allowlist ignore file (`Dockerfile.dockerignore`) beside it. The
  frontend Dockerfile copies the manifest of every workspace, because `npm ci` needs them all, so a new app or package
  adds a line there. Next.js finds the workspace root by the lockfile, so the build stage copies it too. The runtime
  image keeps its current shape, with production `node_modules` and `.next`. Switching to Next.js standalone output
  would make it much smaller, but is a separate change.
- **Compose.** `compose.dev.yaml` build contexts change to match.
- **Verification workflow.** The path filters (`frontend/**`, `backend/**`, the api.ts trigger, Docker inputs) move to
  `apps/finance/**`, with `packages/**` and the root manifests triggering the frontend jobs. Cache dependency paths
  point at the root lockfile and props.
- **Other workflows and config.** Update `security-scan.yml`, the setup-toolchain action, `dependabot.yml` (npm at the
  root, NuGet under `apps/finance/backend`), `.gitignore`, `.trivyignore`, `.vscode/launch.json`, `.devcontainer`, and
  `pyproject.toml`'s package name.
- **Docs.** Move `account-transactions.md` and `balance-adjustments.md` to `apps/finance/docs/design/`, and update
  `README.md`.

## Agent guidance

Agent guidance files are layered, so every app follows the same standards and keeps its own rules beside its code.
Each `AGENTS.md` has a `CLAUDE.md` beside it containing only `@AGENTS.md`, so Claude Code and other agents read the
same text.

| File | Holds |
| --- | --- |
| `AGENTS.md` (root) | Suite-wide standards: the shared design language and shared-first rule, package boundaries, naming and style for TypeScript, C#, and Python, testing expectations, running everything through the orchestrator, keeping the domain out of the repository, and design document upkeep. |
| `apps/finance/AGENTS.md` | Finance domain rules and vocabulary, such as accounting periods, funds, and transaction types. |
| `apps/finance/frontend/AGENTS.md` | Today's frontend conventions, with the generic ones moved to the root or to `packages/ui`, and the Next.js block that `next dev` writes. |
| `packages/ui/AGENTS.md` | What belongs in the package, keeping components generic, and testing them. |

A rule lives in the most general file it applies to, and is not repeated lower down. A new app starts with an
`AGENTS.md` for its domain, and inherits everything else.

## Design document upkeep

Design documents are kept true, or deleted:

- **Design notes** (such as `app-suite.md`, `account-transactions.md`) record decisions and why they were made. They
  are updated in the same pull request as any change that alters a decision, and their status line says whether
  they are a draft, agreed, or implemented. A note whose decisions are fully replaced is deleted, and its successor
  says what changed.
- **Plans** (such as this file) describe work to be done. They are deleted in the pull request that completes the
  work, and the design notes they served are updated to say the step is done.
- Suite-wide documents live in `docs/design/`, and app documents in that app's `docs/design/`.

The root `AGENTS.md` states these rules, so agents follow them as part of the work instead of leaving them to be
remembered.

## Order of work

Each step leaves the full CI pipeline passing, so the branch can be reviewed in commits.

1. Move the files with `git mv` only: `backend/`, `frontend/`, the compose files, and the finance docs go to
   `apps/finance/`, and the `Caddyfile` to `proxy/`. Update `RepoPaths`, the workflows, and the editor config. The
   release workflow copies `compose.yaml` and `Caddyfile` side by side into the release, as deployment expects. CI
   should pass with no code changes.
2. Add the npm workspace and the root lockfile, the config packages, and Prettier at the root. Move the .NET props and
   `.editorconfig` to the root, and change both Dockerfiles to build from the root.
3. Create `packages/ui`, move the generic framework files, run the import codemod, and add the
   boundary lint rule.
4. Write the root, finance, and `packages/ui` `AGENTS.md` files and their `CLAUDE.md` files, sorting today's
   `frontend/AGENTS.md` between them.
5. Verify: full CI, a container build and smoke test, and `orchestrator debug` running the app locally. In the same
   pull request, delete this plan and mark step 1 done in `app-suite.md`.
6. Rename the GitHub repository to `forche-apps` after the PR merges, then update the local remote. GitHub redirects
   the old name, and nothing in the workflows refers to the repository by name.

## Risks

- **Open branches.** Every file moves, so other branches will need to be rebased with care. This should merge while
  no other work is open.
- **Image contents.** Building from the root could pull unrelated files into the image. The root `.dockerignore`
  limits the context to the manifests, `packages/`, and `apps/finance/frontend`.
- **Release and deployment.** Image names, tags, and the deploy and backup inputs are unchanged. A production deploy
  from the merged commit is the final check, along with the next nightly backup.
