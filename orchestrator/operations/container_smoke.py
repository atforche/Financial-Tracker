"""Container image smoke test operations."""

from __future__ import annotations

import json
import os
import socket
import tempfile
import time
from pathlib import Path
from urllib.request import (
    Request,
    urlopen,
)
from uuid import uuid4

from ..config.toolchain import Toolchain
from ..core.paths import RepoPaths
from ..core.runner import Runner
from .hub import (
    DEVELOPMENT_ADMINISTRATOR,
    DEVELOPMENT_CLIENT_SECRET,
    development_access_token,
    development_settings,
    launcher_settings,
)
from .migrator import run_migrator

# Requests are limited per user, and every browser test signs in as one of the hub's few development users, so the
# whole parallel suite shares their budgets.
SMOKE_TEST_REQUESTS_PER_MINUTE = 6000


def prepare_smoke_test_database(
    data_directory: Path,
    migrator_image: str | None = None,
    runner: Runner | None = None,
) -> None:
    """Migrate the smoke database, twice, to prove the migrator is idempotent."""

    image = migrator_image or Toolchain.read(
        RepoPaths.discover().toolchain
    ).require_image("migrator")
    run_migrator(image, data_directory, runner=runner)
    run_migrator(image, data_directory, runner=runner)


#: Settings that harden every smoke-test container.
HARDENING = [
    "--read-only",
    "--tmpfs",
    "/tmp",
    "--cap-drop",
    "ALL",
    "--security-opt",
    "no-new-privileges:true",
    "--health-start-interval",
    "1s",
]


def environment_arguments(values: dict[str, str]) -> list[str]:
    """Returns ``docker run`` arguments that set the given environment variables."""

    return [
        argument
        for name, value in values.items()
        for argument in ("--env", f"{name}={value}")
    ]


