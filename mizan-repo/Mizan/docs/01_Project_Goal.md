# 01 - Project Goal

## Goal
Build the **Conversation Intelligence Engine (CIE)** for the Mizan project — the first phase of an autonomous AI accountant.

## Why It Exists
The CIE is the foundational layer that enables Mizan to understand Arabic accounting conversations. Without it, no future phase can function. It converts natural language (Arabic) into structured accounting operations that later phases will execute.

## Relationship to Previous Phase
- **Phase 0 (Blueprint)**: Defined the architecture, market analysis, and technical stack.
- **Phase 1 (Current)**: Implements the first functional module — conversation intelligence.

## What It Adds
- Arabic NLP engine (normalization, intent classification, entity extraction)
- Structured accounting operation builder
- Missing field detection and clarifying question generation
- Conversation management (CRUD)
- Accounting entity management (customers, vendors, employees, accounts)
- Audit logging
- Interactive chat UI with real-time operation preview
- Approval workflow for accounting operations

## Success Criteria
- Understand 17+ Arabic accounting operation types
- Extract entities with > 85% accuracy
- Handle dialect variations (Gulf, Egyptian, Levantine)
- Process messages in < 3 seconds
- Generate structured operations ready for Phase 2 execution

## Language
- **Primary**: Arabic (MSA + dialects)
- **Design**: All modules designed for future English Language Pack addition

## Out of Scope
- Computer control (mouse/keyboard)
- Opening accounting software
- Actual transaction execution
- OCR
- Self-learning
- Financial execution
