// ============================================================
// Accounting Rules Specification
// Phase 2: Rules Engine
// ============================================================

import type { OperationType, PartyType } from "../../../types/accounting";

// ============================================================
// Account Mapping Rules
// Maps operation types + context → debit/credit accounts
// ============================================================

export interface AccountMappingRule {
  operationType: OperationType;
  partyType?: PartyType;
  paymentMethod?: string;
  descriptionPattern?: RegExp;
  conditions?: Array<{
    field: string;
    operator: "equals" | "contains" | "matches" | "exists";
    value: unknown;
  }>;
  debitAccount: string;
  debitAccountName: string;
  creditAccount: string;
  creditAccountName: string;
  additionalAccounts?: Array<{
    code: string;
    name: string;
    type: "debit" | "credit";
    amount?: number;
  }>;
  priority: number;
  confidence: number;
}

export const ACCOUNT_MAPPING_RULES: AccountMappingRule[] = [
  // ═══════════════════════════════════════════════════════════
  // EXPENSE (مصروفات)
  // ═══════════════════════════════════════════════════════════
  {
    operationType: "expense",
    paymentMethod: "cash",
    debitAccount: "68001",
    debitAccountName: "مصروفات عامة",
    creditAccount: "11001",
    creditAccountName: "النقدية بالصندوق",
    priority: 100,
    confidence: 0.9,
  },
  {
    operationType: "expense",
    paymentMethod: "bank_transfer",
    debitAccount: "68001",
    debitAccountName: "مصروفات عامة",
    creditAccount: "11002",
    creditAccountName: "النقدية بالبنك",
    priority: 100,
    confidence: 0.9,
  },
  {
    operationType: "expense",
    descriptionPattern: /إيجار|ايجار|كراء/,
    debitAccount: "62001",
    debitAccountName: "مصروف الإيجار",
    creditAccount: "11002",
    creditAccountName: "النقدية بالبنك",
    priority: 200,
    confidence: 0.95,
  },
  {
    operationType: "expense",
    descriptionPattern: /كهرباء/,
    debitAccount: "62002",
    debitAccountName: "مصروف الكهرباء",
    creditAccount: "11002",
    creditAccountName: "النقدية بالبنك",
    priority: 200,
    confidence: 0.95,
  },
  {
    operationType: "expense",
    descriptionPattern: /مياه/,
    debitAccount: "62003",
    debitAccountName: "مصروف المياه",
    creditAccount: "11002",
    creditAccountName: "النقدية بالبنك",
    priority: 200,
    confidence: 0.95,
  },
  {
    operationType: "expense",
    descriptionPattern: /هاتف|إنترنت|نت|اتصالات/,
    debitAccount: "62004",
    debitAccountName: "مصروف الهاتف والإنترنت",
    creditAccount: "11002",
    creditAccountName: "النقدية بالبنك",
    priority: 200,
    confidence: 0.95,
  },
  {
    operationType: "expense",
    descriptionPattern: /راتب|رواتب|مرتب|مرتبات| payroll /i,
    debitAccount: "61001",
    debitAccountName: "مصروف الرواتب",
    creditAccount: "11002",
    creditAccountName: "النقدية بالبنك",
    priority: 200,
    confidence: 0.95,
  },
  {
    operationType: "expense",
    descriptionPattern: /تأمين اجتماعي|تأمينات|تأمين/,
    debitAccount: "61002",
    debitAccountName: "مصروف التأمين الاجتماعي",
    creditAccount: "24002",
    creditAccountName: "التأمين الاجتماعي المستحق",
    priority: 200,
    confidence: 0.95,
  },
  {
    operationType: "expense",
    descriptionPattern: /أوراق|قرطاسية|مكتبية|مستلزمات مكتب/,
    debitAccount: "65001",
    debitAccountName: "مصروفات مكتبية",
    creditAccount: "11002",
    creditAccountName: "النقدية بالبنك",
    priority: 200,
    confidence: 0.9,
  },
  {
    operationType: "expense",
    descriptionPattern: /صيانة|إصلاح|تصليح/,
    debitAccount: "66001",
    debitAccountName: "مصروف صيانة",
    creditAccount: "11002",
    creditAccountName: "النقدية بالبنك",
    priority: 200,
    confidence: 0.9,
  },
  {
    operationType: "expense",
    descriptionPattern: /تسويق|إعلان|إعلانات|marketing/i,
    debitAccount: "67001",
    debitAccountName: "مصروف تسويق وإعلان",
    creditAccount: "11002",
    creditAccountName: "النقدية بالبنك",
    priority: 200,
    confidence: 0.9,
  },
  {
    operationType: "expense",
    descriptionPattern: /سفر|مواصلات|نقل|تنقل/,
    debitAccount: "67002",
    debitAccountName: "مصروف سفر ومواصلات",
    creditAccount: "11002",
    creditAccountName: "النقدية بالبنك",
    priority: 200,
    confidence: 0.9,
  },
  {
    operationType: "expense",
    descriptionPattern: /بنك|فوائد بنكية/,
    debitAccount: "64001",
    debitAccountName: "مصروف البنك",
    creditAccount: "11002",
    creditAccountName: "النقدية بالبنك",
    priority: 200,
    confidence: 0.95,
  },
  {
    operationType: "expense",
    descriptionPattern: /فوائد|فايدة|interest/i,
    debitAccount: "64002",
    debitAccountName: "مصروف الفوائد",
    creditAccount: "11002",
    creditAccountName: "النقدية بالبنك",
    priority: 200,
    confidence: 0.95,
  },
  {
    operationType: "expense",
    descriptionPattern: /استشاري|استشارة|consulting/i,
    debitAccount: "65003",
    debitAccountName: "مصروفات استشارية",
    creditAccount: "11002",
    creditAccountName: "النقدية بالبنك",
    priority: 200,
    confidence: 0.9,
  },
  {
    operationType: "expense",
    descriptionPattern: /قانوني|قانونية|محامي|محاماة/,
    debitAccount: "65002",
    debitAccountName: "مصروفات قانونية",
    creditAccount: "11002",
    creditAccountName: "النقدية بالبنك",
    priority: 200,
    confidence: 0.9,
  },
  {
    operationType: "expense",
    partyType: "vendor",
    debitAccount: "68001",
    debitAccountName: "مصروفات عامة",
    creditAccount: "21001",
    creditAccountName: "الموردون",
    priority: 150,
    confidence: 0.85,
  },

  // ═══════════════════════════════════════════════════════════
  // REVENUE (إيرادات)
  // ═══════════════════════════════════════════════════════════
  {
    operationType: "revenue",
    paymentMethod: "cash",
    debitAccount: "11001",
    debitAccountName: "النقدية بالصندوق",
    creditAccount: "41001",
    creditAccountName: "المبيعات",
    priority: 100,
    confidence: 0.9,
  },
  {
    operationType: "revenue",
    paymentMethod: "bank_transfer",
    debitAccount: "11002",
    debitAccountName: "النقدية بالبنك",
    creditAccount: "41001",
    creditAccountName: "المبيعات",
    priority: 100,
    confidence: 0.9,
  },
  {
    operationType: "revenue",
    partyType: "customer",
    paymentMethod: "cash",
    debitAccount: "11001",
    debitAccountName: "النقدية بالصندوق",
    creditAccount: "12001",
    creditAccountName: "العملاء",
    priority: 150,
    confidence: 0.85,
  },
  {
    operationType: "revenue",
    descriptionPattern: /خدمة|خدمات|service/i,
    debitAccount: "11002",
    debitAccountName: "النقدية بالبنك",
    creditAccount: "42001",
    creditAccountName: "إيرادات الخدمات",
    priority: 200,
    confidence: 0.95,
  },

  // ═══════════════════════════════════════════════════════════
  // PURCHASE (مشتريات)
  // ═══════════════════════════════════════════════════════════
  {
    operationType: "purchase",
    paymentMethod: "cash",
    debitAccount: "51002",
    debitAccountName: "مشتريات",
    creditAccount: "11001",
    creditAccountName: "النقدية بالصندوق",
    priority: 100,
    confidence: 0.9,
  },
  {
    operationType: "purchase",
    paymentMethod: "bank_transfer",
    debitAccount: "51002",
    debitAccountName: "مشتريات",
    creditAccount: "11002",
    creditAccountName: "النقدية بالبنك",
    priority: 100,
    confidence: 0.9,
  },
  {
    operationType: "purchase",
    partyType: "vendor",
    debitAccount: "51002",
    debitAccountName: "مشتريات",
    creditAccount: "21001",
    creditAccountName: "الموردون",
    priority: 150,
    confidence: 0.9,
  },
  {
    operationType: "purchase",
    descriptionPattern: /مخزون|بضاعة|سلع|inventory/i,
    debitAccount: "13001",
    debitAccountName: "المخزون",
    creditAccount: "11002",
    creditAccountName: "النقدية بالبنك",
    priority: 200,
    confidence: 0.95,
  },

  // ═══════════════════════════════════════════════════════════
  // SALE (مبيعات)
  // ═══════════════════════════════════════════════════════════
  {
    operationType: "sale",
    paymentMethod: "cash",
    debitAccount: "11001",
    debitAccountName: "النقدية بالصندوق",
    creditAccount: "41001",
    creditAccountName: "المبيعات",
    priority: 100,
    confidence: 0.9,
  },
  {
    operationType: "sale",
    paymentMethod: "bank_transfer",
    debitAccount: "11002",
    debitAccountName: "النقدية بالبنك",
    creditAccount: "41001",
    creditAccountName: "المبيعات",
    priority: 100,
    confidence: 0.9,
  },
  {
    operationType: "sale",
    partyType: "customer",
    debitAccount: "12001",
    debitAccountName: "العملاء",
    creditAccount: "41001",
    creditAccountName: "المبيعات",
    priority: 150,
    confidence: 0.9,
  },

  // ═══════════════════════════════════════════════════════════
  // TRANSFER (تحويلات)
  // ═══════════════════════════════════════════════════════════
  {
    operationType: "transfer",
    descriptionPattern: /صندوق.*بنك|بنك.*صندوق/,
    debitAccount: "11002",
    debitAccountName: "النقدية بالبنك",
    creditAccount: "11001",
    creditAccountName: "النقدية بالصندوق",
    priority: 200,
    confidence: 0.95,
  },
  {
    operationType: "transfer",
    descriptionPattern: /بنك.*بنك/,
    debitAccount: "11003",
    debitAccountName: "النقدية بالبنك - الرياض",
    creditAccount: "11004",
    creditAccountName: "النقدية بالبنك - الأهلي",
    priority: 200,
    confidence: 0.9,
  },
  {
    operationType: "transfer",
    debitAccount: "11002",
    debitAccountName: "النقدية بالبنك",
    creditAccount: "11001",
    creditAccountName: "النقدية بالصندوق",
    priority: 100,
    confidence: 0.85,
  },

  // ═══════════════════════════════════════════════════════════
  // DEBT (ديون / ذمم)
  // ═══════════════════════════════════════════════════════════
  {
    operationType: "debt",
    descriptionPattern: /علينا|دين.*لنا/,
    debitAccount: "12001",
    debitAccountName: "العملاء",
    creditAccount: "41001",
    creditAccountName: "المبيعات",
    priority: 200,
    confidence: 0.85,
  },
  {
    operationType: "debt",
    descriptionPattern: /لنا|عليهم/,
    debitAccount: "21001",
    debitAccountName: "الموردون",
    creditAccount: "13001",
    creditAccountName: "المخزون",
    priority: 200,
    confidence: 0.85,
  },
  {
    operationType: "debt",
    debitAccount: "12001",
    debitAccountName: "العملاء",
    creditAccount: "41001",
    creditAccountName: "المبيعات",
    priority: 100,
    confidence: 0.75,
  },

  // ═══════════════════════════════════════════════════════════
  // LOAN (سلف)
  // ═══════════════════════════════════════════════════════════
  {
    operationType: "loan",
    descriptionPattern: /سلفة.*موظف|موظف.*سلفة/,
    debitAccount: "92001",
    debitAccountName: "سلف الموظفين",
    creditAccount: "11002",
    creditAccountName: "النقدية بالبنك",
    priority: 200,
    confidence: 0.95,
  },
  {
    operationType: "loan",
    descriptionPattern: /قرض.*بنك|بنك.*قرض/,
    debitAccount: "11002",
    debitAccountName: "النقدية بالبنك",
    creditAccount: "22001",
    creditAccountName: "قروض قصيرة الأجل",
    priority: 200,
    confidence: 0.95,
  },
  {
    operationType: "loan",
    debitAccount: "92001",
    debitAccountName: "سلف الموظفين",
    creditAccount: "11002",
    creditAccountName: "النقدية بالبنك",
    priority: 100,
    confidence: 0.85,
  },

  // ═══════════════════════════════════════════════════════════
  // ADVANCE (عهدة)
  // ═══════════════════════════════════════════════════════════
  {
    operationType: "advance",
    debitAccount: "92002",
    debitAccountName: "عهدة الموظفين",
    creditAccount: "11001",
    creditAccountName: "النقدية بالصندوق",
    priority: 100,
    confidence: 0.9,
  },
  {
    operationType: "advance",
    paymentMethod: "bank_transfer",
    debitAccount: "92002",
    debitAccountName: "عهدة الموظفين",
    creditAccount: "11002",
    creditAccountName: "النقدية بالبنك",
    priority: 100,
    confidence: 0.9,
  },

  // ═══════════════════════════════════════════════════════════
  // SALARY (مرتبات)
  // ═══════════════════════════════════════════════════════════
  {
    operationType: "salary",
    debitAccount: "61001",
    debitAccountName: "مصروف الرواتب",
    creditAccount: "11002",
    creditAccountName: "النقدية بالبنك",
    priority: 100,
    confidence: 0.95,
  },
  {
    operationType: "salary",
    debitAccount: "61001",
    debitAccountName: "مصروف الرواتب",
    creditAccount: "24001",
    creditAccountName: "رواتب مستحقة",
    priority: 150,
    confidence: 0.85,
  },

  // ═══════════════════════════════════════════════════════════
  // RENT (إيجارات)
  // ═══════════════════════════════════════════════════════════
  {
    operationType: "rent",
    paymentMethod: "cash",
    debitAccount: "62001",
    debitAccountName: "مصروف الإيجار",
    creditAccount: "11001",
    creditAccountName: "النقدية بالصندوق",
    priority: 100,
    confidence: 0.95,
  },
  {
    operationType: "rent",
    paymentMethod: "bank_transfer",
    debitAccount: "62001",
    debitAccountName: "مصروف الإيجار",
    creditAccount: "11002",
    creditAccountName: "النقدية بالبنك",
    priority: 100,
    confidence: 0.95,
  },
  {
    operationType: "rent",
    descriptionPattern: /مؤجر|مالك|عقار/,
    debitAccount: "62001",
    debitAccountName: "مصروف الإيجار",
    creditAccount: "21001",
    creditAccountName: "الموردون",
    priority: 150,
    confidence: 0.9,
  },

  // ═══════════════════════════════════════════════════════════
  // INVOICE (فواتير)
  // ═══════════════════════════════════════════════════════════
  {
    operationType: "invoice",
    descriptionPattern: /فاتورة.*شراء|شراء.*فاتورة/,
    debitAccount: "51002",
    debitAccountName: "مشتريات",
    creditAccount: "21001",
    creditAccountName: "الموردون",
    priority: 200,
    confidence: 0.9,
  },
  {
    operationType: "invoice",
    descriptionPattern: /فاتورة.*بيع|بيع.*فاتورة/,
    debitAccount: "12001",
    debitAccountName: "العملاء",
    creditAccount: "41001",
    creditAccountName: "المبيعات",
    priority: 200,
    confidence: 0.9,
  },
  {
    operationType: "invoice",
    debitAccount: "12001",
    debitAccountName: "العملاء",
    creditAccount: "41001",
    creditAccountName: "المبيعات",
    priority: 100,
    confidence: 0.8,
  },

  // ═══════════════════════════════════════════════════════════
  // DISCOUNT (خصومات)
  // ═══════════════════════════════════════════════════════════
  {
    operationType: "discount",
    descriptionPattern: /خصم.*مبيعات|خصم.*عميل/,
    debitAccount: "41004",
    debitAccountName: "خصومات المبيعات",
    creditAccount: "12001",
    creditAccountName: "العملاء",
    priority: 200,
    confidence: 0.9,
  },
  {
    operationType: "discount",
    descriptionPattern: /خصم.*مشتريات|خصم.*مورد/,
    debitAccount: "21001",
    debitAccountName: "الموردون",
    creditAccount: "51003",
    creditAccountName: "مردودات المشتريات",
    priority: 200,
    confidence: 0.9,
  },
  {
    operationType: "discount",
    debitAccount: "41004",
    debitAccountName: "خصومات المبيعات",
    creditAccount: "12001",
    creditAccountName: "العملاء",
    priority: 100,
    confidence: 0.8,
  },

  // ═══════════════════════════════════════════════════════════
  // TAX (ضرائب)
  // ═══════════════════════════════════════════════════════════
  {
    operationType: "tax",
    descriptionPattern: /قيمة مضافة|VAT|ضريبة.*قيمة/,
    debitAccount: "71001",
    debitAccountName: "ضريبة القيمة المضافة",
    creditAccount: "23001",
    creditAccountName: "ضريبة القيمة المضافة المستحقة",
    priority: 200,
    confidence: 0.95,
  },
  {
    operationType: "tax",
    descriptionPattern: /دخل|ضريبة.*دخل/,
    debitAccount: "71002",
    debitAccountName: "ضريبة الدخل",
    creditAccount: "23003",
    creditAccountName: "ضريبة الاستقطاع المستحقة",
    priority: 200,
    confidence: 0.95,
  },
  {
    operationType: "tax",
    descriptionPattern: /زكاة|زكاه/,
    debitAccount: "71003",
    debitAccountName: "زكاة",
    creditAccount: "23001",
    creditAccountName: "ضريبة القيمة المضافة المستحقة",
    priority: 200,
    confidence: 0.95,
  },
  {
    operationType: "tax",
    debitAccount: "71001",
    debitAccountName: "ضريبة القيمة المضافة",
    creditAccount: "23001",
    creditAccountName: "ضريبة القيمة المضافة المستحقة",
    priority: 100,
    confidence: 0.85,
  },

  // ═══════════════════════════════════════════════════════════
  // BANK RECONCILE (تسوية بنكية)
  // ═══════════════════════════════════════════════════════════
  {
    operationType: "bank_reconcile",
    debitAccount: "93001",
    debitAccountName: "حساب التسويات البنكية",
    creditAccount: "11002",
    creditAccountName: "النقدية بالبنك",
    priority: 100,
    confidence: 0.85,
  },

  // ═══════════════════════════════════════════════════════════
  // DEPOSIT (إيداع)
  // ═══════════════════════════════════════════════════════════
  {
    operationType: "deposit",
    debitAccount: "11002",
    debitAccountName: "النقدية بالبنك",
    creditAccount: "11001",
    creditAccountName: "النقدية بالصندوق",
    priority: 100,
    confidence: 0.95,
  },

  // ═══════════════════════════════════════════════════════════
  // WITHDRAWAL (سحب)
  // ═══════════════════════════════════════════════════════════
  {
    operationType: "withdrawal",
    debitAccount: "11001",
    debitAccountName: "النقدية بالصندوق",
    creditAccount: "11002",
    creditAccountName: "النقدية بالبنك",
    priority: 100,
    confidence: 0.95,
  },

  // ═══════════════════════════════════════════════════════════
  // UNKNOWN (افتراضي)
  // ═══════════════════════════════════════════════════════════
  {
    operationType: "unknown",
    debitAccount: "68001",
    debitAccountName: "مصروفات عامة",
    creditAccount: "11002",
    creditAccountName: "النقدية بالبنك",
    priority: 0,
    confidence: 0.5,
  },
];

