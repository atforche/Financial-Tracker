from __future__ import annotations

import io
import json
import sqlite3
from datetime import UTC, datetime
from email.message import Message
from pathlib import Path
from types import SimpleNamespace
from urllib.error import HTTPError
from urllib.request import Request

import pytest

from orchestrator.operations import container_smoke, debug_restore, migrator
from orchestrator.operations.backup import BackupOperations
from orchestrator.operations.configuration import Configuration, Environment
from orchestrator.operations.deployment import apply_migrations, validate_deploy_request
from orchestrator.operations.instance import resolve_instance_path
from orchestrator.operations.release_manifest import ReleaseManifest
from orchestrator.operations.restic import run_restic


def build_configuration(
    public_origin: str = "https://tracker.example.com",
) -> Configuration:
    return Configuration(
        "tracker",
        "/srv/tracker",
        Environment.PRODUCTION,
        public_origin,
        "client-id",
        "client-secret",
        "auth-secret",
        "backend-image",
        "frontend-image",
        "migrator-image",
    )


def test_configuration_writes_expected_environment_values(tmp_path: Path):
    environment_file = tmp_path / ".env"
    build_configuration("https://tracker.example.com:8443").write_to_file(
        str(environment_file)
    )

    assert environment_file.read_text(encoding="utf-8") == (
        'INSTANCE_NAME="tracker"\n'
        'INSTANCE_DIR="/srv/tracker"\n'
        'ENVIRONMENT="Production"\n'
        'PUBLIC_ORIGIN="https://tracker.example.com:8443"\n'
        'PUBLIC_HOST="tracker.example.com"\n'
        'PUBLIC_PORT="8443"\n'
        'BACKEND_IMAGE="backend-image"\n'
        'FRONTEND_IMAGE="frontend-image"\n'
        'MIGRATOR_IMAGE="migrator-image"\n'
        'CADDY_IMAGE="caddy:2.11.9-alpine@sha256:003a97808e781aa9f7e75cc2f43d34d461099031faf5e20faefb9f61126836f0"\n'
        'GOOGLE_CLIENT_ID="client-id"\n'
        'GOOGLE_CLIENT_SECRET="client-secret"\n'
        'AUTH_SECRET="auth-secret"\n'
        'AUTH_MODE="google"\n'
    )


@pytest.mark.parametrize(
    "origin", ["http://tracker.example.com", "https:///missing-host"]
)
def test_configuration_requires_https_public_origin(origin: str):
    with pytest.raises(ValueError, match="PUBLIC_ORIGIN must be an HTTPS origin"):
        build_configuration(origin).get_public_host()


def test_configuration_builds_bootstrap_values_from_environment(monkeypatch):
    monkeypatch.setenv("INSTANCE_NAME", "tracker")
    monkeypatch.setenv("PUBLIC_ORIGIN", "https://tracker.example.com")
    monkeypatch.setenv("GOOGLE_CLIENT_ID", "client-id")
    monkeypatch.setenv("GOOGLE_CLIENT_SECRET", "client-secret")
    monkeypatch.delenv("ENVIRONMENT", raising=False)
    monkeypatch.delenv("AUTH_SECRET", raising=False)
    monkeypatch.setattr(
        "orchestrator.operations.configuration.secrets.token_urlsafe",
        lambda _length: "generated-auth-secret",
    )

    configuration = Configuration.build_from_environment(
        "/srv/tracker", "backend", "frontend", "migrator"
    )

    assert configuration.environment is Environment.PRODUCTION
    assert configuration.auth_secret == "generated-auth-secret"


def test_migrator_uses_hardened_container_contract(tmp_path: Path):
    captured: dict[str, object] = {}

    class RecordingRunner:
        def run(self, command: list[str], **kwargs):
            captured["command"] = command
            captured["kwargs"] = kwargs

    migrator_runner = RecordingRunner()

    migrator.run_migrator(
        "registry.example/migrator@sha256:abc", tmp_path, runner=migrator_runner
    )

    assert captured["command"] == [
        "docker",
        "run",
        "--rm",
        "--read-only",
        "--tmpfs",
        "/tmp",
        "--cap-drop",
        "ALL",
        "--security-opt",
        "no-new-privileges:true",
        "--volume",
        f"{tmp_path.resolve()}:/data",
        "--env",
        "DATABASE_PATH=/data/database.db",
        "registry.example/migrator@sha256:abc",
    ]
    assert captured["kwargs"] == {}


