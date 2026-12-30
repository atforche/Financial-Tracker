"""The apps in the repository, and which kinds of commands each one has."""

from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class App:
    """One app under ``apps/``, named by its folder."""

    name: str
    description: str
    backend: bool = True
    frontend: bool = True
    debug: bool = True


APPS: tuple[App, ...] = (
    App("finance", "Build, test, and run the Financial Tracker"),
    App(
        "hub",
        "Build and test the hub's identity service",
        frontend=False,
        debug=False,
    ),
)