// ============================================================
// Tax Rules
// ============================================================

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

export const TAX_RULES: TaxRule[] = [
  {
    taxType: "vat_15",
    rate: 0.15,
    appliesTo: ["sale", "purchase", "expense", "revenue", "invoice"],
  },
  {
    taxType: "vat_exempt",
    rate: 0,
    appliesTo: ["transfer", "salary", "loan", "advance", "rent", "bank_reconcile"],
  },
  {
    taxType: "withholding_10",
    rate: 0.10,
    appliesTo: ["expense"],
    conditions: [{ field: "category", operator: "equals", value: "contractor" }],
  },
  {
    taxType: "zakat_2_5",
    rate: 0.025,
    appliesTo: ["tax"],
    conditions: [{ field: "taxType", operator: "equals", value: "zakat" }],
  },
];

// ============================================================
// Validation Rules
// ============================================================

export interface ValidationRule {
  code: string;
  name: string;
  description: string;
  appliesTo: OperationType[];
  severity: "error" | "warning" | "info";
  validate: (context: {
    operation: StructuredOperation;
    entries: Array<{ accountCode: string; entryType: string; amount: number }>;
  }) => boolean;
  message: string;
  suggestedFix?: string;
}

import type { StructuredOperation } from "../../../types/accounting";

export const VALIDATION_RULES: ValidationRule[] = [
  {
    code: "VAL-001",
    name: "amount_positive",
    description: "المبلغ يجب أن يكون أكبر من صفر",
    appliesTo: ["expense", "revenue", "purchase", "sale", "transfer", "loan", "advance", "salary", "rent", "invoice", "discount", "tax", "deposit", "withdrawal"],
    severity: "error",
    validate: (ctx) => (ctx.operation.amount?.value || 0) > 0,
    message: "المبلغ غير صالح أو مفقود",
    suggestedFix: "تحديد المبلغ بدقة",
  },
  {
    code: "VAL-002",
    name: "balanced_entries",
    description: "القيد المحاسبي يجب أن يكون متوازناً",
    appliesTo: ["expense", "revenue", "purchase", "sale", "transfer", "loan", "advance", "salary", "rent", "invoice", "discount", "tax", "deposit", "withdrawal"],
    severity: "error",
    validate: (ctx) => {
      const debits = ctx.entries.filter((e) => e.entryType === "debit").reduce((s, e) => s + e.amount, 0);
      const credits = ctx.entries.filter((e) => e.entryType === "credit").reduce((s, e) => s + e.amount, 0);
      return Math.abs(debits - credits) < 0.01;
    },
    message: "القيد المحاسبي غير متوازن",
    suggestedFix: "مراجعة حسابات المدين والدائن",
  },
  {
    code: "VAL-003",
    name: "valid_accounts",
    description: "جميع الحسابات يجب أن تكون موجودة في شجرة الحسابات",
    appliesTo: ["expense", "revenue", "purchase", "sale", "transfer", "loan", "advance", "salary", "rent", "invoice", "discount", "tax", "deposit", "withdrawal", "debt", "bank_reconcile"],
    severity: "error",
    validate: (ctx) => {
      const validCodes = new Set([
        "11001", "11002", "11003", "11004", "12001", "12002", "12003",
        "13001", "13002", "14001", "15001", "15002", "15003", "15004",
        "15005", "15006", "16001", "16002", "21001", "21002", "22001",
        "22002", "23001", "23002", "23003", "24001", "24002", "25001",
        "26001", "31001", "32001", "32002", "33001", "34001", "41001",
        "41002", "41003", "41004", "42001", "43001", "43002", "51001",
        "51002", "51003", "51004", "61001", "61002", "61003", "62001",
        "62002", "62003", "62004", "63001", "64001", "64002", "65001",
        "65002", "65003", "66001", "67001", "67002", "68001", "71001",
        "71002", "71003", "71004", "91001", "92001", "92002", "93001",
      ]);
      return ctx.entries.every((e) => validCodes.has(e.accountCode));
    },
    message: "حساب محاسبي غير معروف",
    suggestedFix: "التحقق من رقم الحساب في شجرة الحسابات",
  },
  {
    code: "VAL-004",
    name: "party_specified",
    description: "يجب تحديد الطرف في العمليات المالية",
    appliesTo: ["expense", "revenue", "purchase", "sale", "loan", "advance", "salary"],
    severity: "warning",
    validate: (ctx) => !!ctx.operation.party?.name,
    message: "لم يتم تحديد الطرف المتعامل",
    suggestedFix: "إضافة اسم العميل أو المورد أو الموظف",
  },
  {
    code: "VAL-005",
    name: "date_specified",
    description: "يُفضل تحديد تاريخ العملية",
    appliesTo: ["expense", "revenue", "purchase", "sale", "transfer", "loan", "advance", "salary", "rent", "invoice", "tax"],
    severity: "info",
    validate: (ctx) => !!ctx.operation.date,
    message: "لم يتم تحديد تاريخ العملية - سيتم استخدام تاريخ اليوم",
    suggestedFix: "تحديد تاريخ العملية",
  },
  {
    code: "VAL-006",
    name: "description_present",
    description: "يُفضل إضافة وصف للعملية",
    appliesTo: ["expense", "revenue", "purchase", "sale", "transfer", "loan", "advance", "salary", "rent", "invoice", "discount", "tax"],
    severity: "info",
    validate: (ctx) => !!ctx.operation.description && ctx.operation.description.length > 3,
    message: "الوصف قصير أو مفقود",
    suggestedFix: "إضافة وصف توضيحي للعملية",
  },
  {
    code: "VAL-007",
    name: "currency_valid",
    description: "العملة يجب أن تكون معروفة",
    appliesTo: ["expense", "revenue", "purchase", "sale", "transfer", "loan", "advance", "salary", "rent", "invoice", "discount", "tax", "deposit", "withdrawal"],
    severity: "warning",
    validate: (ctx) => {
      const validCurrencies = ["SAR", "USD", "EUR", "GBP", "AED", "KWD", "BHD", "QAR", "OMR"];
      return validCurrencies.includes(ctx.operation.amount?.currency || "SAR");
    },
    message: "عملة غير شائعة",
    suggestedFix: "التحقق من رمز العملة",
  },
  {
    code: "VAL-008",
    name: "minimum_entries",
    description: "القيد يجب أن يحتوي على مدين واحد على الأقل ودائن واحد على الأقل",
    appliesTo: ["expense", "revenue", "purchase", "sale", "transfer", "loan", "advance", "salary", "rent", "invoice", "discount", "tax", "deposit", "withdrawal"],
    severity: "error",
    validate: (ctx) => {
      const hasDebit = ctx.entries.some((e) => e.entryType === "debit");
      const hasCredit = ctx.entries.some((e) => e.entryType === "credit");
      return hasDebit && hasCredit;
    },
    message: "القيد يجب أن يحتوي على جانب مدين وجانب دائن",
    suggestedFix: "إضافة حساب مدين وحساب دائن",
  },
  {
    code: "VAL-009",
    name: "tax_consistency",
    description: "الضريبة يجب أن تكون متسقة مع نوع العملية",
    appliesTo: ["sale", "purchase", "expense", "revenue", "invoice"],
    severity: "warning",
    validate: (ctx) => {
      const taxInfo = ctx.operation.taxInfo as Record<string, unknown> | undefined;
      if (!taxInfo) return true; // No tax is OK
      const rate = taxInfo.rate as number;
      return rate >= 0 && rate <= 1;
    },
    message: "نسبة الضريبة غير صالحة",
    suggestedFix: "التحقق من نسبة الضريبة (0-100%)",
  },
  {
    code: "VAL-010",
    name: "reference_format",
    description: "المرجع يجب أن يكون بتنسيق صالح",
    appliesTo: ["expense", "revenue", "purchase", "sale", "invoice", "tax"],
    severity: "info",
    validate: (ctx) => {
      const ref = ctx.operation.reference;
      if (!ref) return true;
      return ref.length >= 2 && ref.length <= 100;
    },
    message: "رقم المرجع طويل جداً أو قصير جداً",
    suggestedFix: "استخدام مرجع بين 2-100 حرف",
  },
];

