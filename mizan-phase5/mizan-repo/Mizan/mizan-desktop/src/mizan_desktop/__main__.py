"""Mizan Desktop Entry Point.

Launches the desktop application with full bootstrap sequence.
"""

import sys
import os

# Ensure src is in path
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

def main() -> int:
    """Main application entry point."""
    import logging
    from pathlib import Path

    # Early logging setup (before full bootstrap)
    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s | %(levelname)-8s | %(name)s | %(message)s",
    )

    try:
        from PyQt6.QtWidgets import QApplication
        from PyQt6.QtCore import Qt

        from mizan_desktop.core.bootstrap.bootstrap import Bootstrap, bootstrap_application
        from mizan_desktop.presentation.views.main.main_window import MainWindow

        # Create Qt Application
        qt_app = QApplication(sys.argv)
        qt_app.setApplicationName("Mizan Desktop")
        qt_app.setApplicationVersion("4.0.0")
        qt_app.setOrganizationName("Mizan Technologies")

        # Parse arguments for profile
        profile = None
        for i, arg in enumerate(sys.argv):
            if arg == "--profile" and i + 1 < len(sys.argv):
                profile = sys.argv[i + 1]
            elif arg.startswith("--profile="):
                profile = arg.split("=", 1)[1]

        # Bootstrap the application
        container = bootstrap_application(profile=profile)

        # Create and show main window
        main_window = MainWindow(container)
        main_window.show()

        # Run the application
        exit_code = qt_app.exec()

        # Graceful shutdown
        bootstrap = Bootstrap()
        bootstrap.shutdown(reason="application_exit", exit_code=exit_code)

        return exit_code

    except ImportError as e:
        logging.critical("Failed to import required module: %s", e)
        logging.critical("Please ensure all dependencies are installed: pip install -e .")
        return 1
    except Exception as e:
        logging.critical("Fatal error during startup: %s", e, exc_info=True)
        return 1


if __name__ == "__main__":
    sys.exit(main())
