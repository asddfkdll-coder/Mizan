"""Unit tests for value objects."""
import pytest
from src.domain.value_objects import (
    OperationId,
    WindowId,
    ProcessId,
    ExecutionId,
    ScreenRegion,
    Coordinates,
    ApplicationPath,
)


class TestOperationId:
    def test_create_with_default(self):
        op_id = OperationId()
        assert len(op_id.value) == 36  # UUID length

    def test_create_with_value(self):
        op_id = OperationId("test-123")
        assert op_id.value == "test-123"

    def test_equality(self):
        op_id1 = OperationId("same")
        op_id2 = OperationId("same")
        assert op_id1 == op_id2

    def test_hash(self):
        op_id = OperationId("test")
        assert hash(op_id) == hash("test")


class TestScreenRegion:
    def test_valid_region(self):
        region = ScreenRegion(x=0, y=0, width=100, height=100)
        assert region.center == (50, 50)

    def test_contains_point(self):
        region = ScreenRegion(x=0, y=0, width=100, height=100)
        assert region.contains(50, 50)
        assert not region.contains(150, 150)

    def test_invalid_dimensions(self):
        with pytest.raises(ValueError):
            ScreenRegion(x=0, y=0, width=-1, height=100)


class TestCoordinates:
    def test_create(self):
        coord = Coordinates(x=10, y=20)
        assert coord.x == 10
        assert coord.y == 20

    def test_offset(self):
        coord = Coordinates(x=10, y=20)
        new = coord.offset(5, -5)
        assert new.x == 15
        assert new.y == 15


class TestApplicationPath:
    def test_valid_path(self):
        path = ApplicationPath(path="/usr/bin/app")
        assert path.path == "/usr/bin/app"

    def test_empty_path(self):
        with pytest.raises(ValueError):
            ApplicationPath(path="")