// ============================================================
// Missing Fields Detection Rules
// ============================================================

export interface MissingFieldRule {
  operationType: OperationType;
  field: string;
  priority: "required" | "recommended" | "optional";
  question: string;
  example?: string;
  condition?: (op: StructuredOperation) => boolean;
}

export const MISSING_FIELD_RULES: MissingFieldRule[] = [
  // EXPENSE
  { operationType: "expense", field: "amount", priority: "required", question: "ما هو المبلغ المدفوع؟", example: "5000 ريال" },
  { operationType: "expense", field: "party", priority: "recommended", question: "من المستفيد / المورد؟", example: "شركة الكهرباء" },
  { operationType: "expense", field: "paymentMethod", priority: "recommended", question: "ما طريقة الدفع؟", example: "تحويل بنكي / نقداً" },
  { operationType: "expense", field: "date", priority: "recommended", question: "ما تاريخ الدفع؟" },
  { operationType: "expense", field: "description", priority: "recommended", question: "ما وصف المصروف؟" },

  // REVENUE
  { operationType: "revenue", field: "amount", priority: "required", question: "ما هو المبلغ المستلم؟", example: "10000 ريال" },
  { operationType: "revenue", field: "party", priority: "required", question: "من الذي دفع؟", example: "عميل أحمد" },
  { operationType: "revenue", field: "paymentMethod", priority: "recommended", question: "ما طريقة التحصيل؟" },

  // PURCHASE
  { operationType: "purchase", field: "amount", priority: "required", question: "ما إجمالي قيمة المشتريات؟" },
  { operationType: "purchase", field: "party", priority: "required", question: "من المورد؟" },

  // SALE
  { operationType: "sale", field: "amount", priority: "required", question: "ما إجمالي قيمة المبيعات؟" },
  { operationType: "sale", field: "party", priority: "required", question: "من العميل؟" },

  // TRANSFER
  { operationType: "transfer", field: "amount", priority: "required", question: "ما المبلغ المحول؟" },
  { operationType: "transfer", field: "fromAccount", priority: "required", question: "من أي حساب؟" },
  { operationType: "transfer", field: "toAccount", priority: "required", question: "إلى أي حساب؟" },

  // LOAN
  { operationType: "loan", field: "amount", priority: "required", question: "ما مبلغ السلفة؟" },
  { operationType: "loan", field: "party", priority: "required", question: "لمن السلفة؟" },

  // ADVANCE
  { operationType: "advance", field: "amount", priority: "required", question: "ما مبلغ العهدة؟" },
  { operationType: "advance", field: "party", priority: "required", question: "لمن العهدة؟" },

  // SALARY
  { operationType: "salary", field: "amount", priority: "required", question: "ما مبلغ الراتب؟" },
  { operationType: "salary", field: "party", priority: "required", question: "لأي موظف؟" },
  { operationType: "salary", field: "month", priority: "recommended", question: "لأي شهر؟" },

  // RENT
  { operationType: "rent", field: "amount", priority: "required", question: "ما مبلغ الإيجار؟" },
  { operationType: "rent", field: "property", priority: "recommended", question: "ما العقار المؤجر؟" },

  // TAX
  { operationType: "tax", field: "amount", priority: "required", question: "ما مبلغ الضريبة؟" },
  { operationType: "tax", field: "taxType", priority: "required", question: "ما نوع الضريبة؟", example: "قيمة مضافة / دخل / زكاة" },

  // UNKNOWN
  { operationType: "unknown", field: "operationType", priority: "required", question: "ما نوع العملية؟" },
  { operationType: "unknown", field: "amount", priority: "required", question: "ما المبلغ؟" },
];

// ============================================================
// Helper: Get missing fields for operation type
// ============================================================
export function getMissingFieldRules(operationType: OperationType): MissingFieldRule[] {
  return MISSING_FIELD_RULES.filter((r) => r.operationType === operationType);
}