def test_container_smoke_database_is_migrated_twice(monkeypatch, tmp_path: Path):
    calls: list[tuple[str, Path]] = []

    def fake_run_migrator(image, data_directory, environment=None, **_kwargs):
        assert environment is None
        calls.append((image, data_directory))

    monkeypatch.setattr(container_smoke, "run_migrator", fake_run_migrator)
    container_smoke.prepare_smoke_test_database(tmp_path, "migrator-image")

    # The second run proves the migrator is idempotent.
    assert calls == [("migrator-image", tmp_path), ("migrator-image", tmp_path)]


def test_container_smoke_reads_created_account_from_current_list_endpoint(monkeypatch):
    requests: list[Request] = []

    def fake_urlopen(request, timeout: int):
        assert timeout == 30
        requests.append(request)
        if request.get_method() == "POST":
            return io.BytesIO(b'{"id":"account-id","name":"Smoke account abc"}')
        return io.BytesIO(
            b'{"items":[{"id":"account-id","name":"Smoke account abc"}],"totalCount":1}'
        )

    monkeypatch.setattr("orchestrator.operations.container_smoke.urlopen", fake_urlopen)

    container_smoke.ContainerSmokeTest.create_and_read_account(49152, "abc", "token")

    assert [request.get_method() for request in requests] == ["POST", "GET"]
    assert requests[0].get_header("Authorization") == "Bearer token"
    assert requests[1].full_url.endswith("/accounts/with-balances")


def test_release_manifest_rejects_mutable_images(tmp_path: Path):
    manifest_path = tmp_path / "release-manifest.json"
    digest = "a" * 64
    manifest_path.write_text(
        json.dumps(
            {
                "commit": "abc123",
                "backendImage": f"ghcr.io/example/backend@sha256:{digest}",
                "frontendImage": "ghcr.io/example/frontend:latest",
                "migratorImage": f"ghcr.io/example/migrator@sha256:{digest}",
            }
        ),
        encoding="utf-8",
    )

    with pytest.raises(ValueError, match="immutable sha256"):
        ReleaseManifest.read(manifest_path)


def test_release_manifest_rejects_images_outside_registry(tmp_path: Path):
    manifest_path = tmp_path / "release-manifest.json"
    digest = "a" * 64
    manifest_path.write_text(
        json.dumps(
            {
                "commit": "abc123",
                "backendImage": f"financial-tracker-backend@sha256:{digest}",
                "frontendImage": f"ghcr.io/example/frontend@sha256:{digest}",
                "migratorImage": f"ghcr.io/example/migrator@sha256:{digest}",
            }
        ),
        encoding="utf-8",
    )

    with pytest.raises(ValueError, match="in ghcr.io"):
        ReleaseManifest.read(manifest_path)


def test_apply_migrations_passes_bootstrap_email(monkeypatch, tmp_path: Path):
    instance_path = tmp_path / "instance"
    database_path = instance_path / "data" / "database.db"
    database_path.parent.mkdir(parents=True)
    database_path.touch()
    captured: dict[str, object] = {}

    def fake_run_migrator(image, data_directory, environment):
        captured["image"] = image
        captured["data_directory"] = data_directory
        captured["environment"] = environment

    monkeypatch.setattr(
        "orchestrator.operations.deployment.run_migrator", fake_run_migrator
    )
    configuration = SimpleNamespace(
        path=str(instance_path),
        migrator_image="registry.example/migrator@sha256:abc",
        get_database_file_path=lambda: str(database_path),
    )

    apply_migrations(configuration, "owner@example.com")

    assert captured["image"] == "registry.example/migrator@sha256:abc"
    assert captured["environment"] == {"BOOTSTRAP_ADMIN_EMAIL": "owner@example.com"}


