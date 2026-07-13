"""Plugin Manager View."""

from __future__ import annotations

from PyQt6.QtWidgets import (
    QHBoxLayout,
    QLabel,
    QMessageBox,
    QPushButton,
    QTableWidget,
    QTableWidgetItem,
    QVBoxLayout,
    QWidget,
)

from mizan_desktop.core.application.container import ServiceContainer


class PluginManagerView(QWidget):
    """Plugin management interface."""

    def __init__(self, container: ServiceContainer) -> None:
        super().__init__()
        self._container = container
        self._setup_ui()

    def _setup_ui(self) -> None:
        layout = QVBoxLayout(self)
        layout.addWidget(QLabel("<h1>Plugin Manager</h1>"))

        # Toolbar
        toolbar = QHBoxLayout()

        install_btn = QPushButton("Install Plugin")
        install_btn.clicked.connect(self._install_plugin)
        toolbar.addWidget(install_btn)

        refresh_btn = QPushButton("Refresh")
        refresh_btn.clicked.connect(self._refresh_plugins)
        toolbar.addWidget(refresh_btn)

        toolbar.addStretch()
        layout.addLayout(toolbar)

        # Plugins table
        self._plugins_table = QTableWidget()
        self._plugins_table.setColumnCount(6)
        self._plugins_table.setHorizontalHeaderLabels([
            "Plugin ID", "Name", "Version", "Status", "API Version", "Actions"
        ])

        # Sample plugins
        sample = [
            ("mizan.core", "Mizan Core", "4.0.0", "Active", "1.0"),
            ("mizan.accounting", "Accounting Engine", "1.0.0", "Installed", "1.0"),
            ("mizan.ai.local", "Local AI Provider", "1.0.0", "Installed", "1.0"),
        ]
        self._plugins_table.setRowCount(len(sample))
        for row, (pid, name, ver, status, api) in enumerate(sample):
            self._plugins_table.setItem(row, 0, QTableWidgetItem(pid))
            self._plugins_table.setItem(row, 1, QTableWidgetItem(name))
            self._plugins_table.setItem(row, 2, QTableWidgetItem(ver))
            self._plugins_table.setItem(row, 3, QTableWidgetItem(status))
            self._plugins_table.setItem(row, 4, QTableWidgetItem(api))
            self._plugins_table.setItem(row, 5, QTableWidgetItem("Activate | Remove"))

        layout.addWidget(self._plugins_table)

        # Plugin details
        layout.addWidget(QLabel("<h3>Plugin Details</h3>"))
        self._details_label = QLabel("Select a plugin to view details.")
        layout.addWidget(self._details_label)

        layout.addStretch()

    def _install_plugin(self) -> None:
        QMessageBox.information(self, "Install", "Plugin installation dialog.")

    def _refresh_plugins(self) -> None:
        QMessageBox.information(self, "Refresh", "Plugin list refreshed.")
