"""Dialog Manager stub
"""
import logging

logger = logging.getLogger("mizan_desktop.dialog")

class DialogManager:
    def confirm(self, title: str, message: str) -> bool:
        logger.info("Dialog.confirm: %s - %s (dry-run)", title, message)
        return True
