"""Lifecycle manager (startup/shutdown) stub
"""
import logging

logger = logging.getLogger("mizan_desktop.lifecycle")

class LifecycleManager:
    def __init__(self):
        self.started = False

    def start(self):
        logger.info("LifecycleManager.start() called (dry-run)")
        self.started = True

    def stop(self):
        logger.info("LifecycleManager.stop() called (dry-run)")
        self.started = False
