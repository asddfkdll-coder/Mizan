# 08 - Decision Log

## Decisions Made in Phase 1

### Decision 1: Rule-Based NLP Instead of LLM
- **Date**: 2026-07-12
- **Decision**: Use rule-based NLP (pattern matching) instead of LLM API calls
- **Reason**: Keep response time < 3 seconds, reduce external dependencies, lower cost
- **Consequence**: May require more maintenance as new patterns emerge
- **Future**: LLM integration planned for Phase 2 as enhancement layer

### Decision 2: TiDB/MySQL Instead of PostgreSQL
- **Date**: 2026-07-12
- **Decision**: Continue with TiDB (MySQL-compatible) from Phase 0
- **Reason**: Consistency with Phase 0, JSON column support, managed service
- **Consequence**: Some JSON operations limited compared to PostgreSQL

### Decision 3: JSON Columns for Extracted Data
- **Date**: 2026-07-12
- **Decision**: Use JSON columns for NLP extracted data and conversation context
- **Reason**: Flexibility for evolving data structures, no schema migrations needed
- **Consequence**: Reduced type safety at database level — mitigated by TypeScript interfaces

### Decision 4: Separate Conversation Engine Per Session
- **Date**: 2026-07-12
- **Decision**: Create isolated ConversationEngine instance per conversation
- **Reason**: Maintain context isolation, prevent cross-conversation data leakage
- **Consequence**: Slightly more memory usage

### Decision 5: Zod v4 for Validation
- **Date**: 2026-07-12
- **Decision**: Use Zod v4 (came with init) with record(key, value) syntax
- **Reason**: Type-safe validation, integrates with tRPC
- **Note**: z.record() syntax changed in v4 to require key type

### Decision 6: No Shadcn Components for Chat UI
- **Date**: 2026-07-12
- **Decision**: Build custom chat components instead of using shadcn defaults
- **Reason**: Chat UI requires specific layout (bubbles, RTL support, custom styling)
- **Consequence**: More custom code, but better UX for Arabic

### Decision 7: Operation Approval Workflow
- **Date**: 2026-07-12
- **Decision**: Implement approve/reject workflow even though no execution in Phase 1
- **Reason**: Prepares for Phase 2, builds user trust, maintains audit trail
- **Consequence**: Additional API endpoints and UI components
