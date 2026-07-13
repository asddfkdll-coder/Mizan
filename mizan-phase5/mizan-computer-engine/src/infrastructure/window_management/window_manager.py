"""Window Manager - controls window lifecycle and interaction."""
from __future__ import annotations

import asyncio
import platform
from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from typing import Optional


@dataclass(slots=True)
class WindowInfo:
    """Window information."""
    title: str
    process_name: str
    is_active: bool = False
    is_minimized: bool = False
    is_maximized: bool = False
    x: int = 0
    y: int = 0
    width: int = 0
    height: int = 0
    handle: Optional[str] = None


class WindowManager(ABC):
    """Abstract window manager."""

    @abstractmethod
    async def list_windows(self) -> list[WindowInfo]:
        """List all visible windows."""
        pass

    @abstractmethod
    async def focus_window(self, title: str) -> bool:
        """Focus a window by title."""
        pass

    @abstractmethod
    async def minimize_window(self, title: str) -> bool:
        """Minimize a window."""
        pass

    @abstractmethod
    async def maximize_window(self, title: str) -> bool:
        """Maximize a window."""
        pass

    @abstractmethod
    async def close_window(self, title: str) -> bool:
        """Close a window."""
        pass

    @abstractmethod
    async def get_active_window(self) -> Optional[WindowInfo]:
        """Get the currently active window."""
        pass

    @abstractmethod
    async def is_window_visible(self, title: str) -> bool:
        """Check if a window is visible."""
        pass


class WindowsWindowManager(WindowManager):
    """Windows-specific window manager using pywin32."""

    def __init__(self) -> None:
        self._windows: dict[str, WindowInfo] = {}

    async def list_windows(self) -> list[WindowInfo]:
        """List all visible windows."""
        try:
            import win32gui
            import win32process

            windows = []

            def callback(hwnd, extra):
                if not win32gui.IsWindowVisible(hwnd):
                    return
                title = win32gui.GetWindowText(hwnd)
                if not title:
                    return

                try:
                    _, pid = win32process.GetWindowThreadProcessId(hwnd)
                    import psutil
                    process = psutil.Process(pid)
                    process_name = process.name()
                except Exception:
                    process_name = "unknown"

                rect = win32gui.GetWindowRect(hwnd)
                is_minimized = win32gui.IsIconic(hwnd)
                is_maximized = win32gui.IsZoomed(hwnd)
                is_active = hwnd == win32gui.GetForegroundWindow()

                info = WindowInfo(
                    title=title,
                    process_name=process_name,
                    is_active=is_active,
                    is_minimized=is_minimized,
                    is_maximized=is_maximized,
                    x=rect[0],
                    y=rect[1],
                    width=rect[2] - rect[0],
                    height=rect[3] - rect[1],
                    handle=str(hwnd),
                )
                windows.append(info)
                self._windows[title] = info

            win32gui.EnumWindows(callback, None)
            return windows

        except ImportError:
            # Fallback to basic implementation
            return list(self._windows.values())

    async def focus_window(self, title: str) -> bool:
        """Focus a window by title."""
        try:
            import win32gui
            hwnd = self._find_window(title)
            if hwnd:
                win32gui.SetForegroundWindow(hwnd)
                return True
            return False
        except ImportError:
            return False

    async def minimize_window(self, title: str) -> bool:
        """Minimize a window."""
        try:
            import win32gui
            import win32con
            hwnd = self._find_window(title)
            if hwnd:
                win32gui.ShowWindow(hwnd, win32con.SW_MINIMIZE)
                return True
            return False
        except ImportError:
            return False

    async def maximize_window(self, title: str) -> bool:
        """Maximize a window."""
        try:
            import win32gui
            import win32con
            hwnd = self._find_window(title)
            if hwnd:
                win32gui.ShowWindow(hwnd, win32con.SW_MAXIMIZE)
                return True
            return False
        except ImportError:
            return False

    async def close_window(self, title: str) -> bool:
        """Close a window."""
        try:
            import win32gui
            import win32con
            hwnd = self._find_window(title)
            if hwnd:
                win32gui.PostMessage(hwnd, win32con.WM_CLOSE, 0, 0)
                return True
            return False
        except ImportError:
            return False

    async def get_active_window(self) -> Optional[WindowInfo]:
        """Get the currently active window."""
        try:
            import win32gui
            hwnd = win32gui.GetForegroundWindow()
            title = win32gui.GetWindowText(hwnd)
            if title and title in self._windows:
                return self._windows[title]
            return None
        except ImportError:
            return None

    async def is_window_visible(self, title: str) -> bool:
        """Check if a window is visible."""
        try:
            import win32gui
            hwnd = self._find_window(title)
            if hwnd:
                return win32gui.IsWindowVisible(hwnd)
            return False
        except ImportError:
            return title in self._windows

    def _find_window(self, title: str) -> Optional[int]:
        """Find window handle by title."""
        try:
            import win32gui
            hwnd = win32gui.FindWindow(None, title)
            if hwnd == 0:
                # Try partial match
                def callback(hwnd, extra):
                    if title.lower() in win32gui.GetWindowText(hwnd).lower():
                        extra.append(hwnd)
                matches = []
                win32gui.EnumWindows(callback, matches)
                return matches[0] if matches else None
            return hwnd
        except ImportError:
            return None


class LinuxWindowManager(WindowManager):
    """Linux window manager using xdotool or similar."""

    async def list_windows(self) -> list[WindowInfo]:
        """List all visible windows."""
        # Implementation for Linux
        return []

    async def focus_window(self, title: str) -> bool:
        """Focus a window by title."""
        return False

    async def minimize_window(self, title: str) -> bool:
        """Minimize a window."""
        return False

    async def maximize_window(self, title: str) -> bool:
        """Maximize a window."""
        return False

    async def close_window(self, title: str) -> bool:
        """Close a window."""
        return False

    async def get_active_window(self) -> Optional[WindowInfo]:
        """Get the currently active window."""
        return None

    async def is_window_visible(self, title: str) -> bool:
        """Check if a window is visible."""
        return False


def create_window_manager() -> WindowManager:
    """Factory function to create the appropriate window manager."""
    system = platform.system()
    if system == "Windows":
        return WindowsWindowManager()
    elif system == "Linux":
        return LinuxWindowManager()
    else:
        # Default to Windows manager (will use fallback)
        return WindowsWindowManager()
