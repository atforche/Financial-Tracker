"""Command-line entrypoint and explicit command registry."""

from __future__ import annotations

import argparse
import sys

from .commands.common import Handler
from .core.apps import APPS
from .core.context import Context
from .core.paths import RepoPaths


def _group(
    parser: argparse._SubParsersAction[argparse.ArgumentParser],
    name: str,
    description: str,
) -> argparse._SubParsersAction[argparse.ArgumentParser]:
    group = parser.add_parser(name, help=description, description=description)
    return group.add_subparsers(dest=f"{name}_command", required=True)


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="forche",
        description="Build, check, and deploy the Forche Apps repository",
    )
    groups = parser.add_subparsers(dest="group", required=True)

    from .commands import (
        backend,
        backup,
        container,
        debug,
        deploy,
        deps,
        env,
        frontend,
        hub_debug,
        pipeline,
        python,
        release,
        security,
    )

    for app in APPS:
        app_parser = groups.add_parser(
            app.name, help=app.description, description=app.description
        )
        app_parser.set_defaults(app=app.name)
        app_groups = app_parser.add_subparsers(dest=f"{app.name}_group", required=True)
        if app.backend:
            backend.register(
                _group(app_groups, "backend", "Build and test the backend")
            )
        if app.frontend:
            frontend.register(
                _group(app_groups, "frontend", "Build and test the frontend")
            )
        if app.debug == "stack":
            debug.register(_group(app_groups, "debug", "Run the app locally"))
        elif app.debug == "service":
            hub_debug.register(_group(app_groups, "debug", "Run the app locally"))

    python.register(_group(groups, "python", "Maintain the repository Python tooling"))
    deps.register(_group(groups, "deps", "Install and verify repository dependencies"))
    container.register(_group(groups, "container", "Build and smoke-test images"))
    security.register(_group(groups, "security", "Scan dependencies and images"))
    release.register(_group(groups, "release", "Validate release artifacts"))
    deploy.register(_group(groups, "deploy", "Deploy and roll back instances"))
    backup.register(_group(groups, "backup", "Create and verify encrypted backups"))
    env.register(_group(groups, "env", "Validate and inspect environment profiles"))
    pipeline.register(_group(groups, "ci", "Run repository verification workflows"))
    return parser


def main(argv: list[str] | None = None) -> int:
    """Parse and execute one command."""

    parser = build_parser()
    arguments = parser.parse_args(argv)
    handler: Handler = arguments.handler
    try:
        app: str = getattr(arguments, "app", "finance")
        result = handler(Context(paths=RepoPaths.discover(app)), arguments)
        return int(result or 0)
    except KeyboardInterrupt, BrokenPipeError:
        return 130
    except Exception as error:  # command boundary: provide one consistent CLI error
        print(f"error: {error}", file=sys.stderr)
        # A wrapped error, such as a deployment that restored the previous release, names its cause too.
        cause = error.__cause__
        while cause is not None:
            print(f"  caused by: {type(cause).__name__}: {cause}", file=sys.stderr)
            cause = cause.__cause__
        return 1
