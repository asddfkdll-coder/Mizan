"""Application settings using pydantic-settings."""
from __future__ import annotations

import os
from functools import lru_cache
from typing import Optional

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application configuration settings."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    # Application
    app_name: str = Field(default="Mizan Computer Engine")
    app_version: str = Field(default="3.0.0")
    environment: str = Field(default="development")
    debug: bool = Field(default=False)

    # Logging
    log_level: str = Field(default="INFO")
    log_format: str = Field(default="json")
    log_file: Optional[str] = Field(default=None)
    log_max_bytes: int = Field(default=10_485_760)  # 10MB
    log_backup_count: int = Field(default=5)

    # Safety
    safety_strict_mode: bool = Field(default=True)
    safety_block_file_deletion: bool = Field(default=True)
    safety_block_registry_edit: bool = Field(default=True)
    safety_block_network_access: bool = Field(default=False)
    safety_allowed_paths: list[str] = Field(default_factory=list)

    # Queue
    queue_max_size: int = Field(default=100)
    queue_default_priority: str = Field(default="normal")
    queue_processing_interval_ms: int = Field(default=100)

    # Execution
    execution_default_timeout_ms: int = Field(default=300_000)  # 5 minutes
    execution_max_retries: int = Field(default=3)
    execution_retry_delay_ms: int = Field(default=1000)

    # Window Management
    window_poll_interval_ms: int = Field(default=500)
    window_detection_timeout_ms: int = Field(default=10_000)

    # Application Management
    app_launch_timeout_ms: int = Field(default=30_000)
    app_terminate_timeout_ms: int = Field(default=10_000)

    # API Server
    api_host: str = Field(default="127.0.0.1")
    api_port: int = Field(default=8765)
    api_reload: bool = Field(default=False)

    # Event Bus
    event_bus_type: str = Field(default="memory")  # memory, redis, mqtt
    event_bus_max_listeners: int = Field(default=100)

    @property
    def is_production(self) -> bool:
        return self.environment.lower() == "production"

    @property
    def is_development(self) -> bool:
        return self.environment.lower() == "development"


@lru_cache
def get_settings() -> Settings:
    """Get cached settings instance."""
    return Settings()
