# 02 - Implementation Prompt

## Role
You are a senior full-stack engineer specializing in Arabic NLP, accounting systems, and modular architecture.

## Goal
Implement Phase 1 of the Mizan project: the Conversation Intelligence Engine.

## Scope
- Backend: Arabic NLP pipeline, conversation engine, tRPC API, database schema
- Frontend: Chat UI, operation preview, conversation management
- Tests: Unit tests for NLP, integration tests for conversation flow
- Documentation: Architecture docs, API specs, flow diagrams

## Constraints
- No computer control (mouse/keyboard) — this is conversation-only
- No transaction execution — only understanding and structuring
- No OCR or vision processing
- Arabic-first design, but architect for future English support
- Modular architecture — every module replaceable
- All decisions must align with Phase 0 blueprint

## Deliverables
1. Database schema (conversations, messages, operations, entities, audit logs)
2. Arabic NLP modules (normalizer, intent classifier, entity extractor)
3. Conversation Intelligence Engine (orchestrator)
4. tRPC routers (conversation, message, accounting, entity)
5. React frontend (chat interface, operation preview, sidebar)
6. Unit tests (NLP engine, entity extraction, intent classification)
7. Documentation (design doc, architecture, API spec)

## Quality Standards
- TypeScript strict mode compliance
- No `any` types
- Full type safety via tRPC + Drizzle ORM
- Arabic text handling throughout
- Response time < 3 seconds
- Confidence scoring for all extractions
- Missing field detection

## Arabic Language Requirements
- Support MSA + Gulf, Egyptian, Levantine dialects
- Handle misspellings and abbreviations
- Normalize Arabic-Indic digits (٠١٢٣٤٥٦٧٨٩)
- Handle written numbers (خمسة آلاف = 5000)
- Currency detection (ريال, دولار, درهم)
- Flexible account naming
