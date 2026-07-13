"""Command-line interface for Mizan Computer Engine."""
from __future__ import annotations

import argparse
import asyncio
import sys

from src.infrastructure.config.settings import get_settings
from src.infrastructure.logging.logger_config import configure_logging


def create_parser() -> argparse.ArgumentParser:
    """Create CLI argument parser."""
    parser = argparse.ArgumentParser(
        prog="mizan-computer",
        description="Mizan Phase 3 - Computer Interaction Engine",
    )
    parser.add_argument(
        "--version",
        action="version",
        version="%(prog)s 3.0.0",
    )
    parser.add_argument(
        "--config",
        help="Path to configuration file",
    )
    parser.add_argument(
        "--verbose",
        "-v",
        action="store_true",
        help="Enable verbose output",
    )

    subparsers = parser.add_subparsers(dest="command", help="Available commands")

    # API server command
    api_parser = subparsers.add_parser("api", help="Run API server")
    api_parser.add_argument("--host", default="127.0.0.1", help="Host to bind")
    api_parser.add_argument("--port", type=int, default=8765, help="Port to bind")

    # Application commands
    app_parser = subparsers.add_parser("app", help="Manage applications")
    app_sub = app_parser.add_subparsers(dest="app_command")

    app_register = app_sub.add_parser("register", help="Register an application")
    app_register.add_argument("name", help="Application name")
    app_register.add_argument("path", help="Executable path")
    app_register.add_argument("--args", nargs="*", default=[], help="Arguments")

    app_launch = app_sub.add_parser("launch", help="Launch an application")
    app_launch.add_argument("name", help="Application name")

    app_close = app_sub.add_parser("close", help="Close an application")
    app_close.add_argument("name", help="Application name")

    app_list = app_sub.add_parser("list", help="List applications")

    # Window commands
    win_parser = subparsers.add_parser("window", help="Manage windows")
    win_sub = win_parser.add_subparsers(dest="win_command")

    win_list = win_sub.add_parser("list", help="List windows")
    win_focus = win_sub.add_parser("focus", help="Focus a window")
    win_focus.add_argument("title", help="Window title")

    # Execution commands
    exec_parser = subparsers.add_parser("execute", help="Execute workflows")
    exec_sub = exec_parser.add_subparsers(dest="exec_command")

    exec_create = exec_sub.add_parser("create", help="Create an execution")
    exec_create.add_argument("name", help="Execution name")
    exec_create.add_argument("--description", "-d", default="", help="Description")

    exec_start = exec_sub.add_parser("start", help="Start an execution")
    exec_start.add_argument("id", help="Execution ID")

    exec_cancel = exec_sub.add_parser("cancel", help="Cancel an execution")
    exec_cancel.add_argument("id", help="Execution ID")

    # Queue commands
    queue_parser = subparsers.add_parser("queue", help="Manage queue")
    queue_sub = queue_parser.add_subparsers(dest="queue_command")

    queue_status = queue_sub.add_parser("status", help="Queue status")
    queue_enqueue = queue_sub.add_parser("enqueue", help="Enqueue execution")
    queue_enqueue.add_argument("execution_id", help="Execution ID")
    queue_enqueue.add_argument("--priority", default="normal", help="Priority")

    # Safety commands
    safety_parser = subparsers.add_parser("safety", help="Safety validation")
    safety_sub = safety_parser.add_subparsers(dest="safety_command")

    safety_validate = safety_sub.add_parser("validate", help="Validate an action")
    safety_validate.add_argument("action", help="Action to validate")

    safety_rules = safety_sub.add_parser("rules", help="List safety rules")

    # Log commands
    log_parser = subparsers.add_parser("logs", help="Query logs")
    log_sub = log_parser.add_subparsers(dest="log_command")

    log_level = log_sub.add_parser("level", help="Get logs by level")
    log_level.add_argument("level", choices=["debug", "info", "warning", "error", "critical"])

    return parser


async def run_api_server(host: str, port: int) -> None:
    """Run the API server."""
    import uvicorn
    from src.interfaces.api.main import app

    config = uvicorn.Config(app, host=host, port=port, log_level="info")
    server = uvicorn.Server(config)
    await server.serve()


def main() -> int:
    """Main CLI entry point."""
    parser = create_parser()
    args = parser.parse_args()

    if not args.command:
        parser.print_help()
        return 0

    # Configure logging
    configure_logging()

    if args.command == "api":
        asyncio.run(run_api_server(args.host, args.port))
        return 0

    print(f"Command '{args.command}' executed")
    return 0


if __name__ == "__main__":
    sys.exit(main())