class ContainerSmokeTest:
    """Start the built images and verify their operational endpoints."""

    def __init__(
        self, paths: RepoPaths | None = None, runner: Runner | None = None
    ) -> None:
        self.paths = paths or RepoPaths.discover()
        self.runner = runner or Runner()
        toolchain = Toolchain.read(self.paths.toolchain)
        self.backend_image = toolchain.require_image("backend")
        self.frontend_image = toolchain.require_image("frontend")
        self.migrator_image = toolchain.require_image("migrator")
        self.hub_image = toolchain.require_image("hub")
        self.hub_migrator_image = toolchain.require_image("hub_migrator")
        self.launcher_image = toolchain.require_image("launcher")

    def run(self) -> None:
        """Run the hub, its launcher, finance's backend, and its frontend in one network, as the local stack does, and
        test them.

        The backend and frontend share the hub container's network, so ``localhost`` means the same in each of them
        and in the browser, and the hub's issuer can be one ``localhost`` URL everywhere.
        """

        identifier = uuid4().hex
        hub = f"forche-hub-smoke-{identifier}"
        backend = f"financial-tracker-backend-smoke-{identifier}"
        frontend = f"financial-tracker-frontend-smoke-{identifier}"
        launcher = f"forche-launcher-smoke-{identifier}"
        hub_port, backend_port, frontend_port, launcher_port = (
            self.get_available_loopback_port() for _ in range(4)
        )
        hub_url = f"http://localhost:{hub_port}/"
        app_url = f"http://localhost:{frontend_port}/"
        launcher_url = f"http://localhost:{launcher_port}/"

        with tempfile.TemporaryDirectory(
            prefix="financial-tracker-smoke-"
        ) as directory_value:
            directory = Path(directory_value)
            finance_data = directory / "finance"
            hub_data = directory / "hub"
            for data in (finance_data, hub_data):
                (data / "logs").mkdir(parents=True, mode=0o777)
                (data / "database.db").touch(mode=0o666)
                for path in (data, data / "logs", data / "database.db"):
                    os.chmod(path, 0o777 if path.is_dir() else 0o666)
            # The hub writes its signing keys readable only by its own user. Created here, the folder stays the host
            # user's, who can then remove them.
            (hub_data / "keys").mkdir(mode=0o777)
            os.chmod(hub_data / "keys", 0o777)
            os.chmod(directory, 0o777)
            prepare_smoke_test_database(finance_data, self.migrator_image, self.runner)
            run_migrator(self.hub_migrator_image, hub_data, runner=self.runner)

            try:
                self.run_docker(
                    [
                        "run",
                        "--detach",
                        "--name",
                        hub,
                        "--publish",
                        f"127.0.0.1:{hub_port}:{hub_port}",
                        "--publish",
                        f"127.0.0.1:{backend_port}:8080",
                        "--publish",
                        f"127.0.0.1:{frontend_port}:3000",
                        "--publish",
                        f"127.0.0.1:{launcher_port}:{launcher_port}",
                        *HARDENING,
                        "--volume",
                        f"{hub_data}:/data",
                        "--volume",
                        f"{hub_data / 'logs'}:/logs",
                        *environment_arguments(
                            development_settings(
                                port=hub_port,
                                finance_url=app_url,
                                database_path="/data/database.db",
                                keys_directory="/data/keys",
                                log_directory="/logs",
                                launcher_url=launcher_url,
                            )
                        ),
                        self.hub_image,
                    ]
                )
                self.wait_for_container_health(hub)
                self.run_docker(
                    [
                        "run",
                        "--detach",
                        "--name",
                        backend,
                        "--network",
                        f"container:{hub}",
                        *HARDENING,
                        "--volume",
                        f"{finance_data}:/data",
                        "--volume",
                        f"{finance_data / 'logs'}:/logs",
                        *environment_arguments(
                            {
                                "ASPNETCORE_ENVIRONMENT": "Development",
                                "ASPNETCORE_HTTP_PORTS": "8080",
                                "DATABASE_PATH": "/data/database.db",
                                "LOG_DIRECTORY": "/logs",
                                "FRONTEND_ORIGIN": app_url.rstrip("/"),
                                "HUB_ISSUER": hub_url,
                                **{
                                    f"RATE_LIMIT_{kind}_PER_MINUTE": str(
                                        SMOKE_TEST_REQUESTS_PER_MINUTE
                                    )
                                    for kind in ("READS", "PREVIEWS", "WRITES")
                                },
                            }
                        ),
                        self.backend_image,
                    ]
                )
                self.wait_for_container_health(backend)
                self.create_and_read_account(
                    backend_port,
                    identifier,
                    development_access_token(
                        hub_url, DEVELOPMENT_ADMINISTRATOR, app_url
                    ),
                )

                self.run_docker(
                    [
                        "run",
                        "--detach",
                        "--name",
                        frontend,
                        "--network",
                        f"container:{hub}",
                        *HARDENING,
                        *environment_arguments(
                            {
                                "API_URL": "http://localhost:8080",
                                "PUBLIC_ORIGIN": app_url.rstrip("/"),
                                "HUB_ISSUER": hub_url,
                                "HUB_CLIENT_SECRET": DEVELOPMENT_CLIENT_SECRET,
                                "AUTH_SECRET": f"{identifier}{identifier}",
                                "LAUNCHER_URL": launcher_url,
                            }
                        ),
                        self.frontend_image,
                    ]
                )
                self.wait_for_container_health(frontend)
                self.run_docker(
                    [
                        "run",
                        "--detach",
                        "--name",
                        launcher,
                        "--network",
                        f"container:{hub}",
                        *HARDENING,
                        *environment_arguments(
                            {
                                "PORT": str(launcher_port),
                                **launcher_settings(
                                    hub_url=hub_url,
                                    launcher_url=launcher_url,
                                    auth_secret=f"{identifier}{identifier}",
                                ),
                            }
                        ),
                        self.launcher_image,
                    ]
                )
                self.wait_for_container_health(launcher)
                self.run_playwright_e2e(frontend_port, backend_port, hub_url)
                self.run_launcher_e2e(launcher_url)
            except Exception:
                for container in (hub, backend, frontend, launcher):
                    self.print_container_logs(container)
                raise
            finally:
                # The others use the hub's network, so they go first.
                for container in (launcher, frontend, backend, hub):
                    self.runner.run(
                        ["docker", "container", "rm", "--force", container],
                        check=False,
                        capture_output=True,
                    )

    @staticmethod
    def create_and_read_account(
        backend_port: int, identifier: str, access_token: str
    ) -> None:
        headers = {
            "Authorization": f"Bearer {access_token}",
            "Content-Type": "application/json",
        }
        create_request = Request(
            f"http://127.0.0.1:{backend_port}/accounts/onboard",
            data=json.dumps(
                {
                    "name": f"Smoke account {identifier}",
                    "type": "Standard",
                    "onboardedBalance": 1,
                }
            ).encode(),
            headers=headers,
            method="POST",
        )
        with urlopen(create_request, timeout=30) as response:
            account = json.load(response)
        with urlopen(
            Request(
                f"http://127.0.0.1:{backend_port}/accounts/with-balances",
                headers=headers,
            ),
            timeout=30,
        ) as response:
            persisted_accounts = json.load(response)["items"]
        persisted_account = next(
            (item for item in persisted_accounts if item["id"] == account["id"]),
            None,
        )
        if persisted_account is None:
            raise RuntimeError("The backend did not return the account it persisted.")
        if persisted_account["name"] != account["name"]:
            raise RuntimeError("The backend did not return the account it persisted.")

    def run_playwright_e2e(
        self, frontend_port: int, backend_port: int, hub_url: str
    ) -> None:
        environment = os.environ.copy()
        environment["E2E_BASE_URL"] = f"http://localhost:{frontend_port}"
        environment["E2E_API_URL"] = f"http://127.0.0.1:{backend_port}"
        environment["E2E_HUB_URL"] = hub_url
        environment["E2E_HUB_CLIENT_SECRET"] = DEVELOPMENT_CLIENT_SECRET
        self.runner.run(
            ["npm", "run", "test:e2e", "--", "--config", "e2e/playwright.config.ts"],
            cwd=self.paths.frontend,
            env=environment,
        )

    def run_launcher_e2e(self, launcher_url: str) -> None:
        environment = os.environ.copy()
        environment["E2E_BASE_URL"] = launcher_url.rstrip("/")
        self.runner.run(
            ["npm", "run", "test:e2e", "--", "--config", "e2e/playwright.config.ts"],
            cwd=RepoPaths(self.paths.root, "hub").frontend,
            env=environment,
        )

    def run_docker(self, arguments: list[str]) -> None:
        self.runner.run(["docker", *arguments])

    def get_published_port(self, container: str, container_port: int) -> int:
        result = self.runner.run(
            ["docker", "port", container, f"{container_port}/tcp"],
            capture_output=True,
        )
        return int(result.stdout.strip().rsplit(":", maxsplit=1)[1])

    @staticmethod
    def get_available_loopback_port() -> int:
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as listener:
            listener.bind(("127.0.0.1", 0))
            return int(listener.getsockname()[1])

    def wait_for_container_health(self, container: str) -> None:
        deadline = time.monotonic() + 60
        while time.monotonic() < deadline:
            result = self.runner.run(
                [
                    "docker",
                    "inspect",
                    "--format",
                    "{{.State.Health.Status}}",
                    container,
                ],
                capture_output=True,
            )
            status = result.stdout.strip()
            if status == "healthy":
                return
            if status == "unhealthy":
                raise RuntimeError(f"Container became unhealthy: {container}")
            time.sleep(1)
        raise RuntimeError(f"Container {container} did not become healthy")

    def print_container_logs(self, container: str) -> None:
        result = self.runner.run(
            ["docker", "logs", container], check=False, capture_output=True
        )
        if result.returncode == 0:
            print(result.stdout)
            print(result.stderr)
