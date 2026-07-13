"""Sandbox runner placeholder for plugin isolation
"""
import subprocess
import logging

logger = logging.getLogger("mizan_desktop.plugins.sandbox")

class Sandbox:
    def run(self, command: list[str]):
        logger.info("Running sandbox command (dry-run): %s", command)
        return 0
