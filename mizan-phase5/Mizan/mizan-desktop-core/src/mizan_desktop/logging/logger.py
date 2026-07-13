"""Structured logger configuration (stub)
"""
import logging
import sys

def configure_logging():
    handler = logging.StreamHandler(sys.stdout)
    formatter = logging.Formatter("%(asctime)s %(levelname)s %(name)s %(message)s")
    handler.setFormatter(formatter)
    logger = logging.getLogger("mizan_desktop")
    logger.setLevel(logging.INFO)
    logger.addHandler(handler)
    return logger
