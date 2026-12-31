"""Lint frontend source."""

from argparse import Namespace

from ..core.context import Context
from .frontend_support import npm, shared_packages

ESLINT = [
    "exec",
    "--",
    "eslint",
    ".",
    "--ext",
    "ts,tsx",
    "--report-unused-disable-directives",
    "--max-warnings",
    "0",
]


def run_shared(context: Context, _args: Namespace) -> int:
    for package in shared_packages(context):
        npm(context, ESLINT, package)
    return 0


def run_app(context: Context, _args: Namespace) -> int:
    return npm(context, ESLINT)


def run(context: Context, args: Namespace) -> int:
    run_shared(context, args)
    return run_app(context, args)
