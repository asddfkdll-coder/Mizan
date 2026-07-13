# Mizan Phase 3 - Testing Strategy

## Test Levels

### Unit Tests
- **Scope**: Individual classes and functions
- **Location**: `tests/unit/`
- **Naming**: `test_*.py`
- **Execution**: `pytest -m unit`
- **Coverage Target**: 80%+

### Integration Tests
- **Scope**: Multiple components working together
- **Location**: `tests/integration/`
- **Naming**: `test_integration_*.py`
- **Execution**: `pytest -m integration`
- **Coverage Target**: Key workflows

### Execution Tests
- **Scope**: Execution engine behavior
- **Location**: `tests/execution/`
- **Naming**: `test_execution_*.py`
- **Execution**: `pytest -m execution`
- **Coverage Target**: All step types, retry, cancel, pause

### Regression Tests
- **Scope**: Backward compatibility
- **Location**: `tests/regression/`
- **Naming**: `test_regression_*.py`
- **Execution**: `pytest -m regression`
- **Coverage Target**: All public APIs

## Test Categories

| Category | Priority | Count |
|----------|----------|-------|
| Unit - Domain | High | 30+ |
| Unit - Application | High | 15+ |
| Unit - Infrastructure | High | 20+ |
| Integration | Medium | 10+ |
| Execution | Medium | 8+ |
| Regression | Medium | 10+ |

## Running Tests

```bash
# All tests
pytest

# With coverage
pytest --cov=src --cov-report=html

# Specific markers
pytest -m unit
pytest -m integration
pytest -m execution
pytest -m regression

# Verbose
pytest -v

# Parallel execution
pytest -x -n auto
```

## Test Data

Tests use:
- Mocks for external dependencies
- In-memory repositories
- Fake event bus
- Stub loggers

## Continuous Integration

Recommended CI pipeline:
1. Lint (ruff, mypy)
2. Unit tests
3. Integration tests
4. Coverage check (80% threshold)
5. Security scan (bandit, safety)
