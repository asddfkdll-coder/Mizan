"""Mizan Desktop Dashboard View.

Main dashboard with system overview, quick stats, and navigation cards.
"""

from __future__ import annotations

from PyQt6.QtCore import Qt
from PyQt6.QtWidgets import (
    QFrame,
    QGridLayout,
    QHBoxLayout,
    QLabel,
    QProgressBar,
    QPushButton,
    QScrollArea,
    QVBoxLayout,
    QWidget,
)

from mizan_desktop.core.application.container import ServiceContainer


class DashboardView(QWidget):
    """Administration dashboard with system overview."""

    def __init__(self, container: ServiceContainer) -> None:
        super().__init__()
        self._container = container
        self._setup_ui()

    def _setup_ui(self) -> None:
        layout = QVBoxLayout(self)
        layout.setSpacing(15)

        # Title
        title = QLabel("<h1>Dashboard</h1>")
        layout.addWidget(title)

        # Stats cards grid
        stats_grid = QGridLayout()
        stats_grid.setSpacing(15)

        stats = [
            ("Total Users", "1", "blue"),
            ("Active Sessions", "0", "green"),
            ("Database Status", "Connected", "green"),
            ("Plugins Loaded", "0", "blue"),
            ("System Uptime", "0h 0m", "purple"),
            ("Log Entries (24h)", "0", "orange"),
        ]

        for i, (label, value, color) in enumerate(stats):
            card = self._create_stat_card(label, value, color)
            stats_grid.addWidget(card, i // 3, i % 3)

        layout.addLayout(stats_grid)

        # System info section
        info_frame = QFrame()
        info_frame.setFrameStyle(QFrame.Shape.StyledPanel)
        info_layout = QVBoxLayout(info_frame)

        info_layout.addWidget(QLabel("<h3>System Information</h3>"))

        info_grid = QGridLayout()
        info_data = [
            ("Platform:", "Windows"),
            ("Python:", "3.12+"),
            ("Database:", "SQLite (Offline Mode)"),
            ("Mizan Version:", "4.0.0"),
            ("Phase:", "Phase 4 - Desktop Core Platform"),
        ]
        for row, (key, value) in enumerate(info_data):
            info_grid.addWidget(QLabel(f"<b>{key}</b>"), row, 0)
            info_grid.addWidget(QLabel(value), row, 1)
        info_layout.addLayout(info_grid)

        layout.addWidget(info_frame)

        # Quick actions
        actions_frame = QFrame()
        actions_frame.setFrameStyle(QFrame.Shape.StyledPanel)
        actions_layout = QHBoxLayout(actions_frame)

        actions_layout.addWidget(QLabel("<h3>Quick Actions:</h3>"))

        for label, callback in [
            ("Manage Users", self._manage_users),
            ("View Logs", self._view_logs),
            ("System Settings", self._open_settings),
            ("Backup Database", self._backup_db),
        ]:
            btn = QPushButton(label)
            btn.clicked.connect(callback)
            actions_layout.addWidget(btn)

        layout.addWidget(actions_frame)

        # Memory usage bar
        layout.addWidget(QLabel("<b>Memory Usage:</b>"))
        self._memory_bar = QProgressBar()
        self._memory_bar.setValue(15)
        layout.addWidget(self._memory_bar)

        layout.addStretch()

    def _create_stat_card(self, label: str, value: str, color: str) -> QFrame:
        """Create a statistics card."""
        card = QFrame()
        card.setFrameStyle(QFrame.Shape.StyledPanel)
        card.setStyleSheet(f"""
            QFrame {{
                background-color: {color}15;
                border: 1px solid {color}40;
                border-radius: 8px;
                padding: 10px;
            }}
        """)

        layout = QVBoxLayout(card)

        value_label = QLabel(f"<h2 style='color: {color};'>{value}</h2>")
        value_label.setAlignment(Qt.AlignmentFlag.AlignCenter)
        layout.addWidget(value_label)

        name_label = QLabel(label)
        name_label.setAlignment(Qt.AlignmentFlag.AlignCenter)
        layout.addWidget(name_label)

        return card

    def _manage_users(self) -> None:
        pass

    def _view_logs(self) -> None:
        pass

    def _open_settings(self) -> None:
        pass

    def _backup_db(self) -> None:
        pass
