"""Mizan Desktop Domain Value Objects.

Value objects are immutable, identity-less objects defined entirely
by their attributes. Two value objects with the same values are equal.
"""

from __future__ import annotations

import re
from dataclasses import dataclass, field
from enum import Enum, auto
from typing import Self


# ═══════════════════════════════════════════════════════════════
# ENUMERATIONS
# ═══════════════════════════════════════════════════════════════

class UserStatus(Enum):
    """User account lifecycle states."""
    ACTIVE = auto()
    INACTIVE = auto()
    LOCKED = auto()
    PENDING_ACTIVATION = auto()
    SUSPENDED = auto()


class RoleType(Enum):
    """Built-in role types."""
    SUPER_ADMIN = "super_admin"
    ADMIN = "admin"
    MANAGER = "manager"
    ACCOUNTANT = "accountant"
    USER = "user"
    GUEST = "guest"


class PermissionScope(Enum):
    """Permission scope levels."""
    GLOBAL = auto()    # Applies to all resources
    RESOURCE = auto()  # Applies to specific resource instances
    OWN = auto()       # Applies only to user's own resources


class LogLevel(Enum):
    """Standard log levels."""
    DEBUG = "DEBUG"
    INFO = "INFO"
    WARNING = "WARNING"
    ERROR = "ERROR"
    CRITICAL = "CRITICAL"


class ThemeMode(Enum):
    """Application theme modes."""
    LIGHT = "light"
    DARK = "dark"
    SYSTEM = "system"


class LanguageCode(Enum):
    """Supported language codes."""
    ARABIC = "ar"
    ENGLISH = "en"
    FRENCH = "fr"
    TURKISH = "tr"
    URDU = "ur"


class DatabaseType(Enum):
    """Supported database types."""
    MYSQL = "mysql"
    TIDB = "tidb"
    SQLITE = "sqlite"
    POSTGRESQL = "postgresql"


class PluginStatus(Enum):
    """Plugin lifecycle states."""
    INSTALLED = auto()
    ACTIVE = auto()
    INACTIVE = auto()
    ERROR = auto()
    PENDING_INSTALL = auto()
    PENDING_UNINSTALL = auto()


class AuthMethod(Enum):
    """Supported authentication methods."""
    PASSWORD = "password"
    OAUTH2 = "oauth2"
    API_KEY = "api_key"
    WINDOWS_SSO = "windows_sso"
    LDAP = "ldap"


# ═══════════════════════════════════════════════════════════════
# VALUE OBJECTS
# ═══════════════════════════════════════════════════════════════

@dataclass(frozen=True)
class Money:
    """Money value object with amount and currency.

    Ensures consistent handling of monetary values throughout the app.
    """
    amount: float = 0.0
    currency: str = "SAR"

    def __post_init__(self) -> None:
        if self.amount < 0:
            raise ValueError("Money amount cannot be negative")

    def add(self, other: Money) -> Money:
        if self.currency != other.currency:
            raise ValueError(f"Cannot add {self.currency} and {other.currency}")
        return Money(self.amount + other.amount, self.currency)

    def subtract(self, other: Money) -> Money:
        if self.currency != other.currency:
            raise ValueError(f"Cannot subtract {self.currency} and {other.currency}")
        result = self.amount - other.amount
        return Money(result, self.currency)

    def is_zero(self) -> bool:
        return self.amount == 0

    def __str__(self) -> str:
        return f"{self.amount:,.2f} {self.currency}"


@dataclass(frozen=True)
class EmailAddress:
    """Validated email address value object."""
    value: str

    _EMAIL_REGEX = re.compile(
        r"^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$"
    )

    def __post_init__(self) -> None:
        if not self._EMAIL_REGEX.match(self.value):
            raise ValueError(f"Invalid email address: {self.value}")

    def domain(self) -> str:
        return self.value.split("@")[1]

    def local_part(self) -> str:
        return self.value.split("@")[0]


@dataclass(frozen=True)
class PasswordHash:
    """Password hash value object."""
    hash: str
    algorithm: str = "bcrypt"
    rounds: int = 12

    @classmethod
    def from_plain(cls, plain_password: str, *, algorithm: str = "bcrypt", rounds: int = 12) -> Self:
        import bcrypt
        hashed = bcrypt.hashpw(plain_password.encode(), bcrypt.gensalt(rounds=rounds))
        return cls(hash=hashed.decode(), algorithm=algorithm, rounds=rounds)

    def verify(self, plain_password: str) -> bool:
        import bcrypt
        return bcrypt.checkpw(plain_password.encode(), self.hash.encode())


