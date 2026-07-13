"""Event bus implementation."""
from __future__ import annotations

import asyncio
from abc import ABC, abstractmethod
from collections import defaultdict
from dataclasses import dataclass
from typing import Any, Callable, Coroutine, TypeVar

T = TypeVar("T")

EventHandler = Callable[[Any], Coroutine[Any, Any, None]]


@dataclass(slots=True)
class EventSubscription:
    """Event subscription handle."""
    event_type: str
    handler: EventHandler
    active: bool = True

    def unsubscribe(self) -> None:
        self.active = False


class EventBus(ABC):
    """Abstract event bus."""

    @abstractmethod
    async def publish(self, event_type: str, event: Any) -> None:
        """Publish an event."""
        pass

    @abstractmethod
    def subscribe(self, event_type: str, handler: EventHandler) -> EventSubscription:
        """Subscribe to an event type."""
        pass

    @abstractmethod
    async def unsubscribe(self, subscription: EventSubscription) -> None:
        """Unsubscribe from events."""
        pass


class InMemoryEventBus(EventBus):
    """In-memory event bus implementation."""

    def __init__(self, max_listeners: int = 100) -> None:
        self._handlers: dict[str, list[EventSubscription]] = defaultdict(list)
        self._max_listeners = max_listeners
        self._lock = asyncio.Lock()

    async def publish(self, event_type: str, event: Any) -> None:
        """Publish an event to all subscribers."""
        if event_type not in self._handlers:
            return

        handlers = [
            sub.handler for sub in self._handlers[event_type]
            if sub.active
        ]

        if not handlers:
            return

        # Execute handlers concurrently
        await asyncio.gather(
            *[self._safe_handle(handler, event) for handler in handlers],
            return_exceptions=True,
        )

    async def _safe_handle(self, handler: EventHandler, event: Any) -> None:
        """Safely execute a handler."""
        try:
            await handler(event)
        except Exception:
            # Log but don't propagate - event handlers shouldn't break publishing
            pass

    def subscribe(self, event_type: str, handler: EventHandler) -> EventSubscription:
        """Subscribe to an event type."""
        if len(self._handlers[event_type]) >= self._max_listeners:
            raise RuntimeError(f"Max listeners reached for {event_type}")

        subscription = EventSubscription(
            event_type=event_type,
            handler=handler,
        )
        self._handlers[event_type].append(subscription)
        return subscription

    async def unsubscribe(self, subscription: EventSubscription) -> None:
        """Unsubscribe from events."""
        subscription.unsubscribe()
        self._handlers[subscription.event_type] = [
            sub for sub in self._handlers[subscription.event_type]
            if sub.active
        ]
