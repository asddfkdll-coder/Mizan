# Sequence Diagram - Phase 2

## Accounting Engine Processing Flow

---

### Main Flow: Process a Transaction

```
User          Frontend          Backend           Engine           Rules           DB
 │               │                 │                │                │              │
 │── "دفعت 5000  │                 │                │                │              │
 │   ريال إيجار" ▶│                 │                │                │              │
 │               │                 │                │                │              │
 │               │── message.send ─▶│                │                │              │
 │               │                 │                │                │              │
 │               │                 │── processMessage│                │              │
 │               │                 │   (Phase 1 NLP) │                │              │
 │               │                 │◀─ StructuredOp ─│                │              │
 │               │                 │                │                │              │
 │               │                 │── accountingEngine.process ──────▶│              │
 │               │                 │                │                │              │
 │               │                 │                │── classify()    │              │
 │               │                 │                │◀─ classification│              │
 │               │                 │                │                │              │
 │               │                 │                │── mapAccounts()─▶│              │
 │               │                 │                │◀─ account rules │              │
 │               │                 │                │                │              │
 │               │                 │                │── calcAmounts() │              │
 │               │                 │                │◀─ amounts      │              │
 │               │                 │                │                │              │
 │               │                 │                │── buildEntries()│              │
 │               │                 │                │◀─ entries      │              │
 │               │                 │                │                │              │
 │               │                 │                │── validate()  ─▶│              │
 │               │                 │                │◀─ validation   │              │
 │               │                 │                │                │              │
 │               │                 │                │── detectConf()  │              │
 │               │                 │                │── (query DB) ──────────────────▶│
 │               │                 │                │◀─ existing txs │              │
 │               │                 │                │                │              │
 │               │                 │◀─ AccountingTx ─│                │              │
 │               │                 │   + Conflicts   │                │              │
 │               │                 │   + MissingData │                │              │
 │               │                 │   + Decisions   │                │              │
 │               │                 │                │                │              │
 │               │◀─ Display Result│                │                │              │
 │               │                 │                │                │              │
 │── "أوافق"    │                 │                │                │              │
 │───────────────▶│                 │                │              │
 │               │── saveTransaction▶│                │              │
 │               │                 │── INSERT ops ────────────────────────────────▶│
 │               │                 │── INSERT items ──────────────────────────────▶│
 │               │                 │── INSERT audit ──────────────────────────────▶│
 │               │                 │                │                │              │
 │               │◀─ Saved       ──│                │                │              │
 │               │                 │                │                │              │
 │◀─ "تم الحفظ" ─│                 │                │                │              │
 │               │                 │                │                │              │
```

---

### Validation Flow

```
Frontend          Backend           ValidationEngine        Rules
   │                 │                      │                  │
   │── validate() ──▶│                      │                  │
   │                 │── validateTransaction()│                 │
   │                 │                      │                  │
   │                 │                      │── check balance  │
   │                 │                      │── check accounts │
   │                 │                      │── check amounts  │
   │                 │                      │── apply rules  ──▶│
   │                 │                      │◀─ results       │
   │                 │                      │                  │
   │                 │◀─ ValidationResult ──│                  │
   │                 │   (isValid, issues)  │                  │
   │◀─ Display ──────│                      │                  │
```

---

### Conflict Detection Flow

```
Engine           ConflictDetector          DB           Entities
  │                     │                    │             │
  │── detectConflicts()─▶│                   │             │
  │                     │                   │             │
  │                     │── check duplicates │             │
  │                     │── query previous ───────────────▶│
  │                     │◀─ transactions    │             │
  │                     │                   │             │
  │                     │── check amounts   │             │
  │                     │── check parties ────────────────▶│
  │                     │◀─ entities       │             │
  │                     │                   │             │
  │                     │── check dates     │             │
  │                     │── check balance   │             │
  │                     │                   │             │
  │◀─ Conflicts[] ──────│                   │             │
```

---

### Decision Trace Flow

```
Engine Steps      DecisionTracer       Output
    │                  │                 │
    │── classify()     │                 │
    │── logStep() ────▶│                 │
    │                  │                 │
    │── mapAccounts()  │                 │
    │── logStep() ────▶│                 │
    │                  │                 │
    │── calcAmounts()  │                 │
    │── logStep() ────▶│                 │
    │                  │                 │
    │── validate()     │                 │
    │── logStep() ────▶│                 │
    │                  │                 │
    │── buildTrace() ──▶│                 │
    │                  │── compile steps  │
    │                  │── calc confidence│
    │                  │                 │
    │◀─ DecisionTrace ──│                 │
    │                  │                 │
```

---

## State Diagram: Transaction Lifecycle

```
                    ┌──────────┐
                    │   DRAFT  │
                    └────┬─────┘
                         │
              ┌──────────┼──────────┐
              ▼          ▼          ▼
        ┌─────────┐ ┌────────┐ ┌──────────────┐
        │ PENDING │ │ READY  │ │ HAS_WARNINGS │
        │  _INFO  │ │        │ │              │
        └────┬────┘ └───┬────┘ └──────┬───────┘
             │          │             │
             │    ┌─────┘             │
             │    ▼                   │
             │ ┌──────────┐           │
             └▶│          │◀──────────┘
               │ APPROVED │
               └────┬─────┘
                    │
                    ▼
               ┌─────────┐
               │ EXECUTED│ (Phase 3)
               └─────────┘
```

## Status Transitions

| From | To | Trigger |
|------|-----|---------|
| `draft` | `pending_info` | Missing required fields |
| `draft` | `has_warnings` | Validation errors or critical conflicts |
| `draft` | `ready` | All validations pass, no critical conflicts |
| `pending_info` | `ready` | User provides missing data |
| `has_warnings` | `ready` | User acknowledges warnings |
| `ready` | `approved` | User approves transaction |
| `approved` | `executed` | Phase 3 executes in software |
| `ready` | `rejected` | User rejects transaction |
