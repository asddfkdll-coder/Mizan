// ============================================================
// Entity Extractor for Arabic Accounting Text
// Extracts: amounts, dates, parties, accounts, descriptions
// ============================================================

import {
  normalizeArabicText,
  extractNumbers,
  normalizeCurrency,
} from "./arabic-normalizer";
import type {
  ExtractedAmount,
  ExtractedDate,
  ExtractedParty,
  PartyType,
  MissingField,
  StructuredOperation,
} from "../../types/accounting";

// ============================================================
// Amount Extraction
// ============================================================
export function extractAmounts(text: string): ExtractedAmount[] {
  const numbers = extractNumbers(text);
  const currency = normalizeCurrency(text);

  return numbers.map((n) => ({
    value: n.value,
    currency: currency.currency,
    originalText: n.original,
    confidence: currency.confidence * 0.9,
  }));
}

// ============================================================
// Date Extraction
// ============================================================
const MONTH_NAMES: Record<string, number> = {
  "يناير": 1, "كانون\s+الثاني": 1, "كانون\s+ثان": 1,
  "فبراير": 2, "شباط": 2,
  "مارس": 3, "اذار": 3, "آذار": 3,
  "ابريل": 4, "أبريل": 4, "نيسان": 4,
  "مايو": 5, "أيار": 5,
  "يونيو": 6, "حزيران": 6, "يونيه": 6,
  "يوليو": 7, "تموز": 7, "يوليه": 7,
  "اغسطس": 8, "أغسطس": 8, "اب": 8, "آب": 8,
  "سبتمبر": 9, "ايلول": 9, "أيلول": 9,
  "اكتوبر": 10, "أكتوبر": 10, "تشرين\s+أول": 10, "تشرين\s+الاول": 10,
  "نوفمبر": 11, "تشرين\s+ثاني": 11, "تشرين\s+الثاني": 11,
  "ديسمبر": 12, "كانون\s+أول": 12, "كانون\s+الاول": 12,
};

const RELATIVE_DATE_PATTERNS: Array<{ pattern: RegExp; handler: (match: RegExpMatchArray) => Date | null }> = [
  // اليوم
  { pattern: /اليوم|اليووم|اليوما/, handler: () => new Date() },
  // أمس
  { pattern: /أمس|امس|امبارح|أمبارح/, handler: () => { const d = new Date(); d.setDate(d.getDate() - 1); return d; } },
  // أول أمس
  { pattern: /أول\s+أمس|أول\s+امس|قبل\s+امبارح/, handler: () => { const d = new Date(); d.setDate(d.getDate() - 2); return d; } },
  // هذا الأسبوع
  { pattern: /هذا\s+الأسبوع|هذا\s+الاسبوع/, handler: () => new Date() },
  // الأسبوع الماضي
  { pattern: /الأسبوع\s+الماضي|الاسبوع\s+الماضي/, handler: () => { const d = new Date(); d.setDate(d.getDate() - 7); return d; } },
  // هذا الشهر
  { pattern: /هذا\s+الشهر/, handler: () => new Date() },
  // الشهر الماضي
  { pattern: /الشهر\s+الماضي/, handler: () => { const d = new Date(); d.setMonth(d.getMonth() - 1); return d; } },
  // السنة الماضية
  { pattern: /السنة\s+الماضية|السنه\s+الماضية|العام\s+الماضي|السنة\s+الي\s+فاتت/, handler: () => { const d = new Date(); d.setFullYear(d.getFullYear() - 1); return d; } },
  // منذ X أيام
  { pattern: /منذ\s+(\d+)\s+يوم|من\s+(\d+)\s+يوم|قبل\s+(\d+)\s+يوم/, handler: (m) => { const days = parseInt(m[1] || m[2] || m[3]); if (isNaN(days)) return null; const d = new Date(); d.setDate(d.getDate() - days); return d; } },
  // منذ X أسابيع
  { pattern: /منذ\s+(\d+)\s+أسبوع|من\s+(\d+)\s+اسبوع/, handler: (m) => { const weeks = parseInt(m[1] || m[2]); if (isNaN(weeks)) return null; const d = new Date(); d.setDate(d.getDate() - weeks * 7); return d; } },
];

