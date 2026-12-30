# Account transactions: design notes

Status: implemented (2026-12-29), uncommitted.

## Problem

There were six transaction types, and entering a transaction started with choosing one. Four of them (Spending, Income,
Account, Refund) describe the same thing, money going from one place to others, so the user had to know the app's
vocabulary to pick the right one. Each also had its own form, tables, and rules, although most of the rules were the same.

## Decisions

### One type for money moving between accounts and locations

Spending, Income, Refund, and Transfer (previously called Account) are all an `AccountTransaction` in the code, beside
`FundTransaction` and `BalanceAdjustment`.

### One form that works out the type

The user says where the money came from and where it went. The form asks one question at most: whether money arriving
from outside the budget is income or a refund, because nothing else tells them apart. It answers that itself when the
source is one of the period's expected income sources.

| From                | To                                  | Type             |
| ------------------- | ----------------------------------- | ---------------- |
| Tracked account     | Locations or untracked accounts     | Spending         |
| Tracked account     | Tracked accounts                    | Transfer         |
| Untracked account   | Untracked accounts or locations     | Transfer         |
| Location            | Untracked accounts                  | Transfer         |
| Location, untracked | At least one tracked account        | Income or Refund |

Tracked accounts are Standard and Credit Card. Income can also go partly to untracked accounts, such as a paycheck with a
retirement contribution. Combinations that would be two things at once, such as spending and a transfer, are rejected
with an explanation.

Reassigning money between funds and adjusting an account's balance stay separate, since no money moves in either of them.

### One source, many destinations

Fund assignments belong to destinations and post with the destination's account, or with the source account when the
destination is a location. Several sources were only possible for refunds and had never been used.

### The type is stored, but always computed

`AccountTransaction.Type` is worked out from its source, destinations, and incoming money whenever it is created or updated.
It is stored so that lists can be filtered and sorted by it in the database. Editing a transaction can change its type.

Fund transactions stay separate, for the reasons in the balance adjustments note.

### Income lines are optional

An amount is enough for income. Gross pay and deductions are an optional breakdown that has to add up to the amount.

## Migration

`MergeAccountTransactions` copies the destinations, fund assignments, income lines, and deductions of the four types into
shared tables and drops the old ones. It can't be reversed, so it needs a fresh backup. It checks the data first and
changes nothing if anything is unexpected, such as a refund with several sources. The error names every transaction to fix.

Refunds from an untracked account used to post their funds with that account. They now post with the account the money
arrives in, so the migration moves their fund balances to that date. A refund posted to only one of its two accounts has
to be posted or unposted fully first.

Income lines used to be required, so it also removes those that only repeat the whole amount: a single line with no
deductions. Its description becomes the transaction's note when there isn't one.

The API changes with it, so the backend and frontend have to be deployed together.
