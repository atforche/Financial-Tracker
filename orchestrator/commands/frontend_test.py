"""Test frontend logic."""

from argparse import Namespace

from ..core.context import Context
from .frontend_support import npm, shared_packages


def run(context: Context, _args: Namespace) -> int:
    for package in shared_packages(context):
        if (package / "unit.config.ts").exists():
            npm(context, ["run", "test:unit"], package)
    return npm(context, ["run", "test:unit"])
