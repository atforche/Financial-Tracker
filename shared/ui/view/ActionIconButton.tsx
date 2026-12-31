"use client";

import { IconButton, Tooltip } from "@mui/material";
import Add from "@mui/icons-material/Add";
import Block from "@mui/icons-material/Block";
import CheckCircleOutline from "@mui/icons-material/CheckCircleOutline";
import Close from "@mui/icons-material/Close";
import DeleteOutline from "@mui/icons-material/DeleteOutline";
import EditOutlined from "@mui/icons-material/EditOutlined";
import EventAvailable from "@mui/icons-material/EventAvailable";
import EventBusy from "@mui/icons-material/EventBusy";
import type { JSX } from "react";
import Link from "next/link";

/**
 * Icon and color for each kind of action.
 */
const actions = {
  add: { Icon: Add, color: "primary" },
  edit: { Icon: EditOutlined, color: "primary" },
  delete: { Icon: DeleteOutline, color: "error" },
  disable: { Icon: Block, color: "error" },
  enable: { Icon: CheckCircleOutline, color: "primary" },
  dismiss: { Icon: Close, color: "default" },
  post: { Icon: EventAvailable, color: "primary" },
  skip: { Icon: EventBusy, color: "default" },
} as const;

/**
 * Props for the ActionIconButton component.
 */
type ActionIconButtonProps = {
  readonly action: keyof typeof actions;

  /**
   * What the button does, shown as its tooltip and read by screen readers.
   */
  readonly label: string;
} & (
  | {
      readonly href: string;
      readonly onClick?: never;
      readonly disabled?: never;
    }
  | {
      readonly href?: never;
      readonly onClick: () => void;
      readonly disabled?: boolean;
    }
);

/**
 * A common action shown as just its icon, for places where the surrounding page already says what it
 * acts on.
 */
const ActionIconButton = function ({
  action,
  label,
  href,
  onClick,
  disabled = false,
}: ActionIconButtonProps): JSX.Element {
  const { Icon, color } = actions[action];
  // The span shows the tooltip when the button is disabled, since the button can't
  return (
    <Tooltip title={label}>
      {href === undefined ? (
        <span>
          <IconButton
            color={color}
            aria-label={label}
            disabled={disabled}
            onClick={onClick}
          >
            <Icon />
          </IconButton>
        </span>
      ) : (
        <IconButton
          color={color}
          aria-label={label}
          component={Link}
          href={href}
        >
          <Icon />
        </IconButton>
      )}
    </Tooltip>
  );
};

export default ActionIconButton;
