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


def run(context: Context, _args: Namespace) -> int:
    for package in shared_packages(context):
        npm(context, ESLINT, package)
    return npm(context, ESLINT)
