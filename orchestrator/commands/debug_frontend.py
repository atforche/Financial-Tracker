"""Run the native debug frontend."""

from argparse import Namespace

from ..core.context import Context
from .debug_support import (
    LOCAL_FRONTEND_NODE_OPTIONS,
    default_debug_frontend_port,
    environment,
)


def run(context: Context, args: Namespace) -> int:
    values = {**environment(context), **LOCAL_FRONTEND_NODE_OPTIONS}
    print("Run Debug Frontend", flush=True)
    command = [
        "npm",
        "exec",
        "--",
        "next",
        "dev",
        "--port",
        str(getattr(args, "port", default_debug_frontend_port())),
    ]
    if getattr(args, "inspect", False):
        command.append("--inspect")
    return context.runner.run(
        command,
        cwd=context.paths.frontend,
        env=values,
    ).returncode