def test_deploy_validation_accepts_missing_instance_path(tmp_path: Path):
    release_directory = tmp_path / "release"
    release_directory.mkdir()
    manifest_path = release_directory / "release-manifest.json"
    manifest_path.touch()
    (release_directory / "compose.yaml").touch()
    (release_directory / "Caddyfile").touch()

    validate_deploy_request(str(tmp_path / "instance"), str(manifest_path))


def test_instance_path_validation_rejects_the_runner_workspace(
    monkeypatch, tmp_path: Path
):
    monkeypatch.setenv("GITHUB_WORKSPACE", str(tmp_path))

    with pytest.raises(ValueError, match="outside the runner workspace"):
        resolve_instance_path(str(tmp_path / "instance"))


def test_backup_restoration_uses_hardened_runtime_and_refuses_unsigned_requests(
    monkeypatch, tmp_path: Path
):
    commands: list[list[str]] = []
    requested: list[str] = []

    class RecordingRunner:
        def run(self, command: list[str], **_kwargs):
            commands.append(command)
            return SimpleNamespace(stdout="127.0.0.1:49152\n", returncode=0)

    def fake_urlopen(url, timeout: int):
        assert timeout == 30
        requested.append(url)
        raise HTTPError(url, 401, "Unauthorized", Message(), None)

    monkeypatch.setattr("orchestrator.operations.backup.urlopen", fake_urlopen)
    monkeypatch.setattr(BackupOperations, "get_published_port", lambda *_args: 49152)
    monkeypatch.setattr(BackupOperations, "wait_for_url", lambda *_args: None)
    operations = BackupOperations.__new__(BackupOperations)
    operations.runner = RecordingRunner()

    operations.verify_restored_backend(
        SimpleNamespace(backend_image="backend-image"), tmp_path
    )

    assert "--read-only" in commands[0]
    assert "--cap-drop" in commands[0]
    assert "no-new-privileges:true" in commands[0]
    assert commands[0][-1] == "backend-image"
    assert commands[-1][:4] == ["docker", "container", "rm", "--force"]
    assert requested == ["http://127.0.0.1:49152/locations"]


def test_backup_restoration_fails_when_an_unsigned_request_is_answered(
    monkeypatch, tmp_path: Path
):
    class RecordingRunner:
        def run(self, command: list[str], **_kwargs):
            return SimpleNamespace(stdout="", returncode=0)

    monkeypatch.setattr(
        "orchestrator.operations.backup.urlopen", lambda *_args, **_kwargs: io.BytesIO()
    )
    monkeypatch.setattr(BackupOperations, "get_published_port", lambda *_args: 49152)
    monkeypatch.setattr(BackupOperations, "wait_for_url", lambda *_args: None)
    operations = BackupOperations.__new__(BackupOperations)
    operations.runner = RecordingRunner()

    with pytest.raises(RuntimeError, match="carried no token"):
        operations.verify_restored_backend(
            SimpleNamespace(backend_image="backend-image"), tmp_path
        )


def test_restic_password_is_not_put_in_command_arguments(monkeypatch, tmp_path: Path):
    captured: dict[str, object] = {}

    class RecordingRunner:
        def run(self, command, **kwargs):
            captured["command"] = command
            captured["environment"] = kwargs["env"]

    monkeypatch.setenv("AWS_ACCESS_KEY_ID", "should-not-be-forwarded")
    run_restic(
        ["check"],
        repository=tmp_path,
        password="restic-secret",
        pass_aws_credentials=False,
        image="restic-image",
        runner=RecordingRunner(),
    )

    command = captured["command"]
    assert "restic-secret" not in command
    assert "AWS_ACCESS_KEY_ID" not in command
    assert captured["environment"] == {"RESTIC_PASSWORD": "restic-secret"}


