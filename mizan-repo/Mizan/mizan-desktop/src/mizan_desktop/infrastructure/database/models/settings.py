"""Application Settings Database Model.

Stores application settings in the database for persistence and sync.
"""

from __future__ import annotations

from sqlalchemy import String, Text
from sqlalchemy.orm import Mapped, mapped_column

from mizan_desktop.infrastructure.database.models.base import BaseModel


class AppSetting(BaseModel):
    """Key-value application setting stored in database."""
    __tablename__ = "app_settings"

    category: Mapped[str] = mapped_column(String(50), nullable=False)
    key: Mapped[str] = mapped_column(String(100), nullable=False)
    value: Mapped[str | None] = mapped_column(Text, nullable=True)
    value_type: Mapped[str] = mapped_column(String(20), default="string")  # string, int, float, bool, json
    is_encrypted: Mapped[bool] = mapped_column(default=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    is_system: Mapped[bool] = mapped_column(default=False)

    def get_typed_value(self):
        """Convert stored value to its proper Python type."""
        import json
        if self.value is None:
            return None
        if self.value_type == "int":
            return int(self.value)
        if self.value_type == "float":
            return float(self.value)
        if self.value_type == "bool":
            return self.value.lower() in ("true", "1", "yes")
        if self.value_type == "json":
            return json.loads(self.value)
        return self.value

    def set_typed_value(self, value) -> None:
        """Store a value with proper type serialization."""
        import json
        if value is None:
            self.value = None
            return
        if isinstance(value, bool):
            self.value_type = "bool"
            self.value = "true" if value else "false"
        elif isinstance(value, int):
            self.value_type = "int"
            self.value = str(value)
        elif isinstance(value, float):
            self.value_type = "float"
            self.value = str(value)
        elif isinstance(value, (dict, list)):
            self.value_type = "json"
            self.value = json.dumps(value)
        else:
            self.value_type = "string"
            self.value = str(value)
