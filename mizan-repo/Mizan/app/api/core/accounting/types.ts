// ============================================================
// Accounting Engine Types
// Phase 2: Accounting Intelligence Engine
// ============================================================

import type {
  OperationType,
  PartyType,
  StructuredOperation,
  ExtractedAmount,
  ExtractedParty,
} from "../../types/accounting";

// ============================================================
// Core Transaction Types
// ============================================================

export type TransactionStatus =
  | "draft"
  | "validating"
  | "pending_info"
  | "has_warnings"
  | "ready"
  | "approved"
  | "rejected"
  | "cancelled";

export type DebitCredit = "debit" | "credit";

export interface TransactionEntry {
  id: string;
  accountCode: string;
  accountName: string;
  entryType: DebitCredit;
  amount: number;
  currency: string;
  description: string;
  reference?: string;
  lineNumber: number;
}

export interface AccountingTransaction {
  id: string;
  operationType: OperationType;
  status: TransactionStatus;

  // Header
  transactionDate: string; // ISO date
  accountingPeriod: string; // YYYY-MM
  fiscalYear: string; // YYYY
  reference: string;
  description: string;

  // Financial
  entries: TransactionEntry[];
  totalDebit: number;
  totalCredit: number;
  isBalanced: boolean;
  currency: string;

  // Party
  partyType?: PartyType;
  partyName?: string;
  partyId?: number;

  // Tax
  taxAmount?: number;
  taxRate?: number;
  taxableAmount?: number;

  // Classification
  category?: string;
  subcategory?: string;
  tags: string[];

  // Validation
  validationResult: ValidationResult;
  decisionTrace: DecisionTrace;

  // Audit
  createdAt: string;
  updatedAt: string;
  createdBy?: number;
  approvedBy?: number;
  approvedAt?: string;

  // Source
  sourceConversationId?: number;
  sourceMessageId?: number;
  rawExtraction?: Record<string, unknown>;
}

// ============================================================
// Validation Types
// ============================================================

export type ValidationSeverity = "error" | "warning" | "info";

export interface ValidationIssue {
  code: string;
  field: string;
  message: string;
  severity: ValidationSeverity;
  details?: Record<string, unknown>;
  suggestedFix?: string;
}

export interface ValidationResult {
  isValid: boolean;
  canProceed: boolean;
  issues: ValidationIssue[];
  errors: ValidationIssue[];
  warnings: ValidationIssue[];
  infos: ValidationIssue[];
  checkedAt: string;
  checkedBy: string; // engine version
}

// ============================================================
// Decision Trace Types
// ============================================================

export interface DecisionStep {
  step: string; // step name
  timestamp: string;
  input: Record<string, unknown>;
  output: Record<string, unknown>;
  reason: string; // human-readable reason
  rule?: string; // rule applied
  confidence: number;
}

export interface DecisionTrace {
  traceId: string;
  startedAt: string;
  completedAt: string;
  steps: DecisionStep[];
  finalDecision: string;
  overallConfidence: number;
  engineVersion: string;
}

// ============================================================
// Conflict Detection
// ============================================================

export type ConflictType =
  | "duplicate_transaction"
  | "amount_mismatch"
  | "party_mismatch"
  | "date_anomaly"
  | "balance_imbalance"
  | "account_not_found"
  | "tax_inconsistency"
  | "currency_mismatch";

export interface Conflict {
  id: string;
  type: ConflictType;
  severity: "critical" | "high" | "medium" | "low";
  message: string;
  field: string;
  expectedValue?: unknown;
  actualValue?: unknown;
  suggestedResolution?: string;
  autoResolvable: boolean;
}

// ============================================================
// Accounting Rules
// ============================================================

export interface AccountMappingRule {
  operationType: OperationType;
  partyType?: PartyType;
  paymentMethod?: string;
  descriptionPattern?: RegExp;

