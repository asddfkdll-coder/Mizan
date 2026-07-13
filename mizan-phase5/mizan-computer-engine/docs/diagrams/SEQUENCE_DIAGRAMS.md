# Mizan Phase 3 - Sequence Diagrams

## Application Launch Sequence

```
User/API     Use Case    App Manager    OS/Process    Repository    Logger
  |             |             |             |             |             |
  |--launch---->|             |             |             |             |
  |             |--launch---->|             |             |             |
  |             |             |--create---->|             |             |
  |             |             |<--PID-------|             |             |
  |             |<--process---|             |             |             |
  |             |--save--------------------->|             |             |
  |             |<--saved----|             |             |             |
  |             |--log----------------------|------------->|             |
  |             |<--logged---|             |             |             |
  |<--result----|             |             |             |             |
  |             |             |             |             |             |
```

## Execution Workflow Sequence

```
User/API     Use Case    Exec Engine    Repository    Event Bus    Logger
  |             |             |             |             |             |
  |--create---->|             |             |             |             |
  |             |--save--------------------->|             |             |
  |             |<--saved----|             |             |             |
  |<--created---|             |             |             |             |
  |             |             |             |             |             |
  |--add step-->|             |             |             |             |
  |             |--save--------------------->|             |             |
  |             |<--saved----|             |             |             |
  |<--step added|             |             |             |             |
  |             |             |             |             |             |
  |--start----->|             |             |             |             |
  |             |--run------->|             |             |             |
  |             |             |--execute step             |             |
  |             |             |--publish event----------->|             |
  |             |             |--log----------------------------------->|
  |             |             |--execute step             |             |
  |             |             |--publish event----------->|             |
  |             |             |--complete                 |             |
  |             |             |--publish event----------->|             |
  |             |<--completed-|             |             |             |
  |<--completed-|             |             |             |             |
  |             |             |             |             |             |
```

## Safety Validation Sequence

```
User/API     Use Case    Safety Layer    Rules DB    Logger
  |             |             |             |             |
  |--validate-->|             |             |             |
  |             |--validate-->|             |             |
  |             |             |--check---->|             |
  |             |             |<--rules----|             |
  |             |             |--match pattern           |
  |             |             |--log--------------------->|
  |             |             |<--logged---|             |
  |             |<--result----|             |             |
  |<--result----|             |             |             |
  |             |             |             |             |
```

## Queue Processing Sequence

```
Queue Manager    Repository    Exec Engine    Event Bus    Logger
      |              |              |              |              |
      |--enqueue---->|              |              |              |
      |<--saved------|              |              |              |
      |--log-------------------------------------->|              |
      |              |              |              |              |
      |--dequeue---->|              |              |              |
      |<--execution--|              |              |              |
      |              |              |              |              |
      |--submit------|------------->|              |              |
      |              |              |--run steps---|              |
      |              |              |--events--------------------->|
      |              |              |--complete---|              |
      |              |              |              |              |
      |--complete----|              |              |              |
      |--log-------------------------------------->|              |
      |              |              |              |              |
```

## Error Recovery Sequence

```
Exec Engine    Step    Safety    Retry Logic    Event Bus    Logger
      |          |         |           |              |          |
      |--execute->|         |           |              |          |
      |          |--fail---|           |              |          |
      |<--error---|         |           |              |          |
      |--can retry?         |           |              |          |
      |          |          |--check-->|              |          |
      |          |          |<--yes----|              |          |
      |--wait------------------------->|              |          |
      |--execute->|         |           |              |          |
      |          |--fail---|           |              |          |
      |<--error---|         |           |              |          |
      |--retries exhausted              |              |          |
      |--publish event--------------------------------->|          |
      |--log----------------------------------------------------->|
      |--fail execution                 |              |          |
      |                                 |              |          |
```
