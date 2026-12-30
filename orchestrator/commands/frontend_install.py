"""Install frontend dependencies."""

from argparse import Namespace

from ..core.context import Context


def run(context: Context, _args: Namespace) -> int:
    # The lockfile belongs to the npm workspace at the repository root.
    return context.runner.run(["npm", "ci"], cwd=context.root).returncode
