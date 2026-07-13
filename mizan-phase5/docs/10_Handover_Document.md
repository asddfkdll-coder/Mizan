# 10 - Handover Document

## Phase Summary
Phase 1 of the Mizan project implements the **Conversation Intelligence Engine (CIE)** — an Arabic-first NLP system that understands accounting conversations and converts them into structured operations.

## Key Files

### Backend Core
- `api/core/intelligence/conversation-engine.ts` — Main orchestrator
- `api/core/nlp/arabic-normalizer.ts` — Text normalization & number parsing
- `api/core/nlp/intent-classifier.ts` — 17-type operation classification
- `api/core/nlp/entity-extractor.ts` — Entity extraction engine
- `api/types/accounting.ts` — Shared type definitions

### Backend API (tRPC Routers)
- `api/routers/conversation-router.ts` — Conversation CRUD
- `api/routers/message-router.ts` — Message processing with NLP
- `api/routers/accounting-router.ts` — Operation CRUD + approval
- `api/routers/entity-router.ts` — Entity management

### Frontend
- `src/pages/ChatPage.tsx` — Main chat interface
- `src/components/chat/ChatMessage.tsx` — Message bubble
- `src/components/chat/ChatInput.tsx` — Input component
- `src/components/chat/ConversationSidebar.tsx` — Conversation list
- `src/components/accounting/OperationPreview.tsx` — Operation card

### Database
- `db/schema.ts` — All 7 tables with indexes

### Tests
- `api/core/nlp/__tests__/arabic-normalizer.test.ts`
- `api/core/nlp/__tests__/intent-classifier.test.ts`
- `api/core/nlp/__tests__/entity-extractor.test.ts`

### Documentation
- `docs/01_Project_Goal.md` through `docs/10_Handover_Document.md`

## Dependencies
- React 19 + TypeScript + Vite
- Tailwind CSS + shadcn/ui
- tRPC 11.x + Hono + Zod
- Drizzle ORM + MySQL/TiDB
- Lucide React (icons)

## Open Issues
1. **Voice input**: UI button exists but not functional — needs STT integration
2. **Real-time updates**: Currently polls, needs WebSocket for live updates
3. **Number ambiguity**: "خمسة آلاف ومئة" parsed as 5000 + 100 = 5100 (may need context)
4. **Dialect coverage**: Gulf and Egyptian well-covered, Levantine/Maghrebi need expansion

## Phase 2 Requirements
1. Integrate Playwright for computer control
2. Add accounting software connectors (QuickBooks, Xero, Sage)
3. Deploy local LLM (Llama 3.1 70B) for enhanced understanding
4. Implement self-learning from user corrections
5. Execute approved operations in accounting software
6. Add OCR for document processing
7. Implement scheduler for nighttime execution

## How to Continue
1. Review `docs/04_Architecture_Update.md` for architecture details
2. Review `docs/05_API_Changes.md` for API specifications
3. Start Phase 2 with `Computer Use` module
4. All Phase 1 code is in `api/` and `src/` directories
5. Database schema can be extended with Phase 2 tables

## Quick Start
```bash
cd /mnt/agents/output/app
npm install
npm run db:push
npm run dev
# Open http://localhost:3000
```

## Contact
Mizan Development Team
Phase 1 — July 2026
