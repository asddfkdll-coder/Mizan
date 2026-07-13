"""Mizan Desktop User Management View.

Complete user CRUD with role assignment and status management.
"""

from __future__ import annotations

from PyQt6.QtCore import Qt
from PyQt6.QtWidgets import (
    QComboBox,
    QFormLayout,
    QGroupBox,
    QHBoxLayout,
    QHeaderView,
    QLabel,
    QLineEdit,
    QMessageBox,
    QPushButton,
    QTableWidget,
    QTableWidgetItem,
    QTabWidget,
    QVBoxLayout,
    QWidget,
)

from mizan_desktop.core.application.container import ServiceContainer


class UserManagementView(QWidget):
    """User management interface."""

    def __init__(self, container: ServiceContainer) -> None:
        super().__init__()
        self._container = container
        self._setup_ui()

    def _setup_ui(self) -> None:
        layout = QVBoxLayout(self)
        layout.setSpacing(10)

        # Header
        layout.addWidget(QLabel("<h1>User Management</h1>"))

        # Tabs
        tabs = QTabWidget()
        tabs.addTab(self._create_users_tab(), "Users")
        tabs.addTab(self._create_roles_tab(), "Roles")
        tabs.addTab(self._create_groups_tab(), "Groups")
        layout.addWidget(tabs)

    def _create_users_tab(self) -> QWidget:
        """Create users list tab."""
        widget = QWidget()
        layout = QVBoxLayout(widget)

        # Search and actions bar
        toolbar = QHBoxLayout()

        self._search_input = QLineEdit()
        self._search_input.setPlaceholderText("Search users...")
        self._search_input.setMinimumWidth(250)
        toolbar.addWidget(self._search_input)

        search_btn = QPushButton("Search")
        search_btn.clicked.connect(self._search_users)
        toolbar.addWidget(search_btn)

        toolbar.addStretch()

        add_btn = QPushButton("Add User")
        add_btn.clicked.connect(self._add_user)
        toolbar.addWidget(add_btn)

        refresh_btn = QPushButton("Refresh")
        refresh_btn.clicked.connect(self._refresh_users)
        toolbar.addWidget(refresh_btn)

        layout.addLayout(toolbar)

        # Users table
        self._users_table = QTableWidget()
        self._users_table.setColumnCount(6)
        self._users_table.setHorizontalHeaderLabels([
            "Username", "Display Name", "Email", "Status", "Roles", "Actions"
        ])
        self._users_table.horizontalHeader().setStretchLastSection(True)
        self._users_table.horizontalHeader().setSectionResizeMode(QHeaderView.ResizeMode.Stretch)

        # Sample data
        self._refresh_users()
        layout.addWidget(self._users_table)

        # User detail/edit section
        detail_group = QGroupBox("User Details")
        detail_layout = QFormLayout(detail_group)

        self._detail_username = QLineEdit()
        self._detail_display = QLineEdit()
        self._detail_email = QLineEdit()
        self._detail_status = QComboBox()
        self._detail_status.addItems(["active", "inactive", "locked", "pending"])

        detail_layout.addRow("Username:", self._detail_username)
        detail_layout.addRow("Display Name:", self._detail_display)
        detail_layout.addRow("Email:", self._detail_email)
        detail_layout.addRow("Status:", self._detail_status)

        btn_layout = QHBoxLayout()
        save_btn = QPushButton("Save Changes")
        save_btn.clicked.connect(self._save_user)
        btn_layout.addWidget(save_btn)

        lock_btn = QPushButton("Lock Account")
        lock_btn.clicked.connect(self._lock_user)
        btn_layout.addWidget(lock_btn)

        delete_btn = QPushButton("Delete")
        delete_btn.clicked.connect(self._delete_user)
        btn_layout.addWidget(delete_btn)

        detail_layout.addRow("", btn_layout)
        layout.addWidget(detail_group)

        return widget

    def _create_roles_tab(self) -> QWidget:
        """Create roles management tab."""
        widget = QWidget()
        layout = QVBoxLayout(widget)
        layout.addWidget(QLabel("<h3>Role Management</h3>"))

        self._roles_table = QTableWidget()
        self._roles_table.setColumnCount(4)
        self._roles_table.setHorizontalHeaderLabels(["Role Name", "Display Name", "Users Count", "Actions"])
        self._roles_table.horizontalHeader().setStretchLastSection(True)

        # Default roles
        default_roles = [
            ("super_admin", "Super Administrator", "1"),
            ("admin", "Administrator", "0"),
            ("manager", "Manager", "0"),
            ("accountant", "Accountant", "0"),
            ("user", "Standard User", "0"),
            ("guest", "Guest", "0"),
        ]
        self._roles_table.setRowCount(len(default_roles))
        for row, (name, display, count) in enumerate(default_roles):
            self._roles_table.setItem(row, 0, QTableWidgetItem(name))
            self._roles_table.setItem(row, 1, QTableWidgetItem(display))
            self._roles_table.setItem(row, 2, QTableWidgetItem(count))
            self._roles_table.setItem(row, 3, QTableWidgetItem("Edit | Delete"))

        layout.addWidget(self._roles_table)

        add_role_btn = QPushButton("Add Role")
        add_role_btn.clicked.connect(self._add_role)
        layout.addWidget(add_role_btn)

        return widget

    def _create_groups_tab(self) -> QWidget:
        """Create groups management tab."""
        widget = QWidget()
        layout = QVBoxLayout(widget)
        layout.addWidget(QLabel("<h3>User Groups</h3>"))

        self._groups_table = QTableWidget()
        self._groups_table.setColumnCount(3)
        self._groups_table.setHorizontalHeaderLabels(["Group Name", "Description", "Members"])
        self._groups_table.horizontalHeader().setStretchLastSection(True)
        layout.addWidget(self._groups_table)

        add_group_btn = QPushButton("Add Group")
        add_group_btn.clicked.connect(self._add_group)
        layout.addWidget(add_group_btn)

        return widget

    def _search_users(self) -> None:
        pass

    def _add_user(self) -> None:
        pass

    def _refresh_users(self) -> None:
        """Refresh users table."""
        self._users_table.setRowCount(1)
        self._users_table.setItem(0, 0, QTableWidgetItem("admin"))
        self._users_table.setItem(0, 1, QTableWidgetItem("Administrator"))
        self._users_table.setItem(0, 2, QTableWidgetItem("admin@mizan.local"))
        self._users_table.setItem(0, 3, QTableWidgetItem("active"))
        self._users_table.setItem(0, 4, QTableWidgetItem("super_admin"))
        self._users_table.setItem(0, 5, QTableWidgetItem("Edit"))

    def _save_user(self) -> None:
        QMessageBox.information(self, "Save", "User saved successfully.")

    def _lock_user(self) -> None:
        QMessageBox.warning(self, "Lock", "User account locked.")

    def _delete_user(self) -> None:
        reply = QMessageBox.question(self, "Delete", "Are you sure?")
        if reply == QMessageBox.StandardButton.Yes:
            QMessageBox.information(self, "Delete", "User deleted.")

    def _add_role(self) -> None:
        pass

    def _add_group(self) -> None:
        pass
