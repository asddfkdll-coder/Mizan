"""Mizan Desktop Main Window.

The primary application window with navigation, content area,
and integrated admin panel. Implements the master-detail pattern
with a sidebar navigation and dynamic content views.
"""

from __future__ import annotations

import logging
from typing import TYPE_CHECKING

from PyQt6.QtCore import Qt, QTimer
from PyQt6.QtGui import QAction, QIcon, QKeySequence
from PyQt6.QtWidgets import (
    QApplication,
    QHBoxLayout,
    QLabel,
    QMainWindow,
    QMenu,
    QMenuBar,
    QMessageBox,
    QPushButton,
    QSplitter,
    QStatusBar,
    QToolBar,
    QVBoxLayout,
    QWidget,
)

from mizan_desktop.core.application.container import ServiceContainer

if TYPE_CHECKING:
    from mizan_desktop.infrastructure.config.config_service import ConfigService
    from mizan_desktop.infrastructure.logging.log_service import LogService

logger = logging.getLogger("mizan.ui.main")


class MainWindow(QMainWindow):
    """Main application window for Mizan Desktop."""

    def __init__(self, container: ServiceContainer) -> None:
        super().__init__()
        self._container = container
        self._config = container.resolve(ConfigService) if container.is_registered(ConfigService) else None
        self._log_service = container.resolve(LogService) if container.is_registered(LogService) else None

        self._setup_window()
        self._setup_menu_bar()
        self._setup_tool_bar()
        self._setup_central_widget()
        self._setup_status_bar()
        self._setup_shortcuts()

        # Auto-save timer
        self._auto_save_timer = QTimer(self)
        self._auto_save_timer.timeout.connect(self._auto_save)
        if self._config:
            interval = self._config.config.general.auto_save_interval * 1000
            self._auto_save_timer.start(interval)

        logger.info("Main window initialized")

    def _setup_window(self) -> None:
        """Configure window properties."""
        self.setWindowTitle("Mizan Desktop v4.0")
        self.setMinimumSize(1200, 800)
        self.resize(1600, 900)

        # Center on screen
        screen = QApplication.primaryScreen().geometry()
        self.move(
            (screen.width() - self.width()) // 2,
            (screen.height() - self.height()) // 2,
        )

    def _setup_menu_bar(self) -> None:
        """Create application menu bar."""
        menubar = self.menuBar()

        # File Menu
        file_menu = menubar.addMenu("&File")

        exit_action = QAction("E&xit", self)
        exit_action.setShortcut(QKeySequence("Ctrl+Q"))
        exit_action.triggered.connect(self.close)
        file_menu.addAction(exit_action)

        # View Menu
        view_menu = menubar.addMenu("&View")

        dashboard_action = QAction("&Dashboard", self)
        dashboard_action.triggered.connect(self._show_dashboard)
        view_menu.addAction(dashboard_action)

        users_action = QAction("&Users", self)
        users_action.triggered.connect(self._show_users)
        view_menu.addAction(users_action)

        settings_action = QAction("&Settings", self)
        settings_action.triggered.connect(self._show_settings)
        view_menu.addAction(settings_action)

        logs_action = QAction("&Logs", self)
        logs_action.triggered.connect(self._show_logs)
        view_menu.addAction(logs_action)

        # Tools Menu
        tools_menu = menubar.addMenu("&Tools")

        backup_action = QAction("&Backup Database", self)
        backup_action.triggered.connect(self._backup_database)
        tools_menu.addAction(backup_action)

        plugins_action = QAction("&Plugins", self)
        plugins_action.triggered.connect(self._show_plugins)
        tools_menu.addAction(plugins_action)

        # Help Menu
        help_menu = menubar.addMenu("&Help")

        about_action = QAction("&About", self)
        about_action.triggered.connect(self._show_about)
        help_menu.addAction(about_action)

    def _setup_tool_bar(self) -> None:
        """Create main tool bar."""
        toolbar = QToolBar("Main Toolbar")
        self.addToolBar(toolbar)

        # Dashboard button
        dashboard_btn = QPushButton("Dashboard")
        dashboard_btn.clicked.connect(self._show_dashboard)
        toolbar.addWidget(dashboard_btn)

        # Users button
        users_btn = QPushButton("Users")
        users_btn.clicked.connect(self._show_users)
        toolbar.addWidget(users_btn)

        toolbar.addSeparator()

        # Settings button
        settings_btn = QPushButton("Settings")
        settings_btn.clicked.connect(self._show_settings)
        toolbar.addWidget(settings_btn)

        # Logs button
        logs_btn = QPushButton("Logs")
        logs_btn.clicked.connect(self._show_logs)
        toolbar.addWidget(logs_btn)

    def _setup_central_widget(self) -> None:
        """Create central widget with sidebar and content area."""
        central = QWidget()
        self.setCentralWidget(central)

        layout = QHBoxLayout(central)
        layout.setContentsMargins(0, 0, 0, 0)
        layout.setSpacing(0)

        # Splitter for sidebar and content
        splitter = QSplitter(Qt.Orientation.Horizontal)

        # Sidebar
        self._sidebar = self._create_sidebar()
        splitter.addWidget(self._sidebar)

        # Content area
        self._content_stack = QWidget()
        self._content_layout = QVBoxLayout(self._content_stack)
        self._content_layout.setContentsMargins(10, 10, 10, 10)

        # Welcome label
        welcome = QLabel("<h1>Welcome to Mizan Desktop</h1><p>Select a section from the sidebar or menu.</p>")
        welcome.setAlignment(Qt.AlignmentFlag.AlignCenter)
        self._content_layout.addWidget(welcome)

        splitter.addWidget(self._content_stack)
        splitter.setSizes([200, 1400])

        layout.addWidget(splitter)

    def _create_sidebar(self) -> QWidget:
        """Create navigation sidebar."""
        sidebar = QWidget()
        sidebar.setMaximumWidth(220)
        sidebar.setMinimumWidth(180)

        layout = QVBoxLayout(sidebar)
        layout.setContentsMargins(5, 10, 5, 10)
        layout.setSpacing(5)

        # Navigation buttons
        nav_items = [
            ("Dashboard", self._show_dashboard),
            ("Users", self._show_users),
            ("Roles & Permissions", self._show_roles),
            ("Settings", self._show_settings),
            ("Logs", self._show_logs),
            ("Plugins", self._show_plugins),
            ("Database", self._show_database),
        ]

        for label, callback in nav_items:
            btn = QPushButton(label)
            btn.setMinimumHeight(36)
            btn.clicked.connect(callback)
            layout.addWidget(btn)

        layout.addStretch()

        # Version label
        version_label = QLabel("Mizan Desktop v4.0.0")
        version_label.setStyleSheet("color: gray; font-size: 10px;")
        version_label.setAlignment(Qt.AlignmentFlag.AlignCenter)
        layout.addWidget(version_label)

        return sidebar

    def _setup_status_bar(self) -> None:
        """Create status bar."""
        status = QStatusBar()
        self.setStatusBar(status)

        self._status_db = QLabel("DB: SQLite")
        status.addWidget(self._status_db)

        self._status_user = QLabel("User: -")
        status.addWidget(self._status_user)

        status.showMessage("Ready", 5000)

    def _setup_shortcuts(self) -> None:
        """Configure keyboard shortcuts."""
        # Ctrl+1-6 for quick navigation
        for i, callback in enumerate([
            self._show_dashboard,
            self._show_users,
            self._show_settings,
            self._show_logs,
            self._show_plugins,
            self._show_database,
        ], 1):
            action = QAction(self)
            action.setShortcut(QKeySequence(f"Ctrl+{i}"))
            action.triggered.connect(callback)
            self.addAction(action)

    # ── View Navigation ────────────────────────────────────────

    def _clear_content(self) -> None:
        """Clear the content area."""
        while self._content_layout.count():
            item = self._content_layout.takeAt(0)
            if widget := item.widget():
                widget.deleteLater()

    def _show_dashboard(self) -> None:
        """Show dashboard view."""
        self._clear_content()
        from mizan_desktop.presentation.views.dashboard.dashboard_view import DashboardView
        view = DashboardView(self._container)
        self._content_layout.addWidget(view)
        self.setWindowTitle("Mizan Desktop - Dashboard")

    def _show_users(self) -> None:
        """Show user management view."""
        self._clear_content()
        from mizan_desktop.presentation.views.users.user_management_view import UserManagementView
        view = UserManagementView(self._container)
        self._content_layout.addWidget(view)
        self.setWindowTitle("Mizan Desktop - Users")

    def _show_roles(self) -> None:
        """Show roles and permissions view."""
        self._clear_content()
        from mizan_desktop.presentation.views.admin.roles_permissions_view import RolesPermissionsView
        view = RolesPermissionsView(self._container)
        self._content_layout.addWidget(view)
        self.setWindowTitle("Mizan Desktop - Roles & Permissions")

    def _show_settings(self) -> None:
        """Show settings view."""
        self._clear_content()
        from mizan_desktop.presentation.views.settings.settings_view import SettingsView
        view = SettingsView(self._container)
        self._content_layout.addWidget(view)
        self.setWindowTitle("Mizan Desktop - Settings")

    def _show_logs(self) -> None:
        """Show log viewer."""
        self._clear_content()
        from mizan_desktop.presentation.views.logs.log_view import LogView
        view = LogView(self._container)
        self._content_layout.addWidget(view)
        self.setWindowTitle("Mizan Desktop - Logs")

    def _show_plugins(self) -> None:
        """Show plugin manager."""
        self._clear_content()
        from mizan_desktop.presentation.views.admin.plugin_manager_view import PluginManagerView
        view = PluginManagerView(self._container)
        self._content_layout.addWidget(view)
        self.setWindowTitle("Mizan Desktop - Plugins")

    def _show_database(self) -> None:
        """Show database status view."""
        self._clear_content()
        from mizan_desktop.presentation.views.admin.database_status_view import DatabaseStatusView
        view = DatabaseStatusView(self._container)
        self._content_layout.addWidget(view)
        self.setWindowTitle("Mizan Desktop - Database")

    def _backup_database(self) -> None:
        """Trigger database backup."""
        QMessageBox.information(self, "Backup", "Database backup functionality will be implemented in Phase 5.")

    def _show_about(self) -> None:
        """Show about dialog."""
        QMessageBox.about(
            self,
            "About Mizan Desktop",
            "<h2>Mizan Desktop v4.0.0</h2>"
            "<p>Enterprise AI Desktop Accounting Platform</p>"
            "<p>Phase 4: Desktop Core Platform & Enterprise Infrastructure</p>"
            "<p>&copy; 2026 Mizan Technologies</p>",
        )

    def _auto_save(self) -> None:
        """Auto-save application state."""
        logger.debug("Auto-save triggered")

    def closeEvent(self, event) -> None:
        """Handle window close event."""
        reply = QMessageBox.question(
            self,
            "Confirm Exit",
            "Are you sure you want to exit Mizan Desktop?",
            QMessageBox.StandardButton.Yes | QMessageBox.StandardButton.No,
            QMessageBox.StandardButton.No,
        )

        if reply == QMessageBox.StandardButton.Yes:
            event.accept()
        else:
            event.ignore()
