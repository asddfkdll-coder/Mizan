"""Plugin manager stubs
"""
from typing import List
import logging

logger = logging.getLogger("mizan_desktop.plugins")

class PluginManifest:
    def __init__(self, id: str, name: str, version: str):
        self.id = id
        self.name = name
        self.version = version

class PluginManager:
    def __init__(self):
        self.plugins: List[PluginManifest] = []

    def install(self, manifest_path: str):
        logger.info("install plugin %s (dry-run)", manifest_path)

    def enable(self, plugin_id: str):
        logger.info("enable plugin %s (dry-run)", plugin_id)
