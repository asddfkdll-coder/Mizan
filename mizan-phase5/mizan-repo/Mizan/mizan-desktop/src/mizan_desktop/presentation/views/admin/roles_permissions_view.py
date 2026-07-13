"""Roles and Permissions Management View."""

from __future__ import annotations

from PyQt6.QtWidgets import (
    QHBoxLayout,
    QLabel,
    QListWidget,
    QMessageBox,
    QPushButton,
    QSplitter,
    QTableWidget,
    QTableWidgetItem,
    QVBoxLayout,
    QWidget,
)

from mizan_desktop.core.application.container import ServiceContainer


class RolesPermissionsView(QWidget):
    """Roles and permissions management."""

    def __init__(self, container: ServiceContainer) -> None:
        super().__init__()
        self._container = container
        self._setup_ui()

    def _setup_ui(self) -> None:
        layout = QVBoxLayout(self)
        layout.addWidget(QLabel("<h1>Roles & Permissions</h1>"))

        splitter = QSplitter()

        # Roles list
        roles_widget = QWidget()
        roles_layout = QVBoxLayout(roles_widget)
        roles_layout.addWidget(QLabel("<h3>Roles</h3>"))

        self._roles_list = QListWidget()
        for role in ["super_admin", "admin", "manager", "accountant", "user", "guest"]:
            self._roles_list.addItem(role)
        self._roles_list.currentTextChanged.connect(self._on_role_selected)
        roles_layout.addWidget(self._roles_list)

        btn_layout = QHBoxLayout()
        add_btn = QPushButton("Add Role")
        add_btn.clicked.connect(self._add_role)
        btn_layout.addWidget(add_btn)

        del_btn = QPushButton("Delete")
        del_btn.clicked.connect(self._delete_role)
        btn_layout.addWidget(del_btn)
        roles_layout.addLayout(btn_layout)

        splitter.addWidget(roles_widget)

        # Permissions table
        perms_widget = QWidget()
        perms_layout = QVBoxLayout(perms_widget)
        perms_layout.addWidget(QLabel("<h3>Permissions</h3>"))

        self._perms_table = QTableWidget()
        self._perms_table.setColumnCount(4)
        self._perms_table.setHorizontalHeaderLabels(["Permission", "Resource", "Action", "Granted"])

        default_perms = [
            ("users:read", "users", "read"),
            ("users:write", "users", "write"),
            ("users:delete", "users", "delete"),
            ("roles:read", "roles", "read"),
            ("roles:write", "roles", "write"),
            ("settings:read", "settings", "read"),
            ("settings:write", "settings", "write"),
            ("plugins:read", "plugins", "read"),
            ("plugins:write", "plugins", "write"),
            ("backup:execute", "backup", "execute"),
            ("logs:read", "logs", "read"),
            ("admin:access", "admin", "all"),
        ]
        self._perms_table.setRowCount(len(default_perms))
        for row, (code, resource, action) in enumerate(default_perms):
            self._perms_table.setItem(row, 0, QTableWidgetItem(code))
            self._perms_table.setItem(row, 1, QTableWidgetItem(resource))
            self._perms_table.setItem(row, 2, QTableWidgetItem(action))
            self._perms_table.setItem(row, 3, QTableWidgetItem("Yes"))

        perms_layout.addWidget(self._perms_table)

        assign_layout = QHBoxLayout()
        grant_btn = QPushButton("Grant")
        grant_btn.clicked.connect(self._grant_permission)
        assign_layout.addWidget(grant_btn)

        revoke_btn = QPushButton("Revoke")
        revoke_btn.clicked.connect(self._revoke_permission)
        assign_layout.addWidget(revoke_btn)
        assign_layout.addStretch()
        perms_layout.addLayout(assign_layout)

        splitter.addWidget(perms_widget)
        splitter.setSizes([300, 700])

        layout.addWidget(splitter)

    def _on_role_selected(self, role_name: str) -> None:
        pass

    def _add_role(self) -> None:
        QMessageBox.information(self, "Add Role", "Role creation dialog.")

    def _delete_role(self) -> None:
        QMessageBox.warning(self, "Delete", "Role deleted.")

    def _grant_permission(self) -> None:
        QMessageBox.information(self, "Grant", "Permission granted.")

    def _revoke_permission(self) -> None:
        QMessageBox.information(self, "Revoke", "Permission revoked.")
