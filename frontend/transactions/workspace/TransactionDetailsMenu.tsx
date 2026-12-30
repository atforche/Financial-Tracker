"use client";

import { Divider, IconButton, Menu, MenuItem } from "@mui/material";
import { type JSX, useState } from "react";
import DeleteTransactionForm from "@/transactions/workspace/DeleteTransactionForm";
import Link from "next/link";
import MoreVert from "@mui/icons-material/MoreVert";
import type { Transaction } from "@/transactions/types";
import UnpostTransactionForm from "@/transactions/workspace/UnpostTransactionForm";

/**
 * Props for the TransactionDetailsMenu component.
 */
interface TransactionDetailsMenuProps {
  readonly transaction: Transaction;

  /**
   * Whether its accounting period is open. Otherwise it can't be changed, but can still be made recurring.
   */
  readonly isPeriodOpen: boolean;
  readonly editUrl: string;

  /**
   * Where to set up a recurring charge from the transaction, or null when it can't become one.
   */
  readonly makeRecurringUrl: string | null;
  readonly postedAccountCount: number;
  readonly currentUrl: string;
  readonly deleteRedirectUrl: string;
}

/**
 * Collects a transaction's actions in a menu: editing it, making it a recurring charge, unposting it from every posted account when more than one is
 * posted, and deleting it. Posted transactions can't be edited or deleted until they are unposted.
 */
const TransactionDetailsMenu = function ({
  transaction,
  isPeriodOpen,
  editUrl,
  makeRecurringUrl,
  postedAccountCount,
  currentUrl,
  deleteRedirectUrl,
}: TransactionDetailsMenuProps): JSX.Element {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const closeThen = function (action: () => void): () => void {
    return (): void => {
      setAnchor(null);
      action();
    };
  };
  return (
    <>
      <IconButton
        aria-label="Transaction actions"
        onClick={(event) => {
          setAnchor(event.currentTarget);
        }}
      >
        <MoreVert />
      </IconButton>
      <Menu
        anchorEl={anchor}
        open={anchor !== null}
        onClose={() => {
          setAnchor(null);
        }}
        // Keeps the confirmation dialogs mounted after the menu closes
        keepMounted
      >
        {!isPeriodOpen ? null : postedAccountCount === 0 ? (
          <MenuItem component={Link} href={editUrl}>
            Edit
          </MenuItem>
        ) : (
          <MenuItem disabled>Edit (unpost first)</MenuItem>
        )}
        {makeRecurringUrl === null ? null : (
          <MenuItem component={Link} href={makeRecurringUrl}>
            Make Recurring
          </MenuItem>
        )}
        {isPeriodOpen ? <Divider /> : null}
        {/* With one posted account, that account's own Unpost button covers it */}
        {isPeriodOpen && postedAccountCount > 1 ? (
          <UnpostTransactionForm
            transaction={transaction}
            redirectUrl={currentUrl}
            trigger={(openDialog) => (
              <MenuItem onClick={closeThen(openDialog)}>Unpost All</MenuItem>
            )}
          />
        ) : null}
        {!isPeriodOpen ? null : postedAccountCount === 0 ? (
          <DeleteTransactionForm
            transaction={transaction}
            redirectUrl={deleteRedirectUrl}
            trigger={(openDialog) => (
              <MenuItem
                sx={{ color: "error.main" }}
                onClick={closeThen(openDialog)}
              >
                Delete
              </MenuItem>
            )}
          />
        ) : (
          <MenuItem disabled>Delete (unpost first)</MenuItem>
        )}
      </Menu>
    </>
  );
};

export default TransactionDetailsMenu;
