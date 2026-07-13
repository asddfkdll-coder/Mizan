"""Plugin manifest schema (placeholder)
"""
from pydantic import BaseModel

class PluginManifestSchema(BaseModel):
    id: str
    name: str
    version: str
    entrypoint: str
    required_permissions: list[str] = []
