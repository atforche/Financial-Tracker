"use client";

import type {
  Account,
  AccountBalanceEvent,
  AccountBalanceEventDraft,
  AccountWithBalance,
} from "@/accounts/types";
import { Button, Chip, Stack, Typography } from "@mui/material";
import {
  type JSX,
  startTransition,
  useActionState,
  useContext,
  useEffect,
  useState,
} from "react";
import type { PostTransactionRequest, Transaction } from "@/transactions/types";
import {
  PostingAccountingPeriodContext,
  usePostingDateReporter,
} from "@/transactions/workspace/useTransactionPostingPreview";
import type { SxProps, Theme } from "@mui/material/styles";
import dayjs, { type Dayjs } from "dayjs";
import {
  getPostingDateLimits,
  isPostingDateValid,
} from "@/transactions/postingHelpers";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import AccountEntryField from "@/accounts/AccountEntryField";
import BalanceEventChip from "@/balance-events/BalanceEventChip";
import DateEntryField from "@shared/ui/forms/DateEntryField";
import ErrorAlert from "@shared/ui/alerts/ErrorAlert";
import StartingBalancesContext from "@/balance-events/StartingBalancesContext";
import UnpostTransactionForm from "@/transactions/workspace/UnpostTransactionForm";
import { buildUrl } from "@shared/ui/routes/helpers";
import { createPortal } from "react-dom";
import getBalanceEventOrUnchanged from "@/balance-events/getBalanceEventOrUnchanged";
import getPostedBalanceChange from "@/balance-events/getPostedBalanceChange";
import { getSelectedTransactionAccountDraft } from "@/transactions/workspace/accountBalanceEventDraft";
import { isNotNullOrUndefined } from "@shared/ui/nullHelpers";
import postTransaction from "@/transactions/workspace/postTransaction";
import { useFrameHeaderSlot } from "@/transactions/workspace/TransactionSourceOrDestinationFrame";
import { useRowFooterSlot } from "@/transactions/workspace/EntityAmountRow";
import { useWriteAccess } from "@/framework/auth/ApplicationUserProvider";

/**
 * Props for the AccountBalanceEventFrame component.
 */
interface AccountBalanceEventFrameProps {
  readonly accounts?: AccountWithBalance[];
  readonly transaction?: Transaction | null;
  readonly account: AccountBalanceEventDraft | null;
  readonly setAccount?:
    ((account: AccountBalanceEventDraft | null) => void) | null;
  readonly accountFilter?: ((account: Account) => boolean) | null;
  readonly label?: string;
  readonly balanceEvent?: AccountBalanceEvent | null;
  readonly showAccountEntry?: boolean;
  readonly autoFocus?: boolean;
  readonly sx?: SxProps<Theme>;
}

const emptyAccounts: AccountWithBalance[] = [];

/**
 * Displays a transaction account and, when applicable, its posting controls. Shows the balance change
 * from the provided balance event once it has posted, and the starting balance until then while choosing the account.
 */
