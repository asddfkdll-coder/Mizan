# Mizan Phase 3 - API Documentation

## Base URL
```
http://localhost:8765/api/v1
```

## Authentication
Authentication is handled by the main Mizan application. Phase 3 endpoints are internal APIs.

## Endpoints

### Health Check
```
GET /health
```
Response:
```json
{
  "status": "healthy",
  "version": "3.0.0"
}
```

### Applications

#### Register Application
```
POST /applications/register
```
Body:
```json
{
  "name": "notepad",
  "executable_path": "C:\\Windows\\notepad.exe",
  "arguments": []
}
```

#### Launch Application
```
POST /applications/{name}/launch
```

#### Close Application
```
POST /applications/{name}/close
```

#### Get Application Status
```
GET /applications/{name}/status
```

#### List Applications
```
GET /applications/
```

### Windows

#### List Windows
```
GET /windows/
```

#### Focus Window
```
POST /windows/{window_id}/focus
```

#### Minimize Window
```
POST /windows/{window_id}/minimize
```

#### Maximize Window
```
POST /windows/{window_id}/maximize
```

#### Close Window
```
POST /windows/{window_id}/close
```

#### Refresh Windows
```
POST /windows/refresh
```

### Executions

#### Create Execution
```
POST /executions/
```
Body:
```json
{
  "name": "test-workflow",
  "description": "Test workflow",
  "priority": "normal"
}
```

#### Add Step
```
POST /executions/{execution_id}/steps
```
Body:
```json
{
  "step_type": "click",
  "description": "Click button",
  "parameters": {
    "x": 100,
    "y": 200,
    "button": "left"
  }
}
```

#### Start Execution
```
POST /executions/{execution_id}/start
```

#### Cancel Execution
```
POST /executions/{execution_id}/cancel
```

#### Get Execution
```
GET /executions/{execution_id}
```

#### List Executions
```
GET /executions/
```

### Queue

#### Enqueue
```
POST /queue/enqueue
```
Body:
```json
{
  "execution_id": "uuid",
  "priority": "normal"
}
```

#### Dequeue
```
POST /queue/dequeue
```

#### Cancel Item
```
POST /queue/{queue_id}/cancel
```

#### Queue Status
```
GET /queue/status
```

#### List Items
```
GET /queue/
```

### Safety

#### Validate Action
```
POST /safety/validate
```
Body:
```json
{
  "action": "type hello",
  "context": {}
}
```
Response:
```json
{
  "safe": true,
  "reasons": []
}
```

#### List Rules
```
GET /safety/rules
```

#### Add Rule
```
POST /safety/rules
```
Body:
```json
{
  "rule_id": "custom-1",
  "name": "Custom Rule",
  "description": "Blocks custom action",
  "category": "ui_interaction",
  "severity": "blocking",
  "pattern": "forbidden.*action"
}
```

### Logs

#### Get by Time Range
```
GET /logs/time-range?start=2024-01-01T00:00:00&end=2024-01-02T00:00:00
```

#### Get by Level
```
GET /logs/level/{level}
```
Levels: debug, info, warning, error, critical

#### Get by Category
```
GET /logs/category/{category}
```
Categories: application, window, execution, queue, safety, system, user_action

## Response Format

All responses follow this structure:
```json
{
  "success": true,
  "data": { ... },
  "error": null
}
```

Error responses:
```json
{
  "success": false,
  "data": null,
  "error": "Error message"
}
```

## Error Codes

| Status | Description |
|--------|-------------|
| 400 | Bad Request - Invalid parameters |
| 404 | Not Found - Resource not found |
| 409 | Conflict - Resource already exists |
| 422 | Unprocessable Entity - Validation failed |
| 500 | Internal Server Error |
