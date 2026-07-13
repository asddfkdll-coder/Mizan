"""Basic smoke test for mizan_desktop skeleton
"""
from mizan_desktop.app import create_app

def test_create_app():
    app = create_app()
    assert "lifecycle" in app
