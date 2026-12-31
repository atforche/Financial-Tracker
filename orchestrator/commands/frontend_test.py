"""Test frontend logic."""

from argparse import Namespace

from ..core.context import Context
from .frontend_support import npm, shared_packages


def run_shared(context: Context, _args: Namespace) -> int:
    for package in shared_packages(context):
        if (package / "unit.config.ts").exists():
            npm(context, ["run", "test:unit"], package)
    return 0


def run_app(context: Context, _args: Namespace) -> int:
    return npm(context, ["run", "test:unit"])


def run(context: Context, args: Namespace) -> int:
    run_shared(context, args)
    return run_app(context, args)
