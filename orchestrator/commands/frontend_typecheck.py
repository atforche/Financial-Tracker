"""Type-check frontend source."""

from argparse import Namespace

from ..core.context import Context
from .frontend_support import npm, shared_packages


def run_shared(context: Context, _args: Namespace) -> int:
    for package in shared_packages(context):
        npm(context, ["exec", "--", "tsc"], package)
    return 0


def run_app(context: Context, _args: Namespace) -> int:
    # Typed routes and next-env.d.ts are generated, so a clean checkout needs them
    # before tsc can resolve route and image types.
    npm(context, ["exec", "--", "next", "typegen"])
    return npm(context, ["exec", "--", "tsc"])


def run(context: Context, args: Namespace) -> int:
    run_shared(context, args)
    return run_app(context, args)
