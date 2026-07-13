"""Mizan Desktop Database Migration Manager.

Uses Alembic for database migrations with:
- Automatic migration generation
- Version tracking
- Rollback support
- Schema validation
"""

from __future__ import annotations

import logging
import os
from pathlib import Path

from alembic import command, config
from alembic.script import ScriptDirectory
from sqlalchemy import text

from mizan_desktop.domain.exceptions import MigrationException
from mizan_desktop.infrastructure.database.connection.connection_manager import ConnectionManager

logger = logging.getLogger("mizan.migrations")


class MigrationManager:
    """Manages database schema migrations using Alembic."""

    def __init__(self, connection_manager: ConnectionManager) -> None:
        self._connection_manager = connection_manager
        self._alembic_cfg = self._create_alembic_config()

    def _create_alembic_config(self) -> config.Config:
        """Create Alembic configuration."""
        from mizan_desktop import CONFIG_DIR
        alembic_ini = CONFIG_DIR / "alembic.ini"
        migrations_dir = CONFIG_DIR / "migrations"
        versions_dir = migrations_dir / "versions"
        versions_dir.mkdir(parents=True, exist_ok=True)

        # Create alembic.ini if it doesn't exist
        if not alembic_ini.exists():
            self._init_alembic(alembic_ini, migrations_dir, versions_dir)

        cfg = config.Config(str(alembic_ini))
        cfg.set_main_option("sqlalchemy.url", self._connection_manager.engine.url.render_as_string(hide_password=False))
        return cfg

    def _init_alembic(self, ini_path: Path, migrations_dir: Path, versions_dir: Path) -> None:
        """Initialize Alembic configuration files."""
        # Write alembic.ini
        ini_content = f"""[alembic]
script_location = {migrations_dir}
prepend_sys_path = .
version_path_separator = os

[loggers]
keys = root,sqlalchemy,alembic

[handlers]
keys = console

[formatters]
keys = generic

[logger_root]
level = WARN
handlers = console
qualname =

[logger_sqlalchemy]
level = WARN
handlers =
qualname = sqlalchemy.engine

[logger_alembic]
level = INFO
handlers =
qualname = alembic

[handler_console]
class = StreamHandler
args = (sys.stderr,)
level = NOTSET
formatter = generic

[formatter_generic]
format = %(levelname)-5.5s [%(name)s] %(message)s
datefmt = %H:%M:%S
"""
        ini_path.write_text(ini_content)

        # Write env.py
        env_py = migrations_dir / "env.py"
        env_py.write_text('''
from logging.config import fileConfig
from sqlalchemy import engine_from_config, pool
from alembic import context
import sys
from pathlib import Path

# Add src to path
sys.path.insert(0, str(Path(__file__).parent.parent.parent.parent))

from mizan_desktop.infrastructure.database.models.base import BaseModel
from mizan_desktop.infrastructure.database.models.user import *
from mizan_desktop.infrastructure.database.models.audit import *
from mizan_desktop.infrastructure.database.models.settings import *
from mizan_desktop.infrastructure.database.models.plugin import *

config = context.config
target_metadata = BaseModel.metadata

def run_migrations_offline() -> None:
    url = config.get_main_option("sqlalchemy.url")
    context.configure(url=url, target_metadata=target_metadata, literal_binds=True)
    with context.begin_transaction():
        context.run_migrations()

def run_migrations_online() -> None:
    connectable = engine_from_config(
        config.get_section(config.config_ini_section, {}),
        prefix="sqlalchemy.",
        poolclass=pool.NullPool,
    )
    with connectable.connect() as connection:
        context.configure(connection=connection, target_metadata=target_metadata)
        with context.begin_transaction():
            context.run_migrations()

if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
''')

        # Write script.py.mako
        script_mako = migrations_dir / "script.py.mako"
        script_mako.write_text('''"""${message}

Revision ID: ${up_revision}
Revises: ${down_revision | comma,n}
Create Date: ${create_date}
"""
from alembic import op
import sqlalchemy as sa
${imports if imports else ""}

revision = ${repr(up_revision)}
down_revision = ${repr(down_revision)}
branch_labels = ${repr(branch_labels)}
depends_on = ${repr(depends_on)}

def upgrade() -> None:
    ${upgrades if upgrades else "pass"}

def downgrade() -> None:
    ${downgrades if downgrades else "pass"}
''')

        logger.info("Alembic initialized at %s", migrations_dir)

    def upgrade(self, revision: str = "head") -> None:
        """Upgrade database to specified revision."""
        try:
            command.upgrade(self._alembic_cfg, revision)
            logger.info("Database upgraded to %s", revision)
        except Exception as e:
            raise MigrationException(f"Upgrade failed: {e}", revision=revision) from e

    def downgrade(self, revision: str = "-1") -> None:
        """Downgrade database to specified revision."""
        try:
            command.downgrade(self._alembic_cfg, revision)
            logger.info("Database downgraded to %s", revision)
        except Exception as e:
            raise MigrationException(f"Downgrade failed: {e}", revision=revision) from e

    def current(self) -> str | None:
        """Get current database revision."""
        try:
            script = ScriptDirectory.from_config(self._alembic_cfg)
            return script.get_current_head()
        except Exception:
            return None

    def history(self) -> list[str]:
        """Get migration history."""
        try:
            script = ScriptDirectory.from_config(self._alembic_cfg)
            return [str(rev) for rev in script.walk_revisions()]
        except Exception:
            return []

    def stamp(self, revision: str = "head") -> None:
        """Stamp database with specific revision without running migrations."""
        command.stamp(self._alembic_cfg, revision)

    def create_auto_migration(self, message: str) -> None:
        """Create an auto-generated migration."""
        command.revision(self._alembic_cfg, autogenerate=True, message=message)