@dataclass(frozen=True)
class Permission:
    """Permission value object.

    Format: resource:action (e.g., users:read, accounting:write)
    """
    resource: str
    action: str  # read, write, delete, execute, admin
    scope: PermissionScope = PermissionScope.GLOBAL

    def __str__(self) -> str:
        return f"{self.resource}:{self.action}"

    def __post_init__(self) -> None:
        valid_actions = {"read", "write", "delete", "execute", "admin", "all"}
        if self.action not in valid_actions:
            raise ValueError(f"Invalid action: {self.action}. Must be one of {valid_actions}")

    def matches(self, other: Permission) -> bool:
        """Check if this permission encompasses another."""
        if self.resource != other.resource:
            return False
        if self.action == "admin":
            return True
        return self.action == other.action


@dataclass(frozen=True)
class SessionToken:
    """Session token value object."""
    token: str
    expires_at: float  # Unix timestamp
    user_id: str = ""

    @property
    def is_expired(self) -> bool:
        import time
        return time.time() > self.expires_at

    @property
    def time_remaining(self) -> float:
        import time
        remaining = self.expires_at - time.time()
        return max(0, remaining)


@dataclass(frozen=True)
class Version:
    """Semantic version value object."""
    major: int
    minor: int
    patch: int
    prerelease: str | None = None

    def __str__(self) -> str:
        v = f"{self.major}.{self.minor}.{self.patch}"
        if self.prerelease:
            v += f"-{self.prerelease}"
        return v

    def __lt__(self, other: Version) -> bool:
        self_tup = (self.major, self.minor, self.patch)
        other_tup = (other.major, other.minor, other.patch)
        return self_tup < other_tup

    def __le__(self, other: Version) -> bool:
        return self == other or self < other

    def __gt__(self, other: Version) -> bool:
        return not self <= other

    def __ge__(self, other: Version) -> bool:
        return not self < other

    @classmethod
    def parse(cls, version_str: str) -> Self:
        import re
        match = re.match(r"^(\d+)\.(\d+)\.(\d+)(?:-(.+))?", version_str)
        if not match:
            raise ValueError(f"Invalid version string: {version_str}")
        major, minor, patch = int(match.group(1)), int(match.group(2)), int(match.group(3))
        prerelease = match.group(4)
        return cls(major, minor, patch, prerelease)


@dataclass(frozen=True)
class DatabaseConfig:
    """Database connection configuration value object."""
    db_type: DatabaseType
    host: str = "localhost"
    port: int = 3306
    database: str = "mizan"
    username: str = ""
    password: str = ""
    ssl_enabled: bool = True
    connection_timeout: int = 30
    pool_size: int = 10
    max_overflow: int = 20
    echo_queries: bool = False

    def connection_string(self) -> str:
        if self.db_type == DatabaseType.SQLITE:
            return f"sqlite:///{self.database}"
        return (
            f"{self.db_type.value}+pymysql://{self.username}:{self.password}"
            f"@{self.host}:{self.port}/{self.database}"
        )


@dataclass(frozen=True)
class AuditEntry:
    """Single audit log entry value object."""
    action: str
    user_id: str = ""
    resource_type: str = ""
    resource_id: str = ""
    result: str = "success"
    details: str = ""
    ip_address: str | None = None
    timestamp: float = field(default_factory=lambda: __import__("time").time())


@dataclass(frozen=True)
class PluginManifest:
    """Plugin manifest value object defining plugin metadata."""
    plugin_id: str
    name: str
    version: str
    description: str = ""
    author: str = ""
    license: str = "MIT"
    min_platform_version: str = "4.0.0"
    max_platform_version: str = ""
    dependencies: list[str] = field(default_factory=list)
    permissions: list[str] = field(default_factory=list)
    entry_point: str = "main"
    api_version: str = "1.0"
    homepage: str = ""
    icons: dict[str, str] = field(default_factory=dict)

    def __post_init__(self) -> None:
        if not self.plugin_id:
            raise ValueError("plugin_id is required")
        if not re.match(r"^[a-z0-9_]+$", self.plugin_id):
            raise ValueError("plugin_id must be lowercase alphanumeric with underscores")

    @property
    def is_compatible(self) -> bool:
        from mizan_desktop import __version__ as platform_version
        from packaging import version as pv
        try:
            if pv.parse(self.min_platform_version) > pv.parse(platform_version):
                return False
            if self.max_platform_version and pv.parse(self.max_platform_version) < pv.parse(platform_version):
                return False
            return True
        except Exception:
            return False
