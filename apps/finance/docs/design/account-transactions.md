# Account transactions: design notes

Status: implemented (2026-12-29). Built-in choices implemented (2027-01-01).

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
source is one of the period's expected income sources, or a built-in choice.

| From                | To                                  | Type             |
| ------------------- | ----------------------------------- | ---------------- |
| Tracked account     | Locations or untracked accounts     | Spending         |
| Tracked account     | Tracked accounts                    | Transfer         |
| Untracked account   | Untracked accounts or locations     | Transfer         |
| Location            | Untracked accounts                  | Transfer         |
| Location, untracked | At least one tracked account        | Income or Refund |
| Built-in choice     | At least one tracked account        | Income           |
| Built-in choice     | Untracked accounts                  | Transfer         |
| Tracked account     | Fees                                | Spending         |
| Untracked account   | Fees                                | Transfer         |

Tracked accounts are Standard and Credit Card. Income can also go partly to untracked accounts, such as a paycheck with a
retirement contribution. Combinations that would be two things at once, such as spending and a transfer, are rejected
with an explanation.

Reassigning money between funds and adjusting an account's balance stay separate, since no money moves in either of them.

### Built-in choices for money without a real location

Some money has no real place on its other side: interest, cash back, a gift, or a fee that an institution takes. Entering
these used to need a location named after the bank, or one called "Gifts", which then showed up among the places that money
is spent at. Each side is now an account, a location, or one of these built-in choices:

- **From:** Interest or dividends, Cash back, or Gift. They are always income in a tracked account, so the form doesn't ask.
- **To:** Fees.

They are fixed values (`BuiltInParty`) and not rows in the locations table, so they never appear on the Locations pages.
They appear by name wherever a transaction's From and To do.

- **Interest and dividends are one choice.** Telling them apart doesn't change anything in the app.
- **Interest or dividends can't go into a loan or credit card.** That would be interest charged, not earned. Interest charged
  on a loan is a balance adjustment.
- **Fees are only for dated statement entries.** Other changes in an investment account's value stay balance adjustments.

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

`AddBuiltInParties` replaces the locations that only stood in for an institution or for gifts with built-in choices, and
deletes them. It also turns interest, dividends, and fees that `AddBalanceAdjustments` had made into adjustments back into
transactions, and corrects a few transactions that were entered wrong, with the fund balances that follow from them. Like
the migration above, it can't be reversed, changes nothing if it finds money that it can't identify, and needs the backend
and frontend to be deployed together.
