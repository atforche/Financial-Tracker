# Balance adjustments: design notes

Status: implemented (2026-11-12). Escrow accounts added, and statement entries moved out (2027-01-01).

## Problem

Investment, retirement, and debt accounts change value without a matching statement transaction: market movement,
interest, and similar. Roughly weekly, the user reconciles each of these accounts by entering a transaction whose
amount is whatever makes the app's balance match the institution's balance.

Today this is painful in two ways:

1. **Entry needs a calculator.** The user looks up the app's balance, subtracts it from the institution's balance, and
   types the difference.
2. **The data model forces a fake counterparty.** These are entered as Account transactions, which need something on
   the other side, so "mirror" locations exist purely to fill it (one named after the institution for its accounts,
   one named after the loan for the loan). The account also has to switch sides depending on whether the value
   went up or down. Those locations then show up as places money went on the Locations pages.

## Decisions so far

### A new transaction type: Balance adjustment

A sixth transaction type alongside Spending, Income, Account, Fund, and Refund.

| Field        | Notes                                                                       |
| ------------ | --------------------------------------------------------------------------- |
| Account      | Exactly one account; Investment, Retirement, Debt, or Escrow only            |
| Date         | The transaction date, which is also its posted date                         |
| Amount       | Signed change to the displayed balance (see below)                          |
| Description  | Free text, for example "Change in value" or "Interest"                      |
| Counterparty | None: no location, no other account                                         |
| Funds        | None: these account types are untracked, so no fund assignments             |

- **Always posted on its date.** No separate posted date, never pending, no Post or Unpost actions. Changing the date
  moves the posting with it. In the domain, the posted date for its account is `Date`, and `SetPostedDate` and
  `ClearPostedDates` have nothing to do.
- **The amount is a signed change to the balance as it is displayed.** +$500 on the Mortgage means $500 more owed, and
  +$500 on Brokerage means $500 more value. It is applied directly to the posted balance, bypassing the debit and
  credit rules for debt accounts. The form's Change is exactly the stored amount: the entered balance minus the posted
  balance. This is the first signed amount in the app. The list shows it like other amounts (a minus for decreases, no plus), and the form and detail page show the change with its sign. (Rejected:
  a positive amount plus an increase/decrease flag, a second field that every consumer would have to combine.)
- **Rules.** Like other transactions, an adjustment dated before the account's opening date is rejected, and closed
  accounting periods follow the existing rules. Editing or deleting an older adjustment shifts the balance after it.
  Later adjustments are not recalculated, which follows from storing the change.
- **Stores the change, not the observed balance.** We considered a "balance checkpoint" that would store the
  institution balance and derive the change. We rejected it: the app's balance history is defined by posting dates, and
  an observed balance stops meaning anything once something later posts back before it. An adjustment is one more
  posted event in that history, the same as any other transaction. If something later posts backdated, the next
  reconcile absorbs the difference, as it does today.

- **Not for dated statement entries.** Interest, dividends, and fees that the institution lists with a date are account
  transactions with a built-in choice on the other side (see the account transactions note). Interest charged on a loan is an
  adjustment, because it only raises what is owed.
- **Escrow accounts can be adjusted** to record a correction such as a tax shortfall, which isn't a payment to anyone.

### Entry: the normal Add Transaction flow

No separate action. Balance adjustment is one more type in the regular Add Transaction flow, with a form of its own.
Create and edit share that form: you always enter the balance you want, and the app works out the change.

```
Balance adjustment
  Account                  [Brokerage          ]   (Investment, Retirement, Debt, Escrow only)
  Date                     [Nov 11, 2026      ]
  Balance at institution   [$ 48,213.07       ]
  Description              [Change in value   ]
  ----------------------------------------------
  Posted balance on Nov 11    $47,880.12
  Change                      +$332.95
                                [Cancel] [Save]
```

- As with every Add Transaction link, only the period is preselected. There is no account default.
- The change is the institution balance minus the account's **posted** balance through the chosen date. The posted
  balance comes from the existing balance endpoints (`/accounts/date-range`) and refreshes when the account or date
  changes.
- **Editing** opens the same form. The posted balance excludes the adjustment being edited, and the institution
  balance starts as that posted balance plus the stored change. If something was backdated before the adjustment after
  it was saved, the starting balance differs from what was originally entered. That is expected, because only the
  change is stored.
