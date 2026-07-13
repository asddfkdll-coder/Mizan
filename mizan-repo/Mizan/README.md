# Mizan - ميزان

## Autonomous AI Accountant

محرك ذكاء اصطناعي متعدد الوسائط يحلل شاشة الكمبيوتر ويتفاعل مع أي برنامج محاسبي لتنفيذ المهام المحاسبية بشكل مستقل.

---

## Project Phases

| Phase | Name | Status | Description |
|-------|------|--------|-------------|
| Phase 0 | Foundation | ✅ Complete | Project setup, auth, database |
| Phase 1 | Conversation Engine | ✅ Complete | Arabic NLP chat, intent classification |
| **Phase 2** | **Accounting Intelligence** | **✅ Complete** | **Smart accounting engine** |
| Phase 3 | Computer Control | 🔄 Planned | GUI automation for accounting software |
| Phase 4 | Program Integration | 🔄 Planned | QuickBooks, Xero, Sage connectors |
| Phase 5 | Autonomous Execution | 🔄 Planned | Full end-to-end automation |

---

## Phase 2: Accounting Intelligence Engine

### What It Does

Receives structured accounting objects from Phase 1 and:

- ✅ Understands the accounting operation type
- ✅ Validates data correctness
- ✅ Classifies the operation
- ✅ Creates logical double-entry journal entries
- ✅ Detects missing data
- ✅ Detects conflicts and anomalies
- ✅ Prepares for execution in later phases
- ✅ Records decision trace for every action

### What It Does NOT Do (By Design)

- ❌ Does NOT control the computer
- ❌ Does NOT open programs
- ❌ Does NOT enter transactions into accounting software
- ❌ Does NOT execute any actual accounting operations

---

## Supported Operations (العمليات المدعومة)

| Arabic | English | Type Code |
|--------|---------|-----------|
| مصروفات | Expense | `expense` |
| إيرادات | Revenue | `revenue` |
| مشتريات | Purchase | `purchase` |
| مبيعات | Sale | `sale` |
| تحويل | Transfer | `transfer` |
| ديون | Debt | `debt` |
| سلف | Loan | `loan` |
| عهدة | Advance | `advance` |
| مرتبات | Salary | `salary` |
| إيجار | Rent | `rent` |
| فاتورة | Invoice | `invoice` |
| خصم | Discount | `discount` |
| ضريبة | Tax | `tax` |
| تسوية بنكية | Bank Reconcile | `bank_reconcile` |
| إيداع | Deposit | `deposit` |
| سحب | Withdrawal | `withdrawal` |

---

## Architecture

```
┌─────────────────────────────────────────────────────────┐
│  Phase 1: Conversation Engine                            │
│  - Arabic NLP processing                                 │
│  - Intent classification                                 │
│  - Entity extraction                                     │
│  - Output: StructuredOperation                           │
└────────────────────────┬────────────────────────────────┘
                         │
                         ▼
┌─────────────────────────────────────────────────────────┐
│  Phase 2: Accounting Intelligence Engine                 │
│  - Account mapping (78 accounts)                         │
│  - Tax calculation (15% VAT, 2.5% Zakat)               │
│  - Transaction validation                                │
│  - Conflict detection                                    │
│  - Decision tracing                                      │
│  - Output: AccountingTransaction                         │
└────────────────────────┬────────────────────────────────┘
                         │
                         ▼
┌─────────────────────────────────────────────────────────┐
│  Phase 3+: Execution                                     │
│  - Computer control                                      │
│  - Accounting software integration                       │
│  - Autonomous execution                                  │
└─────────────────────────────────────────────────────────┘
```

---

## Quick Start

### Prerequisites
- Node.js 20+
- MySQL database
- npm or yarn

### Installation

```bash
# Clone repository
git clone https://github.com/asddfkdll-coder/Mizan.git
cd Mizan/app

# Install dependencies
npm install

# Set up environment
cp .env.example .env
# Edit .env with your database credentials

# Push database schema
npm run db:push

# Run tests
npm run test

# Start development server
npm run dev
```

### Access the Application

- **Chat Interface**: http://localhost:3000/
- **Accounting Engine**: http://localhost:3000/accounting-engine

---

## Project Structure

```
Mizan/
├── app/
│   ├── api/                    # Backend (tRPC + Hono)
│   │   ├── core/              # Core engines
│   │   │   ├── intelligence/  # Phase 1: NLP engine
│   │   │   └── accounting/    # Phase 2: Accounting engine
│   │   ├── routers/           # tRPC routers
│   │   └── ...
│   ├── src/                   # Frontend (React)
│   │   ├── pages/
│   │   │   ├── ChatPage.tsx
│   │   │   └── AccountingEnginePage.tsx
│   │   └── ...
│   ├── db/                    # Database schema (Drizzle)
│   └── contracts/             # Shared types
├── docs/
│   └── phase2/               # Phase 2 documentation
│       ├── ARCHITECTURE.md
│       ├── API.md
│       ├── SEQUENCE.md
│       └── HANDOVER.md
└── mizan-accounting-engine.skill  # Reusable skill
```

---

## Testing

```bash
# Run all tests
npm run test

# Run specific test suite
npm run test -- accounting-engine
npm run test -- accounting-rules
npm run test -- arabic-scenarios

# Watch mode
npm run test -- --watch
```

### Test Coverage

- **Unit Tests**: Core engine functionality
- **Rules Tests**: All 40+ accounting rules
- **Arabic Scenarios**: Real-world Saudi business transactions
- **Edge Cases**: Error handling, large amounts, fractional amounts

---

## Documentation

### Phase 2 Documents

| Document | Description |
|----------|-------------|
| [ARCHITECTURE.md](docs/phase2/ARCHITECTURE.md) | System design and decisions |
| [API.md](docs/phase2/API.md) | API endpoints reference |
| [SEQUENCE.md](docs/phase2/SEQUENCE.md) | Sequence diagrams |
| [HANDOVER.md](docs/phase2/HANDOVER.md) | Complete handover |

---

## Key Features

### Phase 2 Engine Features

| Feature | Description |
|---------|-------------|
| **Account Mapping** | 40+ rules map operations to correct accounts |
| **VAT Calculation** | Automatic 15% Saudi VAT |
| **Balance Validation** | Ensures debits = credits |
| **Conflict Detection** | Duplicates, mismatches, anomalies |
| **Decision Tracing** | Full audit trail for every decision |
| **Missing Data Detection** | Identifies required fields |
| **Chart of Accounts** | 78 accounts (Saudi GAAP) |
| **Arabic Support** | Full Arabic operation descriptions |

---

## Technology Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 19 + TypeScript + Tailwind CSS + shadcn/ui |
| Backend | Hono + tRPC 11 |
| Database | MySQL + Drizzle ORM |
| Auth | OAuth 2.0 + JWT |
| NLP | Custom Arabic normalizer + rule-based classifier |
| Accounting | Rule-based engine with decision tracing |

---

## License

This project is proprietary and confidential.

---

## Contact

For questions or support, please contact the project maintainer.

**Project**: Mizan - ميزان  
**Phase**: 2 (Accounting Intelligence Engine)  
**Version**: 2.0.0  
**Status**: ✅ Complete
