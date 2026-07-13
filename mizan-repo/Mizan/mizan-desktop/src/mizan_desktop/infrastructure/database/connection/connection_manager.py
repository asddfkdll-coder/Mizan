"""Mizan Desktop Database Connection Manager.

Manages database connections for both online (TiDB/MySQL) and offline (SQLite) modes.
Provides connection pooling, transaction management, and sync capabilities.
"""

from __future__ import annotations

import logging
import threading
from pathlib import Path
from typing import Any, Generator

from sqlalchemy import create_engine, event, text
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session, sessionmaker

from mizan_desktop.domain.events import DatabaseConnected, DatabaseDisconnected, EventBus
from mizan_desktop.domain.exceptions import ConnectionException, DatabaseException
from mizan_desktop.domain.value_objects import DatabaseType

logger = logging.getLogger("mizan.database")


class ConnectionManager:
    """Manages database connections with support for multiple database types."""

    def __init__(self, config_service: Any) -> None:
        self._config = config_service.config.database
        self._config_service = config_service
        self._event_bus: EventBus | None = None
        self._engine: Engine | None = None
        self._session_factory: sessionmaker | None = None
        self._current_mode: str = "offline"
        self._lock = threading.RLock()
        self._initialized = False

    def set_event_bus(self, event_bus: EventBus) -> None:
        self._event_bus = event_bus

    @property
    def engine(self) -> Engine:
        if self._engine is None:
            raise ConnectionException("Database engine not initialized")
        return self._engine

    @property
    def is_online(self) -> bool:
        return self._current_mode == "online"

    @property
    def db_type(self) -> str:
        return self._config.db_type

    def initialize(self) -> None:
        """Initialize the database connection."""
        with self._lock:
            if self._initialized:
                return

            if self._config.db_type == "sqlite":
                self._init_sqlite()
            elif self._config.db_type in ("mysql", "tidb"):
                self._init_mysql()
            else:
                raise ConnectionException(f"Unsupported database type: {self._config.db_type}")

            self._setup_engine_events()
            self._initialized = True
            logger.info("Database connection initialized (%s mode)", self._current_mode)

    def _init_sqlite(self) -> None:
        """Initialize SQLite connection for offline-first mode."""
        db_path = self._config.database
        if db_path == ":memory:":
            connection_string = "sqlite:///:memory:"
        else:
            full_path = Path(db_path)
            if not full_path.is_absolute():
                from mizan_desktop import DATA_DIR
                full_path = DATA_DIR / db_path
                full_path.parent.mkdir(parents=True, exist_ok=True)
            connection_string = f"sqlite:///{full_path}"

        self._engine = create_engine(
            connection_string,
            echo=self._config.echo_queries,
            connect_args={"check_same_thread": False},
            pool_pre_ping=True,
        )
        self._session_factory = sessionmaker(bind=self._engine, expire_on_commit=False)
        self._current_mode = "offline"
        logger.debug("SQLite engine created: %s", connection_string)

    def _init_mysql(self) -> None:
        """Initialize MySQL/TiDB connection for online mode."""
        password = self._config.password or ""
        connection_string = (
            f"mysql+pymysql://{self._config.username}:{password}"
            f"@{self._config.host}:{self._config.port}/{self._config.database}"
        )

        connect_args = {}
        if self._config.ssl_enabled:
            connect_args["ssl"] = {"ssl_verify_cert": True}

        self._engine = create_engine(
            connection_string,
            echo=self._config.echo_queries,
            pool_size=self._config.pool_size,
            max_overflow=self._config.max_overflow,
            pool_pre_ping=True,
            pool_recycle=3600,
            connect_args=connect_args,
        )
        self._session_factory = sessionmaker(bind=self._engine, expire_on_commit=False)
        self._current_mode = "online"
        logger.debug("MySQL engine created: %s@%s", self._config.host, self._config.database)

    def _setup_engine_events(self) -> None:
        """Set up SQLAlchemy engine event listeners."""
        @event.listens_for(self._engine, "connect")
        def on_connect(dbapi_conn, connection_record):
            logger.debug("Database connection established")

        @event.listens_for(self._engine, "close")
        def on_close(dbapi_conn, connection_record):
            logger.debug("Database connection closed")

    # ── Session Management ─────────────────────────────────────

    def get_session(self) -> Session:
        """Get a new database session."""
        if self._session_factory is None:
            raise ConnectionException("Database not initialized")
        return self._session_factory()

    def session_scope(self) -> Generator[Session, None, None]:
        """Provide a transactional scope around a series of operations."""
        session = self.get_session()
        try:
            yield session
            session.commit()
        except Exception:
            session.rollback()
            raise
        finally:
            session.close()

    # ── Schema Management ──────────────────────────────────────

    def create_tables(self) -> None:
        """Create all database tables."""
        from mizan_desktop.infrastructure.database.models.base import BaseModel
        BaseModel.metadata.create_all(self._engine)
        logger.info("Database tables created")

    def drop_tables(self) -> None:
        """Drop all database tables."""
        from mizan_desktop.infrastructure.database.models.base import BaseModel
        BaseModel.metadata.drop_all(self._engine)
        logger.warning("Database tables dropped")

    def table_exists(self, table_name: str) -> bool:
        """Check if a table exists in the database."""
        with self.engine.connect() as conn:
            result = conn.execute(text(
                "SELECT name FROM sqlite_master WHERE type='table' AND name=:name"
                if self.db_type == "sqlite" else
                "SHOW TABLES LIKE :name"
            ), {"name": table_name})
            return result.fetchone() is not None

    # ── Health Check ───────────────────────────────────────────

    def health_check(self) -> dict[str, Any]:
        """Check database health and return status."""
        status = {
            "connected": False,
            "mode": self._current_mode,
            "type": self.db_type,
            "latency_ms": 0,
            "error": None,
        }

        if self._engine is None:
            status["error"] = "Engine not initialized"
            return status

        import time
        start = time.time()
        try:
            with self.engine.connect() as conn:
                conn.execute(text("SELECT 1"))
                status["connected"] = True
                status["latency_ms"] = round((time.time() - start) * 1000, 2)
        except Exception as e:
            status["error"] = str(e)

        return status

    # ── Connection Lifecycle ───────────────────────────────────

    def close(self) -> None:
        """Close all database connections."""
        with self._lock:
            if self._engine:
                self._engine.dispose()
                self._engine = None
                self._session_factory = None
                self._initialized = False

                if self._event_bus:
                    self._event_bus.publish(DatabaseDisconnected(database_type=self.db_type))

                logger.info("Database connections closed")

    def reconnect(self) -> None:
        """Reconnect to the database."""
        self.close()
        self.initialize()

    # ─── Context Manager ────────────────────────────────────────

    def __enter__(self) -> "ConnectionManager":
        self.initialize()
        return self

    def __exit__(self, *args: Any) -> None:
        self.close()