  debitAccount: string;
  debitAccountName: string;
  creditAccount: string;
  creditAccountName: string;

  conditions?: Array<{
    field: string;
    operator: "equals" | "contains" | "matches" | "exists";
    value: unknown;
  }>;

  priority: number;
  confidence: number;
}

export interface TaxRule {
  taxType: string;
  rate: number;
  appliesTo: OperationType[];
  conditions?: Array<{
    field: string;
    operator: string;
    value: unknown;
  }>;
}

// ============================================================
// Engine Input/Output
// ============================================================

export interface AccountingEngineInput {
  structuredOperation: StructuredOperation;
  conversationId?: number;
  messageId?: number;
  userId?: number;
  existingEntities?: Array<{
    id: number;
    name: string;
    entityType: string;
    aliases?: string[];
  }>;
  previousTransactions?: Array<{
    id: number;
    reference: string;
    amount: string;
    transactionDate: Date;
    partyName?: string;
  }>;
  context?: Record<string, unknown>;
}

export interface AccountingEngineOutput {
  transaction: AccountingTransaction;
  missingDataRequests: MissingDataRequest[];
  conflicts: Conflict[];
  suggestedActions: SuggestedAction[];
  processingTimeMs: number;
}

export interface MissingDataRequest {
  field: string;
  question: string;
  priority: "required" | "recommended" | "optional";
  example?: string;
  whyNeeded: string;
}

export interface SuggestedAction {
  action: string;
  description: string;
  confidence: number;
  autoApplicable: boolean;
}

// ============================================================
// Chart of Accounts (Standard Saudi COA)
// ============================================================

export interface ChartOfAccountsEntry {
  code: string;
  nameAr: string;
  nameEn: string;
  category: string;
  subcategory: string;
  normalBalance: DebitCredit;
  isActive: boolean;
}

