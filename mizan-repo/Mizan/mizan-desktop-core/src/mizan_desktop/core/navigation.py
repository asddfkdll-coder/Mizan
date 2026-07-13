"""Navigation Manager stub
"""
import logging

logger = logging.getLogger("mizan_desktop.navigation")

class NavigationManager:
    def __init__(self):
        self.history = []

    def go_to(self, page: str):
        logger.info("Navigation: go_to %s (dry-run)", page)
        self.history.append(page)
