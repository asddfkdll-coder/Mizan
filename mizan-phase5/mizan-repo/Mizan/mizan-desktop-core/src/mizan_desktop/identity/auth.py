"""Identity and Auth stubs
"""
import logging
from typing import Optional

logger = logging.getLogger("mizan_desktop.identity")

class AuthService:
    def validate_jwt(self, token: str) -> Optional[dict]:
        logger.debug("validate_jwt dry-run")
        return {"sub": "user:1"}

    def refresh_token(self, refresh_token: str) -> Optional[str]:
        logger.debug("refresh_token dry-run")
        return None
