# Forche Apps

A monorepo of personal apps that share one sign-in, one design language, and one toolchain. The suite design is in
[docs/design/app-suite.md](docs/design/app-suite.md). This file holds the standards every app and package follows.
Each app and package has its own `AGENTS.md` for rules that apply only there. A rule lives in the most general file it
applies to, and is not repeated lower down.

## Layout

- `apps/<app>/`: one app, with its `frontend/`, `backend/`, `docs/design/`, compose files, and `config/`: its part of
  the environment contract and the example profiles generated from it.
- `shared/`: code and configuration shared by every app. For the frontends, `ui` holds the theme, layout, and
  generic components, `auth-client` signs every app in through the hub, and `eslint-config` and `tsconfig` hold the
  shared lint and compiler settings.
- `shared/dotnet/`: .NET libraries shared by every app backend. `Shared.Authentication` checks the hub's access tokens. Each
  app that uses one adds it and its tests to the app's solution, so the app's build, tests, and coverage include it.
- `orchestrator/`: the repository CLI, used for every build, check, and deployment task.
- `config/`: the toolchain, the suite-wide part of the environment contract, the image scan's accepted findings
  (`trivyignore`), and the public proxy's Caddy configuration (`proxy/`).
- `docs/design/`: suite-wide design notes. App design notes live in that app's `docs/design/`.
- `Directory.Build.props`, `Directory.Packages.props`, `global.json`, `.editorconfig`: .NET settings for every app.
- Only files a tool looks for at the root stay there. Tool caches go in the ignored `.cache/`, and
  `.vscode/settings.json` hides generated folders and tool-only files from the explorer.

## One design language, shared code by default

The suite should look and behave like one product: the same layout, controls, colours, wording, and feedback in every
app.

- New components and helpers go in `shared/ui` unless only one app could ever use them. Code written for one app
  that a second app needs moves to the shared package; it is not copied.
- Build pages from the shared components wherever one fits: cards, page headers, action buttons, search, tables, and
  dialogs. Reach for Material UI directly only for something no shared component covers, and before writing a page,
  look at how an existing app's page of the same kind is put together.
- Apps do not restyle or override shared components, and no app creates its own theme. An app that needs something
  different changes the shared component for every app.
- Code about one app's domain stays in that app, even when it is a component.
- View state that should survive navigation lives in the URL when it is worth sharing or reloading (filters, tabs,
  date ranges), and in `usePageState` (`shared/ui/routes/usePageState.ts`) otherwise. Expandable or collapsible UI,
  show-all toggles, and in-page search boxes use `usePageState` instead of `useState`, so returning to a page by a
  back link, Cancel, or a redirect after saving restores it as the user left it. Give each value a key that is unique
  within its page. Dialogs, menus, and form fields keep plain `useState`.

## Package boundaries

- Apps import shared code as `@shared/ui/<path>`, through the `@shared` path alias in their `tsconfig.json`. Never
  `npm install` a package under `@shared`. The name belongs to someone else on the public registry, and the alias
  never goes through npm.
- Code in `shared/` never imports app code, and apps never import each other. ESLint enforces both
  (`import/no-restricted-paths`).
- Inside a package, files import each other by relative path.
- Lint toolchain dependencies (ESLint, its plugins, Prettier) are development dependencies of the root `package.json`.
  A dependency a workspace lists counts as a production dependency of it, which keeps lint tools out of what its
  image build installs. The image itself ships only the files the server uses (Next.js standalone output).
- A runtime dependency that a shared package and the apps all import, such as `better-auth`, is also a dependency of
  the root `package.json`, so npm installs one copy at the root, where every workspace resolves it. The root's
  `overrides` for `better-auth` pin optional peers it never loads (SvelteKit and React Native), whose newest releases
  would otherwise clash with the suite's TypeScript and React and keep npm from placing it there.
- The frontend Dockerfile copies the `package.json` of every workspace, because `npm ci` needs them all. A new app or
  package adds a line there.

## Code standards

The linters and analyzers enforce most of these. A change passes them with no warnings, and does not disable a rule
without a comment saying why.

### TypeScript