export function extractDates(text: string): ExtractedDate[] {
  const results: ExtractedDate[] = [];
  const normalized = normalizeArabicText(text);

  // Pattern 1: Relative dates
  for (const { pattern, handler } of RELATIVE_DATE_PATTERNS) {
    const match = normalized.match(pattern);
    if (match) {
      const date = handler(match);
      if (date) {
        results.push({
          value: date,
          originalText: match[0],
          isApproximate: true,
          confidence: 0.8,
        });
      }
    }
  }

  // Pattern 2: DD/MM/YYYY or DD-MM-YYYY
  const datePattern1 = /(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{2,4})/g;
  let m: RegExpExecArray | null;
  while ((m = datePattern1.exec(text)) !== null) {
    const day = parseInt(m[1]);
    const month = parseInt(m[2]);
    const year = m[3].length === 2 ? 2000 + parseInt(m[3]) : parseInt(m[3]);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      results.push({
        value: new Date(year, month - 1, day),
        originalText: m[0],
        isApproximate: false,
        confidence: 0.9,
      });
    }
  }

  // Pattern 3: "DD month YYYY" (Arabic)
  for (const [monthName, monthNum] of Object.entries(MONTH_NAMES)) {
    const pattern = new RegExp(`(\\d{1,2})\\s+${monthName}\\s+(\\d{2,4})`, "g");
    while ((m = pattern.exec(normalized)) !== null) {
      const day = parseInt(m[1]);
      const year = m[2].length === 2 ? 2000 + parseInt(m[2]) : parseInt(m[2]);
      if (day >= 1 && day <= 31) {
        results.push({
          value: new Date(year, monthNum - 1, day),
          originalText: m[0],
          isApproximate: false,
          confidence: 0.95,
        });
      }
    }
  }

  // Pattern 4: "month DD, YYYY"
  for (const [monthName, monthNum] of Object.entries(MONTH_NAMES)) {
    const pattern = new RegExp(`${monthName}\\s+(\\d{1,2})[,،]?\\s+(\\d{2,4})`, "g");
    while ((m = pattern.exec(normalized)) !== null) {
      const day = parseInt(m[1]);
      const year = m[2].length === 2 ? 2000 + parseInt(m[2]) : parseInt(m[2]);
      if (day >= 1 && day <= 31) {
        results.push({
          value: new Date(year, monthNum - 1, day),
          originalText: m[0],
          isApproximate: false,
          confidence: 0.95,
        });
      }
    }
  }

  return results;
}

// ============================================================
// Party Extraction
// ============================================================
const PARTY_PATTERNS: Array<{
  type: PartyType;
  patterns: RegExp[];
  weight: number;
}> = [
  {
    type: "customer",
    patterns: [
      /عميل\s+(.{2,50}?)(?:\s|$|,|،)/,
      /العميل\s+(.{2,50}?)(?:\s|$|,|،)/,
      /من\s+العميل\s+(.{2,50}?)(?:\s|$|,|،)/,
    ],
    weight: 0.9,
  },
  {
    type: "vendor",
    patterns: [
      /مورد\s+(.{2,50}?)(?:\s|$|,|،)/,
      /المورد\s+(.{2,50}?)(?:\s|$|,|،)/,
      /من\s+المورد\s+(.{2,50}?)(?:\s|$|,|،)/,
      /شركة\s+(.{2,50}?)(?:\s|$|,|،)/,
    ],
    weight: 0.9,
  },
  {
    type: "employee",
    patterns: [
      /موظف\s+(.{2,50}?)(?:\s|$|,|،)/,
      /الموظف\s+(.{2,50}?)(?:\s|$|,|،)/,
      /للموظف\s+(.{2,50}?)(?:\s|$|,|،)/,
      /الأستاذ\s+(.{2,50}?)(?:\s|$|,|،)/,
      /أستاذ\s+(.{2,50}?)(?:\s|$|,|،)/,
      /السيد\s+(.{2,50}?)(?:\s|$|,|،)/,
    ],
    weight: 0.85,
  },
  {
    type: "bank",
    patterns: [
      /بنك\s+(.{2,50}?)(?:\s|$|,|،)/,
      /البنك\s+(.{2,50}?)(?:\s|$|,|،)/,
      /من\s+بنك\s+(.{2,50}?)(?:\s|$|,|،)/,
      /حساب\s+(.{2,50}?)(?:\s|$|,|،)/,
    ],
    weight: 0.85,
  },
];

