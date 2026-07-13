"""Resource Manager stub
"""
import logging
from pathlib import Path

logger = logging.getLogger("mizan_desktop.resource")

class ResourceManager:
    def __init__(self, base_dir: Path | str):
        self.base_dir = Path(base_dir)

    def get_resource(self, path: str) -> Path:
        p = self.base_dir / path
        logger.debug("get_resource: %s -> %s (dry-run)", path, p)
        return p
