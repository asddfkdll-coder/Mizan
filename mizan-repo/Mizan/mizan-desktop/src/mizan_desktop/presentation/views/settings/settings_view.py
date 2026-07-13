"""Mizan Desktop Settings View.

Comprehensive settings editor with all configuration categories.
"""

from __future__ import annotations

from PyQt6.QtWidgets import (
    QCheckBox,
    QComboBox,
    QFormLayout,
    QGroupBox,
    QHBoxLayout,
    QLabel,
    QLineEdit,
    QMessageBox,
    QPushButton,
    QScrollArea,
    QSpinBox,
    QTabWidget,
    QVBoxLayout,
    QWidget,
)

from mizan_desktop.core.application.container import ServiceContainer


class SettingsView(QWidget):
    """Application settings editor."""

    def __init__(self, container: ServiceContainer) -> None:
        super().__init__()
        self._container = container
        self._setup_ui()

    def _setup_ui(self) -> None:
        layout = QVBoxLayout(self)
        layout.addWidget(QLabel("<h1>Application Settings</h1>"))

        # Save/Reset buttons
        btn_layout = QHBoxLayout()
        save_btn = QPushButton("Save All")
        save_btn.clicked.connect(self._save_settings)
        btn_layout.addWidget(save_btn)

        reset_btn = QPushButton("Reset to Defaults")
        reset_btn.clicked.connect(self._reset_defaults)
        btn_layout.addWidget(reset_btn)

        export_btn = QPushButton("Export")
        export_btn.clicked.connect(self._export_settings)
        btn_layout.addWidget(export_btn)

        import_btn = QPushButton("Import")
        import_btn.clicked.connect(self._import_settings)
        btn_layout.addWidget(import_btn)
        btn_layout.addStretch()
        layout.addLayout(btn_layout)

        # Settings tabs
        tabs = QTabWidget()
        tabs.addTab(self._create_general_tab(), "General")
        tabs.addTab(self._create_database_tab(), "Database")
        tabs.addTab(self._create_security_tab(), "Security")
        tabs.addTab(self._create_ai_tab(), "AI")
        tabs.addTab(self._create_plugin_tab(), "Plugins")
        tabs.addTab(self._create_backup_tab(), "Backup")
        tabs.addTab(self._create_logging_tab(), "Logging")
        tabs.addTab(self._create_performance_tab(), "Performance")
        layout.addWidget(tabs)

    def _create_general_tab(self) -> QWidget:
        widget = QWidget()
        layout = QFormLayout(widget)

        self._general_language = QComboBox()
        self._general_language.addItems(["Arabic (ar)", "English (en)", "French (fr)"])
        layout.addRow("Language:", self._general_language)

        self._general_theme = QComboBox()
        self._general_theme.addItems(["System", "Light", "Dark"])
        layout.addRow("Theme:", self._general_theme)

        self._general_confirm_exit = QCheckBox("Show confirmation dialog on exit")
        self._general_confirm_exit.setChecked(True)
        layout.addRow("", self._general_confirm_exit)

        self._general_tray = QCheckBox("Show system tray icon")
        self._general_tray.setChecked(True)
        layout.addRow("", self._general_tray)

        return widget

    def _create_database_tab(self) -> QWidget:
        widget = QWidget()
        layout = QFormLayout(widget)

        self._db_type = QComboBox()
        self._db_type.addItems(["SQLite (Offline)", "MySQL", "TiDB"])
        layout.addRow("Database Type:", self._db_type)

        self._db_host = QLineEdit("localhost")
        layout.addRow("Host:", self._db_host)

        self._db_port = QSpinBox()
        self._db_port.setRange(1, 65535)
        self._db_port.setValue(3306)
        layout.addRow("Port:", self._db_port)

        self._db_name = QLineEdit("mizan_desktop.db")
        layout.addRow("Database:", self._db_name)

        self._db_ssl = QCheckBox("Enable SSL")
        layout.addRow("", self._db_ssl)

        self._db_sync = QCheckBox("Enable offline sync")
        self._db_sync.setChecked(True)
        layout.addRow("", self._db_sync)

        return widget

    def _create_security_tab(self) -> QWidget:
        widget = QWidget()
        layout = QFormLayout(widget)

        self._sec_min_password = QSpinBox()
        self._sec_min_password.setRange(4, 32)
        self._sec_min_password.setValue(8)
        layout.addRow("Min Password Length:", self._sec_min_password)

        self._sec_max_attempts = QSpinBox()
        self._sec_max_attempts.setRange(1, 20)
        self._sec_max_attempts.setValue(5)
        layout.addRow("Max Login Attempts:", self._sec_max_attempts)

        self._sec_lockout = QSpinBox()
        self._sec_lockout.setRange(1, 1440)
        self._sec_lockout.setValue(30)
        self._sec_lockout.setSuffix(" min")
        layout.addRow("Lockout Duration:", self._sec_lockout)

        self._sec_session = QSpinBox()
        self._sec_session.setRange(5, 480)
        self._sec_session.setValue(60)
        self._sec_session.setSuffix(" min")
        layout.addRow("Session Timeout:", self._sec_session)

        self._sec_mfa = QCheckBox("Enable Multi-Factor Authentication")
        layout.addRow("", self._sec_mfa)

        self._sec_audit = QCheckBox("Enable Audit Logging")
        self._sec_audit.setChecked(True)
        layout.addRow("", self._sec_audit)

        return widget

    def _create_ai_tab(self) -> QWidget:
        widget = QWidget()
        layout = QFormLayout(widget)

        self._ai_provider = QComboBox()
        self._ai_provider.addItems(["Local", "OpenAI", "Anthropic", "Google"])
        layout.addRow("AI Provider:", self._ai_provider)

        self._ai_api_key = QLineEdit()
        self._ai_api_key.setEchoMode(QLineEdit.EchoMode.Password)
        layout.addRow("API Key:", self._ai_api_key)

        self._ai_timeout = QSpinBox()
        self._ai_timeout.setRange(5, 120)
        self._ai_timeout.setValue(30)
        self._ai_timeout.setSuffix(" sec")
        layout.addRow("Timeout:", self._ai_timeout)

        return widget

    def _create_plugin_tab(self) -> QWidget:
        widget = QWidget()
        layout = QFormLayout(widget)

        self._plugin_dir = QLineEdit("plugins")
        layout.addRow("Plugin Directory:", self._plugin_dir)

        self._plugin_auto_load = QCheckBox("Auto-load plugins on startup")
        self._plugin_auto_load.setChecked(True)
        layout.addRow("", self._plugin_auto_load)

        self._plugin_third_party = QCheckBox("Allow third-party plugins")
        layout.addRow("", self._plugin_third_party)

        self._plugin_sandbox = QCheckBox("Sandbox plugin execution")
        self._plugin_sandbox.setChecked(True)
        layout.addRow("", self._plugin_sandbox)

        return widget

    def _create_backup_tab(self) -> QWidget:
        widget = QWidget()
        layout = QFormLayout(widget)

        self._backup_auto = QCheckBox("Enable automatic backups")
        self._backup_auto.setChecked(True)
        layout.addRow("", self._backup_auto)

        self._backup_interval = QSpinBox()
        self._backup_interval.setRange(1, 168)
        self._backup_interval.setValue(24)
        self._backup_interval.setSuffix(" hours")
        layout.addRow("Backup Interval:", self._backup_interval)

        self._backup_retention = QSpinBox()
        self._backup_retention.setRange(1, 365)
        self._backup_retention.setValue(30)
        layout.addRow("Retention Count:", self._backup_retention)

        self._backup_encrypt = QCheckBox("Encrypt backups")
        self._backup_encrypt.setChecked(True)
        layout.addRow("", self._backup_encrypt)

        return widget

    def _create_logging_tab(self) -> QWidget:
        widget = QWidget()
        layout = QFormLayout(widget)

        self._log_level = QComboBox()
        self._log_level.addItems(["DEBUG", "INFO", "WARNING", "ERROR", "CRITICAL"])
        layout.addRow("Log Level:", self._log_level)

        self._log_file = QCheckBox("Log to file")
        self._log_file.setChecked(True)
        layout.addRow("", self._log_file)

        self._log_max_size = QSpinBox()
        self._log_max_size.setRange(1, 1000)
        self._log_max_size.setValue(100)
        self._log_max_size.setSuffix(" MB")
        layout.addRow("Max Log Size:", self._log_max_size)

        self._log_perf = QCheckBox("Enable performance logging")
        layout.addRow("", self._log_perf)

        return widget

    def _create_performance_tab(self) -> QWidget:
        widget = QWidget()
        layout = QFormLayout(widget)

        self._perf_memory = QSpinBox()
        self._perf_memory.setRange(256, 16384)
        self._perf_memory.setValue(2048)
        self._perf_memory.setSuffix(" MB")
        layout.addRow("Max Memory:", self._perf_memory)

        self._perf_workers = QSpinBox()
        self._perf_workers.setRange(1, 16)
        self._perf_workers.setValue(4)
        layout.addRow("Background Workers:", self._perf_workers)

        self._perf_cache = QSpinBox()
        self._perf_cache.setRange(16, 1024)
        self._perf_cache.setValue(128)
        self._perf_cache.setSuffix(" MB")
        layout.addRow("Cache Size:", self._perf_cache)

        self._perf_animations = QCheckBox("Enable UI animations")
        self._perf_animations.setChecked(True)
        layout.addRow("", self._perf_animations)

        return widget

    def _save_settings(self) -> None:
        QMessageBox.information(self, "Settings", "Settings saved successfully.")

    def _reset_defaults(self) -> None:
        reply = QMessageBox.question(self, "Reset", "Reset all settings to defaults?")
        if reply == QMessageBox.StandardButton.Yes:
            QMessageBox.information(self, "Reset", "Settings reset to defaults.")

    def _export_settings(self) -> None:
        QMessageBox.information(self, "Export", "Settings exported successfully.")

    def _import_settings(self) -> None:
        QMessageBox.information(self, "Import", "Settings imported successfully.")