export function extractParties(text: string): ExtractedParty[] {
  const normalized = normalizeArabicText(text);
  const results: ExtractedParty[] = [];

  for (const { type, patterns, weight } of PARTY_PATTERNS) {
    for (const pattern of patterns) {
      const match = normalized.match(pattern);
      if (match && match[1]) {
        const name = match[1].trim();
        if (name.length >= 2 && name.length <= 100) {
          results.push({
            name,
            type,
            confidence: weight,
          });
        }
      }
    }
  }

  // Also check for named entities after "من" or "ل"
  const fromPattern = /(?:من|ل|إلى|الي)\s+(.{2,50}?)(?:\s+(?:مبلغ|مبلغ|مبلغ|فاتورة|مبلغ|amount|payment|bill|$|,|،))/i;
  const fromMatch = normalized.match(fromPattern);
  if (fromMatch && fromMatch[1]) {
    const name = fromMatch[1].trim();
    if (!results.some((r) => r.name === name)) {
      results.push({
        name,
        type: "other",
        confidence: 0.6,
      });
    }
  }

  return results;
}

// ============================================================
// Payment Method Extraction
// ============================================================
export function extractPaymentMethod(text: string): { method: string; confidence: number } {
  const normalized = normalizeArabicText(text).toLowerCase();

  if (/(?:تحويل\s+)?بنكي|تحويل|حوالة|حواله/.test(normalized)) return { method: "bank_transfer", confidence: 0.95 };
  if (/كاش|كاش|نقد|نقدي|نقود|صندوق/.test(normalized)) return { method: "cash", confidence: 0.95 };
  if (/فيزا|فيزا|ماستركارد|credit\s+card|كرت\s+ائتمان/.test(normalized)) return { method: "credit_card", confidence: 0.9 };
  if (/(?:atm|صراف\s+آلي|ماكينة)/i.test(normalized)) return { method: "atm", confidence: 0.9 };
  if (/شيك|صك|check|cheque/.test(normalized)) return { method: "check", confidence: 0.9 };
  if (/مدى|مدي|debit|ماستر/.test(normalized)) return { method: "debit_card", confidence: 0.85 };
  if (/ستي\s+باي|stcpay|stp|apple\s+pay/.test(normalized)) return { method: "online_payment", confidence: 0.9 };

  return { method: "unknown", confidence: 0.3 };
}

// ============================================================
// Account Detection
// ============================================================
export function extractAccounts(text: string): { debit?: string; credit?: string } {
  const normalized = normalizeArabicText(text);
  const result: { debit?: string; credit?: string } = {};

  const debitPatterns = [
    /من\s+حساب\s+(.{2,50}?)(?:\s|$|,|،)/,
    /من\s+(.{2,30}?)(?:\s|$|,|،)/,
    /مدين\s+(.{2,30}?)(?:\s|$|,|،)/,
    /من\s+(.{2,30}?)(?:\s+إلى|\s+الي)/,
  ];

  const creditPatterns = [
    /إلى\s+حساب\s+(.{2,50}?)(?:\s|$|,|،)/,
    /الي\s+حساب\s+(.{2,50}?)(?:\s|$|,|،)/,
    /إلى\s+(.{2,30}?)(?:\s|$|,|،)/,
    /الي\s+(.{2,30}?)(?:\s|$|,|،)/,
    /دائن\s+(.{2,30}?)(?:\s|$|,|،)/,
    /لحساب\s+(.{2,50}?)(?:\s|$|,|،)/,
  ];

  for (const pattern of debitPatterns) {
    const match = normalized.match(pattern);
    if (match && match[1]) {
      result.debit = match[1].trim();
      break;
    }
  }

  for (const pattern of creditPatterns) {
    const match = normalized.match(pattern);
    if (match && match[1]) {
      result.credit = match[1].trim();
      break;
    }
  }

  return result;
}