def test_debug_restore_stages_migrates_and_replaces_database(
    monkeypatch, tmp_path: Path
):
    debug_data = tmp_path / "debug" / "data"
    debug_data.mkdir(parents=True)
    debug_environment = debug_data.parent / ".env"
    debug_environment.write_text("API_URL=http://localhost:8081\n", encoding="utf-8")
    database_path = debug_data / "database.db"
    database_path.write_text("previous database", encoding="utf-8")
    repository = tmp_path / "repository"
    repository.mkdir()
    (repository / "config").touch()
    paths = type(
        "Paths",
        (),
        {
            "debug_data": debug_data,
            "debug_environment": debug_environment,
            "debug_database": database_path,
        },
    )()
    operations = debug_restore.DebugRestoreOperations.__new__(
        debug_restore.DebugRestoreOperations
    )
    operations.paths = paths
    operations.repository = str(repository)
    operations.s3_uri = None
    operations.aws_profile = None
    operations.snapshot = "selected-snapshot"
    operations.restic_image = "restic-image"
    operations.migrator_image = "migrator-image"
    operations.runner = object()
    monkeypatch.setattr(operations, "get_restic_password", lambda: "restic-secret")

    restic_calls = []

    def fake_run_restic(arguments, **kwargs):
        restic_calls.append(arguments)
        if arguments[0] == "restore":
            restore_directory = kwargs["volumes"][0][0]
            restored_database = restore_directory / "snapshot" / "database.db"
            restored_database.parent.mkdir()
            with sqlite3.connect(restored_database) as connection:
                connection.execute(
                    "CREATE TABLE __EFMigrationsHistory (MigrationId TEXT NOT NULL)"
                )

    monkeypatch.setattr(debug_restore, "run_restic", fake_run_restic)
    monkeypatch.setattr(debug_restore, "run_migrator", lambda *args, **kwargs: None)

    operations.validate()
    operations.restore()

    assert database_path.is_file()
    assert database_path.read_bytes() != b"previous database"
    assert list(debug_data.glob("database.db.before-restore-*.bak"))
    assert restic_calls[1][:2] == ["restore", "selected-snapshot"]


def test_debug_restore_lists_snapshots_newest_first(monkeypatch, tmp_path: Path):
    operations = debug_restore.DebugRestoreOperations.__new__(
        debug_restore.DebugRestoreOperations
    )
    operations.restic_image = "restic-image"
    operations.runner = object()
    listing = json.dumps(
        [
            {
                "id": "older-full-id",
                "short_id": "older-id",
                "time": "2026-08-01T04:00:00Z",
                "hostname": "production",
                "paths": ["/snapshot/database.db"],
            },
            {
                "id": "newer-full-id",
                "short_id": "newer-id",
                "time": "2026-09-01T04:00:00Z",
                "hostname": "production",
                "paths": ["/snapshot/database.db"],
            },
        ]
    )
    monkeypatch.setattr(
        debug_restore,
        "run_restic",
        lambda *args, **kwargs: SimpleNamespace(stdout=listing),
    )

    snapshots = operations.list_snapshots(tmp_path, "restic-secret")

    assert [snapshot.snapshot_id for snapshot in snapshots] == [
        "newer-full-id",
        "older-full-id",
    ]


def test_debug_restore_selects_snapshot_by_number(monkeypatch):
    snapshots = [
        debug_restore.ResticSnapshot(
            "september-full-id",
            "sept-id",
            "2026-09-01T04:00:00Z",
            "production",
            ("/snapshot/database.db",),
        ),
        debug_restore.ResticSnapshot(
            "august-full-id",
            "aug-id",
            "2026-08-01T04:00:00Z",
            "production",
            ("/snapshot/database.db",),
        ),
    ]
    responses = iter(["not-a-number", "2"])
    monkeypatch.setattr(debug_restore.sys.stdin, "isatty", lambda: True)
    monkeypatch.setattr("builtins.input", lambda _prompt: next(responses))

    assert (
        debug_restore.DebugRestoreOperations.select_snapshot(snapshots)
        == "august-full-id"
    )


def test_debug_restore_formats_snapshot_time_for_display():
    assert debug_restore.ResticSnapshot.format_time(
        datetime(2026, 9, 1, 4, 5, tzinfo=UTC)
    ) == ("September 1, 2026 at 4:05 AM UTC")