const AccountBalanceEventFrame = function ({
  accounts = emptyAccounts,
  transaction = null,
  account,
  setAccount = null,
  accountFilter = null,
  label = "Account",
  balanceEvent = null,
  showAccountEntry = true,
  autoFocus = false,
  sx,
}: AccountBalanceEventFrameProps): JSX.Element {
  const canWrite = useWriteAccess();
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();

  const [date, setDate] = useState<Dayjs | null>(dayjs(transaction?.date));
  const [state, action, pending] = useActionState(postTransaction, {});

  const redirectUrl = buildUrl(pathname, new URLSearchParams(searchParams));

  useEffect(() => {
    if (state.success === true) {
      router.replace(redirectUrl, { scroll: false });
    }
  }, [redirectUrl, router, state.success]);

  useEffect(() => {
    setDate(dayjs(transaction?.date));
  }, [transaction?.date, account?.accountId]);

  const request: PostTransactionRequest | null =
    date === null
      ? null
      : {
          accountId: account?.accountId ?? "",
          date: date.format("YYYY-MM-DD"),
        };

  const postedDate = account?.postedDate ?? null;
  // Balances from before the last edit can belong to an account that is no longer the one chosen
  const matchingEvent =
    balanceEvent?.account.id === account?.accountId ? balanceEvent : null;
  const startingBalances = useContext(StartingBalancesContext).accounts;
  const displayedEvent =
    setAccount === null
      ? matchingEvent
      : getBalanceEventOrUnchanged(
          matchingEvent,
          startingBalances?.[account?.accountId ?? ""],
        );
  const reportPostingDate = usePostingDateReporter();
  const postingAccountId =
    postedDate === null && canWrite && setAccount === null
      ? (account?.accountId ?? null)
      : null;
  const postingDate = request?.date ?? null;

  useEffect(() => {
    if (reportPostingDate === null || postingAccountId === null) {
      return undefined;
    }
    reportPostingDate(postingAccountId, postingDate);
    return (): void => {
      reportPostingDate(postingAccountId, null);
    };
  }, [reportPostingDate, postingAccountId, postingDate]);

  const displayedAccountId = account?.accountId;
  const displayedAccountName = account?.accountName;
  const displayedAccountType = account?.accountType;
  const selectedAccount =
    accounts.find(({ id }) => id === displayedAccountId) ?? null;
  const readOnlyAccount =
    setAccount === null &&
    isNotNullOrUndefined(displayedAccountId) &&
    isNotNullOrUndefined(displayedAccountName) &&
    isNotNullOrUndefined(displayedAccountType)
      ? {
          id: displayedAccountId,
          name: displayedAccountName,
          financialInstitution: null,
          type: displayedAccountType,
        }
      : null;
  const hasSelectedAccount =
    selectedAccount !== null || readOnlyAccount !== null;
  let helperContent = null;
  const headerSlot = useFrameHeaderSlot();
  const rowFooterSlot = useRowFooterSlot();
  const accountingPeriod = useContext(PostingAccountingPeriodContext);
  const canUnpost = accountingPeriod?.isOpen ?? true;
  const postingDateLimits = getPostingDateLimits(
    transaction?.date ?? null,
    accountingPeriod,
  );
  const unpostAction =
    postedDate !== null &&
    canWrite &&
    canUnpost &&
    setAccount === null &&
    transaction !== null &&
    headerSlot !== null &&
    isNotNullOrUndefined(account?.accountId)
      ? createPortal(
          <UnpostTransactionForm
            transaction={transaction}
            redirectUrl={redirectUrl}
            account={{
              accountId: account.accountId,
              accountName: account.accountName ?? "this account",
            }}
            size="small"
          />,
          headerSlot,
        )
      : null;
  if (postedDate !== null) {
    helperContent = (
      <Chip
        label={`Posted: ${dayjs(`${postedDate}T00:00:00`).format("MM/DD/YYYY")}`}
        variant="outlined"
      />
    );
  } else if (canWrite && setAccount === null) {
    helperContent = (
      <Stack spacing={1.25} sx={{ paddingTop: 2 }}>
        <Stack
          direction={{ xs: "column", sm: "row" }}
          spacing={1.5}
          alignItems={{ xs: "stretch", sm: "flex-start" }}
        >
          <DateEntryField
            label="Posted Date"
            value={date}
            setValue={setDate}
            {...postingDateLimits}
            errorMessage={state.dateErrors ?? null}
          />
          <Button
            variant="contained"
            loading={pending}
            disabled={!isPostingDateValid(date, postingDateLimits) || pending}
            sx={{ minWidth: 120 }}
            onClick={() => {
              if (request === null) {
                return;
              }
              startTransition(() => {
                action({
                  transactionId: transaction?.id ?? "",
                  redirectUrl,
                  request,
                });
              });
            }}
          >
            Post
          </Button>
        </Stack>
        {state.accountErrors !== null ? (
          <Typography variant="caption" color="error" sx={{ px: 1.75 }}>
            {state.accountErrors}
          </Typography>
        ) : null}
        <ErrorAlert
          errorMessage={state.errorTitle ?? null}
          unmappedErrors={state.unmappedErrors ?? null}
        />
      </Stack>
    );
  }

  const isReadOnly = setAccount === null;
  const accountEntryField = (
    <AccountEntryField
      label={label}
      options={accounts}
      value={selectedAccount ?? readOnlyAccount}
      setValue={
        setAccount === null
          ? null
          : (nextValue: Account | null): void => {
              setAccount(
                getSelectedTransactionAccountDraft(accounts, nextValue),
              );
            }
      }
      filter={accountFilter}
      autoFocus={autoFocus}
    />
  );

  const hasBalances = getPostedBalanceChange(displayedEvent) !== null;
  const balanceContent = (
    <Stack
      spacing={1}
      // Sits closer to the row above than the frame's other content does
      sx={{ marginTop: isReadOnly && rowFooterSlot !== null ? -1 : 0 }}
    >
      <Stack
        direction="row"
        flexWrap="wrap"
        useFlexGap
        spacing={0.75}
        alignItems="center"
      >
        <BalanceEventChip balanceEvent={displayedEvent} />
        {postedDate !== null ? helperContent : null}
      </Stack>
      {postedDate === null ? helperContent : null}
    </Stack>
  );

  return (
    <Stack spacing={1} sx={sx}>
      {unpostAction}
      {isReadOnly && hasSelectedAccount ? (
        <Stack spacing={0.25}>
          <Typography variant="caption" color="text.secondary">
            {label}
          </Typography>
          <Typography variant="body1" sx={{ fontWeight: 500 }}>
            {displayedAccountName}
          </Typography>
        </Stack>
      ) : showAccountEntry ? (
        accountEntryField
      ) : null}
      {!hasSelectedAccount
        ? null
        : isReadOnly && rowFooterSlot !== null
          ? hasBalances || helperContent !== null
            ? createPortal(balanceContent, rowFooterSlot)
            : null
          : balanceContent}
    </Stack>
  );
};

export default AccountBalanceEventFrame;
