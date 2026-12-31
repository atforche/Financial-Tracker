# Financial Tracker

Budgeting by accounting period: accounts and funds, transactions between them, goals, and recurring charges. The
suite-wide standards are in the root [AGENTS.md](../../AGENTS.md). Design notes for this app are in
[docs/design/](docs/design/).

## Layout

- `backend/`: the ASP.NET Core API. `Domain` holds the entities and rules and references no other project. `Data`
  persists them with Entity Framework Core and SQLite. `Models` holds the API request and response types. `Rest` holds
  the controllers and the application setup. `Migrator` applies database migrations. `Tests` covers them all.
- `frontend/`: the Next.js app, with its own [AGENTS.md](frontend/AGENTS.md).
- `compose.dev.yaml`: the local container stack. The production stack runs the whole suite, from `config/compose.yaml`.

## API contract

- The frontend's API types (`frontend/framework/data/api.ts`) are generated from the backend's OpenAPI document. Never
  edit them by hand. Regenerate them with `forche finance frontend models` after changing the API, and CI checks that
  they match.
- A schema change comes with a migration (`forche finance backend create-migration <name>`).

## Vocabulary

- **Opening and closing** describe accounting periods only. Views based on dates say **starting and ending**, such as a
  starting balance on a trends page.
- **Tracked accounts** are Standard and Credit Card accounts. Money from untracked accounts or locations into a tracked
  account is income or a refund.

## Product decisions

These are settled. Do not propose changing them.

- The overview's current period is the latest open accounting period, even when a later period was opened early.
- The Add Transaction form may preselect the accounting period from its link, but never an account or fund. The link
  cannot say what kind of transaction is being entered, or which side of it the account or fund is on.
- The accounting period, account, and fund pages are one-stop shops. New goal and history features go on them, not on
  separate goal pages.
- Goals belong to accounting periods. Entity history is by date by default, with an optional period range, so the
  History and Goal tabs stay separate.
- Every fund and spending account always has a goal, created automatically, so there is no add-goal flow and no handling
  for a missing goal.
- Goals are edited from the entity's Goal tab, in a dialog. The accounting period page has no inline goal editing.
- Money is assigned to funds when transactions are entered.