export const DEFAULT_CHART_OF_ACCOUNTS: ChartOfAccountsEntry[] = [
  // Assets (1xxxx)
  { code: "11001", nameAr: "النقدية بالصندوق", nameEn: "Cash on Hand", category: "assets", subcategory: "current_assets", normalBalance: "debit", isActive: true },
  { code: "11002", nameAr: "النقدية بالبنك", nameEn: "Cash at Bank", category: "assets", subcategory: "current_assets", normalBalance: "debit", isActive: true },
  { code: "11003", nameAr: "النقدية بالبنك - الرياض", nameEn: "Cash at Bank - Riyad", category: "assets", subcategory: "current_assets", normalBalance: "debit", isActive: true },
  { code: "11004", nameAr: "النقدية بالبنك - الأهلي", nameEn: "Cash at Bank - AlAhli", category: "assets", subcategory: "current_assets", normalBalance: "debit", isActive: true },
  { code: "12001", nameAr: "العملاء", nameEn: "Accounts Receivable", category: "assets", subcategory: "current_assets", normalBalance: "debit", isActive: true },
  { code: "12002", nameAr: "أوراق القبض", nameEn: "Notes Receivable", category: "assets", subcategory: "current_assets", normalBalance: "debit", isActive: true },
  { code: "12003", nameAr: "مخصص الديون المشكوك فيها", nameEn: "Allowance for Doubtful Debts", category: "assets", subcategory: "current_assets", normalBalance: "credit", isActive: true },
  { code: "13001", nameAr: "المخزون", nameEn: "Inventory", category: "assets", subcategory: "current_assets", normalBalance: "debit", isActive: true },
  { code: "13002", nameAr: "بضاعة آخر المدة", nameEn: "Ending Inventory", category: "assets", subcategory: "current_assets", normalBalance: "debit", isActive: true },
  { code: "14001", nameAr: "مصروفات مدفوعة مقدماً", nameEn: "Prepaid Expenses", category: "assets", subcategory: "current_assets", normalBalance: "debit", isActive: true },
  { code: "15001", nameAr: "الأراضي", nameEn: "Land", category: "assets", subcategory: "fixed_assets", normalBalance: "debit", isActive: true },
  { code: "15002", nameAr: "المباني", nameEn: "Buildings", category: "assets", subcategory: "fixed_assets", normalBalance: "debit", isActive: true },
  { code: "15003", nameAr: "آلات ومعدات", nameEn: "Machinery & Equipment", category: "assets", subcategory: "fixed_assets", normalBalance: "debit", isActive: true },
  { code: "15004", nameAr: "سيارات", nameEn: "Vehicles", category: "assets", subcategory: "fixed_assets", normalBalance: "debit", isActive: true },
  { code: "15005", nameAr: "أثاث ومفروشات", nameEn: "Furniture & Fixtures", category: "assets", subcategory: "fixed_assets", normalBalance: "debit", isActive: true },
  { code: "15006", nameAr: "مجمع الإهلاك", nameEn: "Accumulated Depreciation", category: "assets", subcategory: "fixed_assets", normalBalance: "credit", isActive: true },
  { code: "16001", nameAr: "براءات اختراع", nameEn: "Patents", category: "assets", subcategory: "intangible_assets", normalBalance: "debit", isActive: true },
  { code: "16002", nameAr: "علامات تجارية", nameEn: "Trademarks", category: "assets", subcategory: "intangible_assets", normalBalance: "debit", isActive: true },

  // Liabilities (2xxxx)
  { code: "21001", nameAr: "الموردون", nameEn: "Accounts Payable", category: "liabilities", subcategory: "current_liabilities", normalBalance: "credit", isActive: true },
  { code: "21002", nameAr: "أوراق الدفع", nameEn: "Notes Payable", category: "liabilities", subcategory: "current_liabilities", normalBalance: "credit", isActive: true },
  { code: "22001", nameAr: "قروض قصيرة الأجل", nameEn: "Short-term Loans", category: "liabilities", subcategory: "current_liabilities", normalBalance: "credit", isActive: true },
  { code: "22002", nameAr: "جزء طويل الأجل من القروض", nameEn: "Current Portion of Long-term Debt", category: "liabilities", subcategory: "current_liabilities", normalBalance: "credit", isActive: true },
  { code: "23001", nameAr: "ضريبة القيمة المضافة المستحقة", nameEn: "VAT Payable", category: "liabilities", subcategory: "current_liabilities", normalBalance: "credit", isActive: true },
  { code: "23002", nameAr: "ضريبة القيمة المضافة المستردة", nameEn: "VAT Recoverable", category: "liabilities", subcategory: "current_liabilities", normalBalance: "debit", isActive: true },
  { code: "23003", nameAr: "ضريبة الاستقطاع المستحقة", nameEn: "Withholding Tax Payable", category: "liabilities", subcategory: "current_liabilities", normalBalance: "credit", isActive: true },
  { code: "24001", nameAr: "رواتب مستحقة", nameEn: "Salaries Payable", category: "liabilities", subcategory: "current_liabilities", normalBalance: "credit", isActive: true },
  { code: "24002", nameAr: "التأمين الاجتماعي المستحق", nameEn: "Social Insurance Payable", category: "liabilities", subcategory: "current_liabilities", normalBalance: "credit", isActive: true },
  { code: "25001", nameAr: "إيرادات غير مكتسبة", nameEn: "Unearned Revenue", category: "liabilities", subcategory: "current_liabilities", normalBalance: "credit", isActive: true },
  { code: "26001", nameAr: "قروض طويلة الأجل", nameEn: "Long-term Loans", category: "liabilities", subcategory: "long_term_liabilities", normalBalance: "credit", isActive: true },

  // Equity (3xxxx)
  { code: "31001", nameAr: "رأس المال", nameEn: "Capital", category: "equity", subcategory: "owners_equity", normalBalance: "credit", isActive: true },
  { code: "32001", nameAr: "الأرباح المحتجزة", nameEn: "Retained Earnings", category: "equity", subcategory: "owners_equity", normalBalance: "credit", isActive: true },
  { code: "32002", nameAr: "أرباح السنة الحالية", nameEn: "Current Year Earnings", category: "equity", subcategory: "owners_equity", normalBalance: "credit", isActive: true },
  { code: "33001", nameAr: "الأرباح والخسائر", nameEn: "Profit & Loss", category: "equity", subcategory: "owners_equity", normalBalance: "credit", isActive: true },
  { code: "34001", nameAr: "جاري المالك", nameEn: "Owner's Drawings", category: "equity", subcategory: "owners_equity", normalBalance: "debit", isActive: true },

  // Revenue (4xxxx)
  { code: "41001", nameAr: "المبيعات", nameEn: "Sales Revenue", category: "revenue", subcategory: "operating_revenue", normalBalance: "credit", isActive: true },
  { code: "41002", nameAr: "مردودات المبيعات", nameEn: "Sales Returns", category: "revenue", subcategory: "operating_revenue", normalBalance: "debit", isActive: true },
  { code: "41003", nameAr: "مسموحات المبيعات", nameEn: "Sales Allowances", category: "revenue", subcategory: "operating_revenue", normalBalance: "debit", isActive: true },
  { code: "41004", nameAr: "خصومات المبيعات", nameEn: "Sales Discounts", category: "revenue", subcategory: "operating_revenue", normalBalance: "debit", isActive: true },
  { code: "42001", nameAr: "إيرادات الخدمات", nameEn: "Service Revenue", category: "revenue", subcategory: "operating_revenue", normalBalance: "credit", isActive: true },
  { code: "43001", nameAr: "إيرادات أخرى", nameEn: "Other Revenue", category: "revenue", subcategory: "other_revenue", normalBalance: "credit", isActive: true },
  { code: "43002", nameAr: "أرباح رأسمالية", nameEn: "Capital Gains", category: "revenue", subcategory: "other_revenue", normalBalance: "credit", isActive: true },

  // Cost of Sales (5xxxx)
  { code: "51001", nameAr: "تكلفة البضاعة المباعة", nameEn: "Cost of Goods Sold", category: "cogs", subcategory: "direct_costs", normalBalance: "debit", isActive: true },
  { code: "51002", nameAr: "مشتريات", nameEn: "Purchases", category: "cogs", subcategory: "direct_costs", normalBalance: "debit", isActive: true },
  { code: "51003", nameAr: "مردودات المشتريات", nameEn: "Purchase Returns", category: "cogs", subcategory: "direct_costs", normalBalance: "credit", isActive: true },
  { code: "51004", nameAr: "مصاريف نقل المشتريات", nameEn: "Freight-in", category: "cogs", subcategory: "direct_costs", normalBalance: "debit", isActive: true },

  // Operating Expenses (6xxxx)
  { code: "61001", nameAr: "مصروف الرواتب", nameEn: "Salaries Expense", category: "expenses", subcategory: "operating_expenses", normalBalance: "debit", isActive: true },
  { code: "61002", nameAr: "مصروف التأمين الاجتماعي", nameEn: "Social Insurance Expense", category: "expenses", subcategory: "operating_expenses", normalBalance: "debit", isActive: true },
  { code: "61003", nameAr: "مصروف مكافآت", nameEn: "Bonuses Expense", category: "expenses", subcategory: "operating_expenses", normalBalance: "debit", isActive: true },
  { code: "62001", nameAr: "مصروف الإيجار", nameEn: "Rent Expense", category: "expenses", subcategory: "operating_expenses", normalBalance: "debit", isActive: true },
  { code: "62002", nameAr: "مصروف الكهرباء", nameEn: "Electricity Expense", category: "expenses", subcategory: "operating_expenses", normalBalance: "debit", isActive: true },
  { code: "62003", nameAr: "مصروف المياه", nameEn: "Water Expense", category: "expenses", subcategory: "operating_expenses", normalBalance: "debit", isActive: true },
  { code: "62004", nameAr: "مصروف الهاتف والإنترنت", nameEn: "Telecom Expense", category: "expenses", subcategory: "operating_expenses", normalBalance: "debit", isActive: true },
  { code: "63001", nameAr: "مصروف الإهلاك", nameEn: "Depreciation Expense", category: "expenses", subcategory: "operating_expenses", normalBalance: "debit", isActive: true },
  { code: "64001", nameAr: "مصروف البنك", nameEn: "Bank Charges", category: "expenses", subcategory: "operating_expenses", normalBalance: "debit", isActive: true },
  { code: "64002", nameAr: "مصروف الفوائد", nameEn: "Interest Expense", category: "expenses", subcategory: "operating_expenses", normalBalance: "debit", isActive: true },
  { code: "65001", nameAr: "مصروفات مكتبية", nameEn: "Office Supplies", category: "expenses", subcategory: "operating_expenses", normalBalance: "debit", isActive: true },
  { code: "65002", nameAr: "مصروفات قانونية", nameEn: "Legal Fees", category: "expenses", subcategory: "operating_expenses", normalBalance: "debit", isActive: true },
  { code: "65003", nameAr: "مصروفات استشارية", nameEn: "Consulting Fees", category: "expenses", subcategory: "operating_expenses", normalBalance: "debit", isActive: true },
  { code: "66001", nameAr: "مصروف صيانة", nameEn: "Maintenance Expense", category: "expenses", subcategory: "operating_expenses", normalBalance: "debit", isActive: true },
  { code: "67001", nameAr: "مصروف تسويق وإعلان", nameEn: "Marketing Expense", category: "expenses", subcategory: "operating_expenses", normalBalance: "debit", isActive: true },
  { code: "67002", nameAr: "مصروف سفر ومواصلات", nameEn: "Travel Expense", category: "expenses", subcategory: "operating_expenses", normalBalance: "debit", isActive: true },
  { code: "68001", nameAr: "مصروفات عامة", nameEn: "General Expenses", category: "expenses", subcategory: "operating_expenses", normalBalance: "debit", isActive: true },

  // Tax Expenses (7xxxx)
  { code: "71001", nameAr: "ضريبة القيمة المضافة", nameEn: "VAT Expense", category: "expenses", subcategory: "tax_expenses", normalBalance: "debit", isActive: true },
  { code: "71002", nameAr: "ضريبة الدخل", nameEn: "Income Tax", category: "expenses", subcategory: "tax_expenses", normalBalance: "debit", isActive: true },
  { code: "71003", nameAr: "زكاة", nameEn: "Zakat", category: "expenses", subcategory: "tax_expenses", normalBalance: "debit", isActive: true },
  { code: "71004", nameAr: "ضريبة الاستقطاع", nameEn: "Withholding Tax", category: "expenses", subcategory: "tax_expenses", normalBalance: "debit", isActive: true },

  // Subsidiary Accounts (9xxxx)
  { code: "91001", nameAr: "الصندوق", nameEn: "Cash Box", category: "subsidiary", subcategory: "cash_accounts", normalBalance: "debit", isActive: true },
  { code: "92001", nameAr: "سلف الموظفين", nameEn: "Employee Advances", category: "subsidiary", subcategory: "employee_accounts", normalBalance: "debit", isActive: true },
  { code: "92002", nameAr: "عهدة الموظفين", nameEn: "Employee Custody", category: "subsidiary", subcategory: "employee_accounts", normalBalance: "debit", isActive: true },
  { code: "93001", nameAr: "حساب التسويات البنكية", nameEn: "Bank Reconciliation", category: "subsidiary", subcategory: "reconciliation", normalBalance: "debit", isActive: true },
];
