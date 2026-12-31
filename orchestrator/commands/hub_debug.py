"""Run the hub's identity service natively, beside the Financial Tracker's local stack."""

from __future__ import annotations

import secrets
import shutil
from argparse import Namespace

from ..core.context import Context
from ..core.paths import RepoPaths
from ..operations.hub import development_settings, launcher_settings
from .common import add_command, ensure_directory
from .debug_support import LOCAL_FRONTEND_NODE_OPTIONS

#: Port of the local identity service, beside finance's backend (8081) and frontend (3001).
HUB_PORT = 8082

#: Port of the local launcher, the address the identity service registers for it.
LAUNCHER_PORT = 3002


def register(commands: object) -> None:
    add_command(
        commands,
        "create",
        "Create the local database, importing finance's local users",
        _create,
    )
    add_command(commands, "backend", "Run the local identity service", _backend)
    add_command(
        commands,
        "frontend",
        "Run the local launcher, which signs in through the local identity service",
        _frontend,
    )
    add_command(
        commands, "destroy", "Remove the local identity service's data", _destroy
    )


def environment(context: Context) -> dict[str, str]:
    """The identity service's local settings: development sign-in, with every app on localhost."""

    paths = context.paths
    finance_database = RepoPaths(root=paths.root, app="finance").debug_database
    values = development_settings(
        port=HUB_PORT,
        finance_url="http://localhost:3001/",
        database_path=str(paths.debug_data / "hub.db"),
        keys_directory=str(paths.debug_data / "keys"),
        log_directory=str(paths.debug_logs),
    )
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


def _frontend(context: Context, _args: Namespace) -> int:
    # The session secret is kept with the hub's local data, so sessions survive a restart.
    secret_file = context.paths.debug_data / "launcher-auth-secret"
    if not secret_file.is_file():
        ensure_directory(context.paths.debug_data)
        secret_file.write_text(secrets.token_urlsafe(48), encoding="utf-8")
        secret_file.chmod(0o600)
    print(f"Run the launcher on http://localhost:{LAUNCHER_PORT}", flush=True)
    return context.runner.run(
        ["npm", "exec", "--", "next", "dev", "--port", str(LAUNCHER_PORT)],
        cwd=context.paths.frontend,
        env={
            **launcher_settings(
                hub_url=f"http://localhost:{HUB_PORT}/",
                launcher_url=f"http://localhost:{LAUNCHER_PORT}/",
                auth_secret=secret_file.read_text(encoding="utf-8").strip(),
            ),
            **LOCAL_FRONTEND_NODE_OPTIONS,
        },
    ).returncode


def _destroy(context: Context, _args: Namespace) -> int:
    if context.paths.debug_app.exists():
        shutil.rmtree(context.paths.debug_app)
    return 0
