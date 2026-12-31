"""Execution context shared by command modules."""

from __future__ import annotations

from dataclasses import dataclass, field
from pathlib import Path

from .paths import RepoPaths
from .runner import Runner


@dataclass
class Context:
    """Explicit dependencies available to every command."""

    paths: RepoPaths = field(default_factory=RepoPaths.discover)
    runner: Runner = field(default_factory=Runner)

    @property
    def root(self) -> Path:
        return self.paths.root

    def backend_apps(self) -> list[Context]:
        """Return a context for each app that has a backend, sharing this runner."""

        from .apps import APPS

        return [
            Context(RepoPaths(self.root, app.name), self.runner)
            for app in APPS
            if app.backend
        ]

    def frontend_apps(self) -> list[Context]:
        """Return a context for each app that has a frontend, sharing this runner."""

        from .apps import APPS

        return [
            Context(RepoPaths(self.root, app.name), self.runner)
            for app in APPS
            if app.frontend
        ]
