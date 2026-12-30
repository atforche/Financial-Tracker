"""Format frontend source."""

from argparse import Namespace

from ..core.context import Context
from .frontend_support import npm

# Shared packages and workspace files at the repository root.
SHARED_FILES = ("packages", "package.json")


def check(context: Context, _args: Namespace) -> int:
    npm(context, ["exec", "--", "prettier", *SHARED_FILES, "--check"], context.root)
    return npm(context, ["exec", "--", "prettier", ".", "--check"])


def fix(context: Context, _args: Namespace) -> int:
    npm(context, ["exec", "--", "prettier", *SHARED_FILES, "--write"], context.root)
    return npm(context, ["exec", "--", "prettier", ".", "--write"])
