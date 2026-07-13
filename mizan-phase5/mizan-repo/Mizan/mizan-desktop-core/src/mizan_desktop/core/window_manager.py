"""Window Manager stub (platform abstractions)
No real window manipulation is performed in this skeleton.
"""
import logging

logger = logging.getLogger("mizan_desktop.window")

class WindowManager:
    def __init__(self):
        self.windows = []

    def list_windows(self):
        logger.debug("list_windows() dry-run")
        return self.windows

    def activate_window(self, window_id: str):
        logger.info("activate_window(%s) dry-run", window_id)
        return True
