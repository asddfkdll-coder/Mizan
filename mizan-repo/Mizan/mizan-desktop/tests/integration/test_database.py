"""Integration tests for the database layer."""

from __future__ import annotations

import pytest
from sqlalchemy import text

from mizan_desktop.infrastructure.config.config_service import ConfigService
from mizan_desktop.infrastructure.database.connection.connection_manager import ConnectionManager
from mizan_desktop.infrastructure.database.models.base import BaseModel as Base
from mizan_desktop.infrastructure.database.models.user import User
from mizan_desktop.infrastructure.database.repositories.base import UnitOfWork
from mizan_desktop.infrastructure.database.repositories.user_repository import UserRepository


class TestDatabaseConnection:
    def test_sqlite_connection(self, temp_dir) -> None:
        """Test SQLite connection initialization."""
        config = ConfigService(config_dir=temp_dir)
        config.config.database.db_type = "sqlite"
        config.config.database.database = ":memory:"

        conn_mgr = ConnectionManager(config)
        conn_mgr.initialize()

        assert conn_mgr.db_type == "sqlite"
        assert conn_mgr.engine is not None
        conn_mgr.close()

    def test_health_check(self, temp_dir) -> None:
        """Test database health check."""
        config = ConfigService(config_dir=temp_dir)
        config.config.database.db_type = "sqlite"
        config.config.database.database = ":memory:"

        conn_mgr = ConnectionManager(config)
        conn_mgr.initialize()

        health = conn_mgr.health_check()
        assert health["connected"] is True
        assert health["type"] == "sqlite"
        conn_mgr.close()

    def test_create_tables(self, temp_dir) -> None:
        """Test table creation."""
        config = ConfigService(config_dir=temp_dir)
        config.config.database.db_type = "sqlite"
        config.config.database.database = ":memory:"

        conn_mgr = ConnectionManager(config)
        conn_mgr.initialize()
        conn_mgr.create_tables()

        # Verify users table exists
        assert conn_mgr.table_exists("users")
        conn_mgr.close()

    def test_session_scope(self, temp_dir) -> None:
        """Test session scope with auto-commit."""
        config = ConfigService(config_dir=temp_dir)
        config.config.database.db_type = "sqlite"
        config.config.database.database = ":memory:"

        conn_mgr = ConnectionManager(config)
        conn_mgr.initialize()
        conn_mgr.create_tables()

        with UnitOfWork(conn_mgr.get_session()) as uow:
            user = User(username="test", password_hash="hash")
            uow.session.add(user)

        # Verify user was committed
        with UnitOfWork(conn_mgr.get_session()) as uow:
            repo = UserRepository(uow.session)
            found = repo.get_by_username("test")
            assert found is not None

        conn_mgr.close()

    def test_session_rollback_on_error(self, temp_dir) -> None:
        """Test that session rolls back on error."""
        config = ConfigService(config_dir=temp_dir)
        config.config.database.db_type = "sqlite"
        config.config.database.database = ":memory:"

        conn_mgr = ConnectionManager(config)
        conn_mgr.initialize()
        conn_mgr.create_tables()

        try:
            with UnitOfWork(conn_mgr.get_session()) as uow:
                user = User(username="rollback_test", password_hash="hash")
                uow.session.add(user)
                raise ValueError("Force rollback")
        except ValueError:
            pass

        # Verify user was NOT committed
        with UnitOfWork(conn_mgr.get_session()) as uow:
            repo = UserRepository(uow.session)
            found = repo.get_by_username("rollback_test")
            assert found is None

        conn_mgr.close()


class TestUserRepository:
    def test_user_crud(self, temp_dir) -> None:
        """Test user repository CRUD operations."""
        config = ConfigService(config_dir=temp_dir)
        config.config.database.db_type = "sqlite"
        config.config.database.database = ":memory:"

        conn_mgr = ConnectionManager(config)
        conn_mgr.initialize()
        conn_mgr.create_tables()

        with UnitOfWork(conn_mgr.get_session()) as uow:
            repo = UserRepository(uow.session)

            # Create
            user = User(username="crud_test", password_hash="hash")
            repo.add(user)

            # Read
            found = repo.get_by_username("crud_test")
            assert found is not None
            assert found.username == "crud_test"

            # Count
            count = repo.count()
            assert count == 1

        conn_mgr.close()

    def test_search_users(self, temp_dir) -> None:
        """Test user search functionality."""
        config = ConfigService(config_dir=temp_dir)
        config.config.database.db_type = "sqlite"
        config.config.database.database = ":memory:"

        conn_mgr = ConnectionManager(config)
        conn_mgr.initialize()
        conn_mgr.create_tables()

        with UnitOfWork(conn_mgr.get_session()) as uow:
            repo = UserRepository(uow.session)
            repo.add(User(username="search_user", password_hash="hash", display_name="Search Test"))
            repo.add(User(username="another_user", password_hash="hash"))

            results = repo.search_users("search")
            assert len(results) == 1
            assert results[0].username == "search_user"

        conn_mgr.close()

    def test_active_users(self, temp_dir) -> None:
        """Test filtering active users."""
        config = ConfigService(config_dir=temp_dir)
        config.config.database.db_type = "sqlite"
        config.config.database.database = ":memory:"

        conn_mgr = ConnectionManager(config)
        conn_mgr.initialize()
        conn_mgr.create_tables()

        with UnitOfWork(conn_mgr.get_session()) as uow:
            repo = UserRepository(uow.session)
            repo.add(User(username="active_user", password_hash="hash", is_active=True))
            repo.add(User(username="inactive_user", password_hash="hash", is_active=False))

            active = repo.get_active_users()
            assert len(active) == 1
            assert active[0].username == "active_user"

        conn_mgr.close()