// ============================================================
// Description Extraction
// ============================================================
export function extractDescription(text: string, _intentType: string): string | undefined {
  const normalized = normalizeArabicText(text);

  // Remove amount patterns
  let desc = normalized.replace(/\d{1,3}(?:,\d{3})*(?:\.\d+)?|\d+(?:\.\d+)?/g, "");

  // Remove common accounting verbs
  const verbs = [
    "دفعت", "دفعنا", "صرفت", "صرفنا", "استلمت", "استلمنا",
    "حولت", "حولنا", "شراء", "شرت", "بيع", "بعت", "اشترى", "اشترينا",
    "سويت", "سوينا", "عملت", "عملنا",
  ];
  for (const verb of verbs) {
    desc = desc.replace(new RegExp(verb, "g"), "");
  }

  // Clean up
  desc = desc.replace(/\s+/g, " ").trim();

  if (desc.length < 3) return undefined;

  // Extract meaningful phrase after the verb
  const descMatch = normalized.match(/\S+\s+\S+\s+(.{5,200})/);
  if (descMatch) {
    return descMatch[1].trim();
  }

  return desc.length > 200 ? desc.substring(0, 200) : desc;
}

// ============================================================
// Missing Fields Detection
// ============================================================
const REQUIRED_FIELDS: Record<string, MissingField[]> = {
  expense: [
    { field: "amount", question: "ما هو المبلغ المدفوع؟", priority: "required", example: "مثال: 5000 ريال" },
    { field: "paymentMethod", question: "ما هي طريقة الدفع؟", priority: "required", example: "نقداً / تحويل بنكي / بطاقة" },
    { field: "date", question: "ما هو تاريخ الدفع؟", priority: "recommended", example: "اليوم / أمس / تاريخ محدد" },
    { field: "description", question: "ما هو وصف المصروف؟", priority: "recommended", example: "إيجار مكتب، كهرباء، إلخ" },
    { field: "party", question: "من المستفيد / المورد؟", priority: "recommended", example: "اسم المورد أو الشركة" },
  ],
  revenue: [
    { field: "amount", question: "ما هو المبلغ المستلم؟", priority: "required", example: "10000 ريال" },
    { field: "party", question: "من الذي دفع؟", priority: "required", example: "اسم العميل" },
    { field: "paymentMethod", question: "ما هي طريقة التحصيل؟", priority: "recommended" },
    { field: "date", question: "ما هو تاريخ الاستلام؟", priority: "recommended" },
  ],
  purchase: [
    { field: "amount", question: "ما هو إجمالي قيمة المشتريات؟", priority: "required" },
    { field: "party", question: "من المورد؟", priority: "required" },
    { field: "items", question: "ما هي الأصناف المشتراة؟", priority: "recommended" },
    { field: "paymentMethod", question: "طريقة الدفع؟", priority: "recommended" },
    { field: "date", question: "تاريخ الشراء؟", priority: "recommended" },
  ],
  sale: [
    { field: "amount", question: "ما هو إجمالي قيمة المبيعات؟", priority: "required" },
    { field: "party", question: "من العميل؟", priority: "required" },
    { field: "items", question: "ما هي الأصناف المباعة؟", priority: "recommended" },
    { field: "paymentMethod", question: "طريقة الدفع؟", priority: "recommended" },
  ],
  transfer: [
    { field: "amount", question: "ما هو المبلغ المحول؟", priority: "required" },
    { field: "fromAccount", question: "من أي حساب؟", priority: "required" },
    { field: "toAccount", question: "إلى أي حساب؟", priority: "required" },
    { field: "date", question: "تاريخ التحويل؟", priority: "recommended" },
  ],
  debt: [
    { field: "amount", question: "ما هو مبلغ الدين؟", priority: "required" },
    { field: "party", question: "من المدين / الدائن؟", priority: "required" },
    { field: "dueDate", question: "تاريخ الاستحقاق؟", priority: "recommended" },
  ],
  loan: [
    { field: "amount", question: "ما هو مبلغ السلفة؟", priority: "required" },
    { field: "party", question: "لمن السلفة؟", priority: "required" },
    { field: "repaymentTerms", question: "شروط السداد؟", priority: "recommended" },
  ],
  advance: [
    { field: "amount", question: "ما هو مبلغ العهدة؟", priority: "required" },
    { field: "party", question: "لمن العهدة؟", priority: "required" },
    { field: "purpose", question: "ما هو الغرض من العهدة؟", priority: "recommended" },
  ],
  salary: [
    { field: "amount", question: "ما هو مبلغ الراتب؟", priority: "required" },
    { field: "party", question: "لأي موظف؟", priority: "required" },
    { field: "month", question: "لأي شهر؟", priority: "recommended" },
    { field: "deductions", question: "هل هناك استقطاعات؟", priority: "optional" },
  ],
  rent: [
    { field: "amount", question: "ما هو مبلغ الإيجار؟", priority: "required" },
    { field: "property", question: "ما هو العقار المؤجر؟", priority: "recommended" },
    { field: "landlord", question: "من المؤجر؟", priority: "recommended" },
    { field: "period", question: "لأي فترة؟", priority: "recommended" },
  ],
  invoice: [
    { field: "amount", question: "ما هو إجمالي الفاتورة؟", priority: "required" },
    { field: "party", question: "اسم العميل / المورد؟", priority: "required" },
    { field: "invoiceNumber", question: "رقم الفاتورة؟", priority: "recommended" },
    { field: "items", question: "بنود الفاتورة؟", priority: "recommended" },
    { field: "tax", question: "هل تشمل الضريبة؟", priority: "optional" },
  ],
  discount: [
    { field: "amount", question: "ما هو مبلغ الخصم؟", priority: "required" },
    { field: "percentage", question: "أو ما هي نسبة الخصم؟", priority: "required" },
    { field: "party", question: "لمن الخصم؟", priority: "recommended" },
    { field: "reason", question: "ما هو سبب الخصم؟", priority: "optional" },
  ],
  tax: [
    { field: "amount", question: "ما هو مبلغ الضريبة؟", priority: "required" },
    { field: "taxType", question: "ما نوع الضريبة؟", priority: "required", example: "قيمة مضافة / دخل / زكاة" },
    { field: "period", question: "الفترة الضريبية؟", priority: "recommended" },
  ],
  bank_reconcile: [
    { field: "bankStatement", question: "ما هو رصيد كشف الحساب؟", priority: "required" },
    { field: "bookBalance", question: "ما هو الرصيد المحاسبي؟", priority: "required" },
    { field: "bankName", question: "ما اسم البنك؟", priority: "recommended" },
  ],
  deposit: [
    { field: "amount", question: "ما هو المبلغ المودع؟", priority: "required" },
    { field: "toAccount", question: "في أي حساب؟", priority: "required" },
    { field: "source", question: "مصدر المبلغ؟", priority: "recommended" },
  ],
  withdrawal: [
    { field: "amount", question: "ما هو المبلغ المسحوب؟", priority: "required" },
    { field: "fromAccount", question: "من أي حساب؟", priority: "required" },
    { field: "purpose", question: "الغرض من السحب؟", priority: "recommended" },
  ],
  unknown: [
    { field: "operationType", question: "ما نوع العملية التي تريد تسجيلها؟", priority: "required" },
    { field: "amount", question: "ما هو المبلغ؟", priority: "required" },
    { field: "description", question: "هل يمكنك وصف العملية بمزيد من التفصيل؟", priority: "recommended" },
  ],
};

