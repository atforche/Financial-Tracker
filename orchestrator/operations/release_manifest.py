"""Release manifest model and validation."""

from __future__ import annotations

import json
import re
from dataclasses import dataclass
from pathlib import Path

from .configuration import Images

IMAGE_DIGEST_PATTERN = re.compile(r"^ghcr\.io/.+@sha256:[0-9a-f]{64}$")

#: Each image's key in the manifest.
IMAGE_KEYS = {
    "backend": "backendImage",
    "frontend": "frontendImage",
    "migrator": "migratorImage",
    "hub": "hubImage",
    "hub_migrator": "hubMigratorImage",
    "launcher": "launcherImage",
}


@dataclass(frozen=True)
class ReleaseManifest:
    """Immutable container image references belonging to one release."""

    commit: str
    images: Images

    @classmethod
    def read(cls, path: Path) -> ReleaseManifest:
        with path.open("r", encoding="utf-8") as file:
            value = json.load(file)
        if not isinstance(value, dict):
            raise ValueError("Release manifest must contain a JSON object")
        if set(value) != {"commit", *IMAGE_KEYS.values()}:
            raise ValueError(
                "Release manifest must contain only commit and the suite's image references: "
                + ", ".join(IMAGE_KEYS.values())
            )
        commit = value["commit"]
        if not isinstance(commit, str) or not commit.strip():
            raise ValueError("Release manifest commit must not be empty")
        references = {field: value[key] for field, key in IMAGE_KEYS.items()}
        if not all(
            isinstance(image, str) and IMAGE_DIGEST_PATTERN.fullmatch(image)
            for image in references.values()
        ):
            raise ValueError(
                "Release manifest images must be immutable sha256 digest references in ghcr.io"
            )
        return cls(commit, Images(**references))
