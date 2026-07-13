"""Coordinates value object."""
from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True, slots=True)
class Coordinates:
    """2D coordinates on screen."""

    x: int
    y: int

    def offset(self, dx: int, dy: int) -> Coordinates:
        return Coordinates(self.x + dx, self.y + dy)
