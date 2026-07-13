"""Application path value object."""
from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path


@dataclass(frozen=True, slots=True)
class ApplicationPath:
    """Path to an application executable."""

    path: str

    def __post_init__(self) -> None:
        if not self.path:
            raise ValueError("Path cannot be empty")

    def exists(self) -> bool:
        return os.path.exists(self.path)

    def as_path(self) -> Path:
        return Path(self.path)