- Pending transactions on the account are not included in the posted balance, and the form does not call them out.
- The description originally defaulted to the last one used for the chosen account. Transactions now have an optional note
  instead of a description (2026-12-28), so nothing is filled in.
- A change of $0.00 disables Save.

### Existing data: migrate and remove the mirror locations

There is a single deployment, so `AddBalanceAdjustments` also converted its data. Mirror locations can't be identified by a
pattern, because real employer and pension contributions also look like "location to retirement account". So the migration
used an explicit list of locations:

1. Every Account transaction between a listed location and an Investment, Retirement, or Debt account became a Balance
   adjustment. Its sign came from the effect it had on the displayed balance, not from which side the account was on.
2. Listed locations were deleted, except one that was also a real counterparty.
3. The whole migration failed, rather than skipping anything, if a location to be deleted was used by another transaction, or
   if a matching transaction was pending or had several destinations.

That step was removed once it had run in production (2027-01-01). Migrations that correct real data
now identify it by ID, and design notes don't name real accounts, institutions, employers, or locations.

A later migration, `AddBuiltInParties`, turned a remaining payment for mortgage interest into an adjustment, and turned dated
interest, dividends, and fees back into transactions.

## Resolved questions

- The name is "Balance adjustment".
- Editing uses the same enter-the-balance flow as creating.

### Transaction forms: type dropdown in the details frame

The Spending, Refund, Income, Account, Fund tabs at the top of the create form are replaced. With a sixth type, the
toggle row no longer fits on a phone.

```
Details
  Accounting Period   [Nov 2026        ]
  Date                [Nov 11, 2026    ]
  Description         [Change in value ]
  Type                [Balance adjustment v]
----------------------------------------------
  <frames for the selected type>
```

- **Type is the last field of the details frame**, not a separate control between frames.
- **The shared details are filled in first.** Period, date, and description are already shared state in
  `CreateTransactionForm.tsx`, so they survive a type change. Only the frames below the details change.
- **Spending is the default type**, as with the tabs today.
- **On the edit and detail pages, the type is shown but can't be changed.** Each type has its own update request, so
  changing the type on update isn't supported. Every page has the same layout: details including the type, then the
  frames for that type.
- **This fits Balance adjustment.** Its posted-balance lookup uses the shared date, so the change shows as soon as an
  account is picked.

## Effect on the existing types

- **Account transactions stay as they are.** After the migration, the Account transactions left are:
  - card payments (Standard to Credit card)
  - transfers (Standard to Standard)
  - employer and pension contributions (location to Retirement)
  - escrow disbursements (Escrow to location)

  The last two only touch untracked accounts. Spending must debit a tracked account and Income needs a tracked
  destination, so the one-sided location form of Account transactions is still needed. We considered moving those
  cases into Spending and Income and decided against it.
- **Account and Fund transactions stay separate.** We considered merging them into a single Transfer type. They share
  only the shape "one source, several destinations": Account transactions move account balances, have posted dates,
  allow locations, and enforce the tracked/untracked rules, while Fund transactions only move fund balances and never
  post. A merged type would branch on accounts versus funds in every rule. A single "Transfer" entry in the frontend is
  still possible later without changing the backend.
- Spending, Income, Fund, and Refund transactions don't change.

## Deferred

- **Breaking an account's change into contributions vs. change in value** on the account and period pages. Balance
  adjustments are the natural change-in-value bucket, but that reporting is out of scope here.

## Implementation notes

- **Backend.** Transactions are a single-table hierarchy with a `Type` discriminator
  (`Data/Transactions/TransactionConfiguration.cs`). The new type needs:
  - a `TransactionType` value
  - a domain class with its service and create and update requests, overriding the affected-account, affected-location,
    posted-date, and balance-application hooks on `Transaction`
  - EF mapping and a migration; the database is SQLite, and earlier migrations already include raw-SQL data steps
  - REST models and converters (`Rest/Transactions/TransactionConverter.cs`, `TransactionTypeConverter.cs`)
  - support in the transaction queries, sorts, and type filter
  - tests
- **Frontend.** The new pieces are:
  - one create and edit form for the type, built around entering a balance
  - detail page display and list rendering
  - the transaction type filter
  - replacing the type tabs with a Type field in the details frame (create, edit, detail pages)
  - hiding post and unpost actions for this type
- **Scope.** About one existing transaction-type slice, plus the migration. This work goes on its own branch,
  `balance-adjustments`, separate from `ux-fixes`.
