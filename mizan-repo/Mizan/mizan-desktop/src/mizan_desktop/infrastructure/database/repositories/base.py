"""Mizan Desktop Repository Pattern.

Implements the Repository pattern with:
- Generic base repository with CRUD operations
- Unit of Work pattern for transaction management
- Specification pattern for query building
"""

from __future__ import annotations

import logging
from abc import ABC, abstractmethod
from typing import Any, Generic, TypeVar

from sqlalchemy import select, update, delete, func
from sqlalchemy.orm import Session

from mizan_desktop.domain.exceptions import EntityNotFoundException

logger = logging.getLogger("mizan.repository")

T = TypeVar("T")


class IRepository(Generic[T], ABC):
    """Repository interface defining the contract for all repositories."""

    @abstractmethod
    def get_by_id(self, entity_id: str) -> T:
        """Get entity by ID."""

    @abstractmethod
    def get_all(self, *, skip: int = 0, limit: int = 100) -> list[T]:
        """Get all entities with pagination."""

    @abstractmethod
    def add(self, entity: T) -> T:
        """Add a new entity."""

    @abstractmethod
    def update(self, entity: T) -> T:
        """Update an existing entity."""

    @abstractmethod
    def delete(self, entity_id: str) -> None:
        """Delete an entity by ID."""

    @abstractmethod
    def count(self) -> int:
        """Count all entities."""


class BaseRepository(IRepository[T], ABC):
    """Generic SQLAlchemy repository implementation."""

    def __init__(self, session: Session) -> None:
        self._session = session

    @property
    @abstractmethod
    def _model_class(self) -> type[T]:
        """Return the SQLAlchemy model class."""

    def get_by_id(self, entity_id: str) -> T:
        """Get entity by primary key."""
        result = self._session.get(self._model_class, entity_id)
        if result is None:
            raise EntityNotFoundException(self._model_class.__name__, entity_id)
        return result

    def get_all(self, *, skip: int = 0, limit: int = 100) -> list[T]:
        """Get paginated list of entities."""
        stmt = select(self._model_class).offset(skip).limit(limit)
        return list(self._session.scalars(stmt))

    def add(self, entity: T) -> T:
        """Add a new entity."""
        self._session.add(entity)
        self._session.flush()
        return entity

    def update(self, entity: T) -> T:
        """Update an existing entity."""
        self._session.merge(entity)
        self._session.flush()
        return entity

    def delete(self, entity_id: str) -> None:
        """Delete entity by ID."""
        entity = self.get_by_id(entity_id)
        self._session.delete(entity)

    def soft_delete(self, entity_id: str) -> None:
        """Soft delete entity by ID."""
        entity = self.get_by_id(entity_id)
        if hasattr(entity, "soft_delete"):
            entity.soft_delete()
        self._session.flush()

    def count(self) -> int:
        """Count entities."""
        stmt = select(func.count()).select_from(self._model_class)
        return self._session.scalar(stmt) or 0

    def exists(self, entity_id: str) -> bool:
        """Check if entity exists."""
        stmt = select(self._model_class).where(self._model_class.id == entity_id)
        return self._session.scalar(stmt) is not None


# ═══════════════════════════════════════════════════════════════
# UNIT OF WORK
# ═══════════════════════════════════════════════════════════════

class UnitOfWork:
    """Unit of Work pattern for transaction management.

    Ensures all database operations within a scope are committed
    or rolled back together.

    Usage:
        with UnitOfWork(session) as uow:
            uow.users.add(user)
            uow.roles.add(role)
            # Automatic commit on exit, rollback on exception
    """

    def __init__(self, session: Session) -> None:
        self._session = session
        self._committed = False

    @property
    def session(self) -> Session:
        return self._session

    def commit(self) -> None:
        """Commit the current transaction."""
        self._session.commit()
        self._committed = True

    def rollback(self) -> None:
        """Rollback the current transaction."""
        self._session.rollback()
        self._committed = False

    def __enter__(self) -> "UnitOfWork":
        return self

    def __exit__(self, exc_type, exc_val, exc_tb) -> None:
        if exc_type is not None:
            self.rollback()
        elif not self._committed:
            self.commit()
        self._session.close()


# ═══════════════════════════════════════════════════════════════
# SPECIFICATION PATTERN
# ═══════════════════════════════════════════════════════════════

class Specification(ABC):
    """Base class for query specifications."""

    @abstractmethod
    def to_expression(self):
        """Return SQLAlchemy filter expression."""

    def __and__(self, other: "Specification") -> "AndSpecification":
        return AndSpecification(self, other)

    def __or__(self, other: "Specification") -> "OrSpecification":
        return OrSpecification(self, other)

    def __invert__(self) -> "NotSpecification":
        return NotSpecification(self)


class AndSpecification(Specification):
    def __init__(self, left: Specification, right: Specification) -> None:
        self.left = left
        self.right = right

    def to_expression(self):
        return self.left.to_expression() & self.right.to_expression()


class OrSpecification(Specification):
    def __init__(self, left: Specification, right: Specification) -> None:
        self.left = left
        self.right = right

    def to_expression(self):
        return self.left.to_expression() | self.right.to_expression()


class NotSpecification(Specification):
    def __init__(self, spec: Specification) -> None:
        self.spec = spec

    def to_expression(self):
        return ~self.spec.to_expression()
