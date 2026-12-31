"""Format frontend source."""

from argparse import Namespace

from ..core.context import Context
from .frontend_support import npm

# Shared code and workspace files at the repository root.
SHARED_FILES = ("shared", "package.json")


def check_shared(context: Context, _args: Namespace) -> int:
    return npm(
        context, ["exec", "--", "prettier", *SHARED_FILES, "--check"], context.root
    )


def check_app(context: Context, _args: Namespace) -> int:
    return npm(context, ["exec", "--", "prettier", ".", "--check"])


def check(context: Context, args: Namespace) -> int:
    check_shared(context, args)
    return check_app(context, args)


def fix(context: Context, _args: Namespace) -> int:
    npm(context, ["exec", "--", "prettier", *SHARED_FILES, "--write"], context.root)
    return npm(context, ["exec", "--", "prettier", ".", "--write"])