export function detectMissingFields(
  operation: Partial<StructuredOperation>,
  intentType: string
): MissingField[] {
  const fields = REQUIRED_FIELDS[intentType] || REQUIRED_FIELDS.unknown;
  const missing: MissingField[] = [];

  for (const field of fields) {
    const hasValue = checkFieldHasValue(operation, field.field);
    if (!hasValue) {
      missing.push(field);
    }
  }

  return missing;
}

function checkFieldHasValue(operation: Partial<StructuredOperation>, field: string): boolean {
  switch (field) {
    case "amount":
      return operation.amount !== undefined && operation.amount.value > 0;
    case "party":
      return operation.party !== undefined && operation.party.name.length > 0;
    case "date":
      return operation.date !== undefined;
    case "paymentMethod":
      return operation.paymentMethod !== undefined && operation.paymentMethod !== "unknown";
    case "description":
      return operation.description !== undefined && operation.description.length > 0;
    case "items":
      return operation.items !== undefined && operation.items.length > 0;
    case "fromAccount":
      return operation.debitAccount !== undefined;
    case "toAccount":
      return operation.creditAccount !== undefined;
    case "invoiceNumber":
      return (operation as Record<string, unknown>).reference !== undefined;
    case "month":
      return operation.date !== undefined;
    default:
      return false;
  }
}
