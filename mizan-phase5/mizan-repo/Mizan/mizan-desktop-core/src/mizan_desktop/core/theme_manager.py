"""Theme Manager stub
"""
import logging

logger = logging.getLogger("mizan_desktop.theme")

class ThemeManager:
    def __init__(self):
        self.theme = "light"

    def set_theme(self, name: str):
        logger.info("Theme change to %s (dry-run)", name)
        self.theme = name
