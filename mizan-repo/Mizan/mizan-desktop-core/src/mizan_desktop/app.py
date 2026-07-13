"""Mizan Desktop Core - bootstrap
"""

from mizan_desktop.core.lifecycle import LifecycleManager

app_state = {}

def create_app():
    """Create and return application context (non-UI, service layer).
    This is a minimal bootstrap used in development and tests.
    """
    lm = LifecycleManager()
    lm.start()
    return {"lifecycle": lm}

if __name__ == "__main__":
    create_app()
