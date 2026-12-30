"""Shared frontend command helpers."""

from pathlib import Path

from ..core.context import Context


def npm(context: Context, arguments: list[str], cwd: Path | None = None) -> int:
    return context.runner.run(
        ["npm", *arguments], cwd=cwd or context.paths.frontend
    ).returncode


def shared_packages(context: Context) -> list[Path]:
    """Shared TypeScript packages, which are linted and type-checked on their own."""
    return sorted(
        path.parent for path in context.paths.packages.glob("*/tsconfig.json")
    )
