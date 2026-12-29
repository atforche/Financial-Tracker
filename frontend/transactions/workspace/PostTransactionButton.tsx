"use client";

import {
  type JSX,
  startTransition,
  useActionState,
  useEffect,
  useState,
} from "react";
import dayjs, { type Dayjs } from "dayjs";
import {
  getPostingDateLimits,
  isPostingDateValid,
} from "@/transactions/postingHelpers";
import AccountPostingBalance from "@/transactions/workspace/AccountPostingBalance";
import type { AccountingPeriod } from "@/accounting-periods/types";
import ActionIconButton from "@/framework/view/ActionIconButton";
import DateEntryField from "@/framework/forms/DateEntryField";
import ErrorAlert from "@/framework/alerts/ErrorAlert";
import FormDialog from "@/framework/dialog/FormDialog";
import ReadOnlyField from "@/framework/forms/ReadOnlyField";
import ResponsiveGrid from "@/framework/view/ResponsiveGrid";
import { Stack } from "@mui/material";
import { formatCurrency } from "@/framework/currencyHelpers";
import postTransaction from "@/transactions/workspace/postTransaction";
import { useRouter } from "next/navigation";

/**
 * Props for the PostTransactionButton component.
 */
interface PostTransactionButtonProps {
  readonly transactionId: string;
  readonly transactionDate: string;
  readonly accountingPeriod: AccountingPeriod;
  readonly account: { readonly id: string; readonly name: string };

  /**
   * Who the money moves to or from on the other side of the account.
   */
  readonly otherParty: string;

  /**
   * Whether the money moves into the account, rather than out of it.
   */
  readonly isIncoming: boolean;
  readonly amount: number;
  readonly redirectUrl: string;
}

/**
 * Posts a transaction to one account from a list, asking only for the date.
 */
const PostTransactionButton = function ({
  transactionId,
  transactionDate,
  accountingPeriod,
  account,
  otherParty,
  isIncoming,
  amount,
  redirectUrl,
}: PostTransactionButtonProps): JSX.Element {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  // Keeps an error from an earlier opening out of the next one
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [date, setDate] = useState<Dayjs | null>(dayjs(transactionDate));
  const [state, action, pending] = useActionState(postTransaction, {});
  const limits = getPostingDateLimits(transactionDate, accountingPeriod);

  useEffect(() => {
    if (state.success === true) {
      setIsOpen(false);
      router.replace(redirectUrl, { scroll: false });
    }
  }, [redirectUrl, router, state]);

  return (
    <>
      <ActionIconButton
        action="post"
        label={`Post ${otherParty}, ${formatCurrency(amount)}`}
        onClick={() => {
          setDate(dayjs(transactionDate));
          setIsSubmitted(false);
          setIsOpen(true);
        }}
      />
      <FormDialog
        open={isOpen}
        title={`Post to ${account.name}`}
        onClose={() => {
          setIsOpen(false);
        }}
        pending={pending}
        submitLabel="Post"
        canSubmit={isPostingDateValid(date, limits)}
        onSubmit={() => {
          if (!isPostingDateValid(date, limits)) {
            return;
          }
          setIsSubmitted(true);
          startTransition(() => {
            action({
              transactionId,
              redirectUrl,
              request: {
                accountId: account.id,
                date: date.format("YYYY-MM-DD"),
              },
            });
          });
        }}
      >
        <Stack spacing={2} sx={{ pt: 1 }}>
          <ResponsiveGrid columns={{ xs: 2 }} spacing={1}>
            <ReadOnlyField
              label="From"
              value={isIncoming ? otherParty : account.name}
            />
            <ReadOnlyField
              label="To"
              value={isIncoming ? account.name : otherParty}
            />
            <ReadOnlyField label="Amount" value={formatCurrency(amount)} />
            <ReadOnlyField
              label="Transaction Date"
              value={dayjs(transactionDate).format("MM/DD/YYYY")}
            />
          </ResponsiveGrid>
          <DateEntryField
            label="Posted Date"
            value={date}
            setValue={setDate}
            errorMessage={isSubmitted ? (state.dateErrors ?? null) : null}
            {...limits}
          />
          <AccountPostingBalance
            transactionId={transactionId}
            accountId={account.id}
            date={
              isPostingDateValid(date, limits)
                ? date.format("YYYY-MM-DD")
                : null
            }
          />
          <ErrorAlert
            errorMessage={
              isSubmitted
                ? (state.accountErrors ?? state.errorTitle ?? null)
                : null
            }
            unmappedErrors={isSubmitted ? (state.unmappedErrors ?? null) : null}
          />
        </Stack>
      </FormDialog>
    </>
  );
};

export default PostTransactionButton;