- Strict TypeScript, including `noUncheckedIndexedAccess` and `exactOptionalPropertyTypes`.
- Top-level functions are `const name = function (...)`, and React components are function expressions.
- Exported types, interfaces, classes, methods, and top-level functions have JSDoc with a complete-sentence
  description.
- Names are strict camelCase, with StrictPascalCase for types, components, and enum members.
- No unused exports, no import cycles, no namespace imports, and exports go last.
- Prettier formats everything.

### C\#

- Analyzers run with `AnalysisMode` All, and warnings are errors.
- Every public member has an XML doc comment.
- File-scoped namespaces, and explicit types except where the type is apparent.
- Packages are versioned centrally in `Directory.Packages.props`.
- One type per file.
- Every backend is laid out as the Financial Tracker's is: `Domain`, `Data`, `Models`, `Rest`, `Migrator`, and
  `Tests`. Each project registers its own services in a `ServiceManager`, and reads its environment variables in an
  `EnvironmentManager`.
- The API is controllers (`[ApiController]`, attribute routes, `[Authorize(Policy = ...)]`, and
  `[ProducesResponseType]` for each response), not minimal API endpoints. Requests and responses are `Models` classes
  with `init` properties and their own enums, converted to and from the domain by an internal static converter in the
  controller's folder. Lists are returned as `CollectionModel<T>`.
- Refused changes are problem responses: 403, 404, 409 for conflicts, and 422 with errors by field. Changes are saved
  through `UnitOfWork`, in a serializable transaction when a rule spans rows.
- The signed-in user comes from a current-user accessor, and access is checked by authorization requirements and
  their handlers.
- Identifiers are plain `Guid`s.

### Python

- The orchestrator is typed and checked by mypy. Ruff formats and lints it.

## Testing

- Backend tests run with coverage, which must stay at least 70% for lines and 60% for branches.
- Frontend logic is unit tested without a browser (`*.test.ts`). Browser tests live in each app's `e2e/`.
- The container smoke test runs the browser tests against the built images.
- When checking a frontend change in the running app, load each changed route directly with a full page load, and
  check the dev server log for `⨯` errors. Navigating within the app can hide server rendering errors.
- Start the app only for new pages, larger redesigns, or when asked. Small UI changes rely on typecheck and lint, and
  the summary says they were not viewed.

## Working in the repository

- Run every task through the orchestrator: `forche`, installed from `pyproject.toml`, or `python -m orchestrator`.
  Commands for one app sit under its name (`forche finance backend test`), and commands for the whole repository at
  the top level. The README lists them, and `forche ci <job>` runs what CI runs. A new app is one entry in
  `orchestrator/core/apps.py`.
- Use the .NET SDK pinned in `global.json`.
- Never put the production domain, subdomains, or other deployment values in the repository. They are set at deploy
  time.
- The repository is public, so nothing from anyone's real data goes in it: code, migrations, tests, fixtures, design
  notes, commit messages, and pull requests. That covers names of people, employers, schools, financial institutions,
  accounts, and places, and personal notes. Amounts that nothing ties to a person or place are fine.
  - A migration that corrects real data finds it by ID, and its comments and errors describe it in general terms.
  - Tests, examples, and mockups use made-up names, never ones copied from a restored backup.
  - Scripts and query results that show real data stay out of the repository, including its ignored folders once they are
    no longer needed.
  - Before committing work that used a restored backup, search the changes for names from that database.
- A cleanup that only removes duplication should leave less code than it found. Before extracting a helper, check
  that its call sites come out shorter. Changes that cut network calls, database work, or wasted work are judged on
  those goals instead.
- Say before starting when a change will touch many files or reach beyond the area being worked on.

## Design documents

Design documents are kept true, or deleted.

- **Design notes** record decisions and why they were made. Update them in the same change as anything that alters a
  decision, and keep their status line current: draft, agreed, or implemented. Delete a note whose decisions are fully
  replaced, and say in its successor what changed.
- **Plans** describe work to be done. Delete a plan in the change that completes it, and update the design notes it
  served to say the step is done.
- Suite-wide documents live in `docs/design/`, and app documents in that app's `docs/design/`.
