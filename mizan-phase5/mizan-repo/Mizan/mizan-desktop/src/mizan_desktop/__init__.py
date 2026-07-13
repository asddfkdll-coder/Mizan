"""Mizan Desktop Core Platform - Enterprise AI Desktop Application.

Phase 4: Desktop Core Platform & Enterprise Infrastructure.

This module provides the enterprise-grade desktop application infrastructure
for the Mizan Autonomous AI Accountant Platform. It is built as a separate
module (`mizan-desktop/`) alongside the existing webapp (`app/`).

Architecture:
    - Clean Architecture with DDD
    - Layered Architecture (Presentation, Application, Domain, Infrastructure)
    - Modular Architecture with Plugin Support
    - Dependency Injection throughout
    - Offline-First with TiDB/MySQL sync capability
"""

__version__ = "4.0.0"
__phase__ = "Phase 4"
__title__ = "Mizan Desktop"

import sys
import platform

# ─── Platform Validation ───────────────────────────────────────
PLATFORM = platform.system().lower()
SUPPORTED_PLATFORMS = ["windows", "linux", "darwin"]

if PLATFORM not in SUPPORTED_PLATFORMS:
    raise RuntimeError(
        f"Unsupported platform: {platform.system()}. "
        f"Supported platforms: {', '.join(SUPPORTED_PLATFORMS)}"
    )

# ─── Python Version Validation ──────────────────────────────────
if sys.version_info < (3, 12):
    raise RuntimeError(
        f"Python {sys.version_info.major}.{sys.version_info.minor} is not supported. "
        "Mizan Desktop requires Python 3.12 or higher."
    )

# ─── Package Metadata ───────────────────────────────────────────
APP_NAME = "Mizan"
APP_DISPLAY_NAME = "Mizan Desktop"
APP_DESCRIPTION = "Enterprise AI Desktop Accounting Platform"
APP_COPYRIGHT = "2026 Mizan Engineering Team"
APP_COMPANY = "Mizan Technologies"

# ─── Directory Constants ────────────────────────────────────────
from pathlib import Path

# Runtime directories (set at bootstrap)
APP_DIR: Path | None = None
CONFIG_DIR: Path | None = None
DATA_DIR: Path | None = None
LOG_DIR: Path | None = None
CACHE_DIR: Path | None = None
PLUGIN_DIR: Path | None = None
TEMP_DIR: Path | None = None


def get_version() -> str:
    """Return the full version string."""
    return f"{__title__} v{__version__} ({__phase__})"


def get_platform_info() -> dict:
    """Return platform information dictionary."""
    return {
        "platform": platform.system(),
        "platform_version": platform.version(),
        "platform_release": platform.release(),
        "architecture": platform.machine(),
        "processor": platform.processor(),
        "python_version": platform.python_version(),
        "python_implementation": platform.python_implementation(),
    }
