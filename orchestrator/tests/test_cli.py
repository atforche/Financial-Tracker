from orchestrator.cli import build_parser


def test_cli_registers_leaf_commands():
    parser = build_parser()

    stack_up = parser.parse_args(["finance", "debug", "stack-up"])
    assert stack_up.handler is not None
    assert stack_up.app == "finance"
    assert (
        parser.parse_args(
            [
                "finance",
                "debug",
                "restore",
                "--repository",
                "/tmp/repository",
                "--snapshot",
                "abc123",
            ]
        ).snapshot
        == "abc123"
    )
    assert (
        parser.parse_args(
            ["finance", "debug", "restore", "--repository", "/tmp/repository"]
        ).repository
        == "/tmp/repository"
    )
    assert (
        parser.parse_args(["finance", "backend", "create-migration", "initial"]).name
        == "initial"
    )
    assert (
        parser.parse_args(["env", "validate", "--profile", "debug"]).profile == "debug"
    )
