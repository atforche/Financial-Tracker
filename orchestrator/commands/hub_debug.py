"""Run the hub's identity service natively, beside the Financial Tracker's local stack."""

from __future__ import annotations

import shutil
from argparse import Namespace

from ..core.context import Context
from ..core.paths import RepoPaths
from .common import add_command, ensure_directory

#: Port of the local identity service, beside finance's backend (8081) and frontend (3001).
HUB_PORT = 8082

#: Client secret shared by the local identity service and the apps that sign in through it. Local only.
DEVELOPMENT_CLIENT_SECRET = "local-development-secret"


def register(commands: object) -> None:
    add_command(
        commands,
        "create",
        "Create the local database, importing finance's local users",
        _create,
    )
    add_command(commands, "backend", "Run the local identity service", _backend)
    add_command(
        commands, "destroy", "Remove the local identity service's data", _destroy
    )


def environment(context: Context) -> dict[str, str]:
    """The identity service's local settings: development sign-in, with every app on localhost."""

    paths = context.paths
    finance_database = RepoPaths(root=paths.root, app="finance").debug_database
    values = {
        "ASPNETCORE_ENVIRONMENT": "Development",
        "ASPNETCORE_HTTP_PORTS": str(HUB_PORT),
        "AUTH_MODE": "development",
        "HUB_ISSUER": f"http://localhost:{HUB_PORT}/",
        "DATABASE_PATH": str(paths.debug_data / "hub.db"),
        "KEYS_DIRECTORY": str(paths.debug_data / "keys"),
        "LOG_DIRECTORY": str(paths.debug_logs),
        "Apps__finance__Url": "http://localhost:3001/",
        "Apps__finance__ClientSecret": DEVELOPMENT_CLIENT_SECRET,
        "Launcher__Url": "http://localhost:3002/",
        "Launcher__ClientSecret": DEVELOPMENT_CLIENT_SECRET,
    }
    if finance_database.is_file():
        values["FINANCE_DATABASE_PATH"] = str(finance_database)
    return values


def _create(context: Context, _args: Namespace) -> int:
    ensure_directory(context.paths.debug_data)
    ensure_directory(context.paths.debug_logs)
    return context.runner.run(
        [
            "dotnet",
            "run",
            "--no-build",
            "--no-restore",
            "--project",
            str(context.paths.migrator_project),
        ],
        cwd=context.root,
        env=environment(context),
    ).returncode


def _backend(context: Context, _args: Namespace) -> int:
    print(f"Run the identity service on http://localhost:{HUB_PORT}", flush=True)
    return context.runner.run(
        ["dotnet", "run", "--no-build", "--no-restore", "--no-launch-profile"],
        cwd=context.paths.backend / "Rest",
        env=environment(context),
    ).returncode


def _destroy(context: Context, _args: Namespace) -> int:
    if context.paths.debug_app.exists():
        shutil.rmtree(context.paths.debug_app)
    return 0
