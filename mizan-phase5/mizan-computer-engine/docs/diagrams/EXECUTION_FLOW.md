# Mizan Phase 3 - Execution Flow

## Normal Execution Flow

1. **Request Received**
   - API endpoint receives execution request
   - Request validated and converted to DTO

2. **Use Case Processing**
   - Use case creates domain objects
   - Validates business rules
   - Calls domain services

3. **Safety Validation**
   - Action checked against safety rules
   - If unsafe: blocked, logged, error returned
   - If safe: continues to execution

4. **Queue Placement**
   - Execution added to priority queue
   - Dependencies checked
   - Position determined by priority

5. **Execution**
   - Queue dequeues execution
   - ExecutionEngine runs steps sequentially
   - Each step validated before execution
   - Events published for each step
   - Activity logged

6. **Completion**
   - Final status determined
   - Completion event published
   - Results returned
   - Cleanup performed

## Error Flow

1. **Step Failure**
   - Error caught by ExecutionEngine
   - Retry attempted (up to max_retries)
   - Each retry logged

2. **Retry Exhaustion**
   - All retries used
   - Execution marked as FAILED
   - Error event published
   - Error logged

3. **Cancellation**
   - Cancel request received
   - Execution marked for cancellation
   - Current step completes (if possible)
   - Execution marked as CANCELLED
   - Cancel event published

## Pause/Resume Flow

1. **Pause**
   - Pause request received
   - Execution status set to PAUSED
   - Current step completes
   - Execution waits

2. **Resume**
   - Resume request received
   - Execution status set to RUNNING
   - Next step begins
   - Normal flow continues
