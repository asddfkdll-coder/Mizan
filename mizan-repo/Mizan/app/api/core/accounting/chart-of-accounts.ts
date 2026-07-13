// ============================================================
// Chart of Accounts Manager
// Phase 2: COA lookup and management
// ============================================================

import { DEFAULT_CHART_OF_ACCOUNTS } from "./types";

// Build lookup maps
const codeMap = new Map(DEFAULT_CHART_OF_ACCOUNTS.map((a) => [a.code, a]));
const nameArMap = new Map(DEFAULT_CHART_OF_ACCOUNTS.map((a) => [a.nameAr, a]));

/**
 * Find account by code
 */
export function findAccount(code: string) {
  return codeMap.get(code) || null;
}

/**
 * Find account by Arabic name (exact or partial match)
 */
export function findAccountByName(name: string) {
  // Exact match
  const exact = nameArMap.get(name);
  if (exact) return exact;

  // Partial match
  for (const [accountName, account] of nameArMap) {
    if (accountName.includes(name) || name.includes(accountName)) {
      return account;
    }
  }

  return null;
}

/**
 * Find account by pattern in description
 */
export function findAccountByPattern(description: string) {
  if (!description) return null;

  const normalized = description.toLowerCase();

  // Define keyword patterns → account codes
  const patterns: Array<{ keywords: string[]; code: string }> = [
    { keywords: ["إيجار", "ايجار", "كراء", "إيجارات"], code: "62001" },
    { keywords: ["كهرباء", "كهربا", "كهربائي"], code: "62002" },
    { keywords: ["مياه", "ماء", "صرف صحي"], code: "62003" },
    { keywords: ["هاتف", "اتصالات", "إنترنت", "نت", "جوال", "موبايل"], code: "62004" },
    { keywords: ["راتب", "رواتب", "مرتب", "مرتبات", "راتبي"], code: "61001" },
    { keywords: ["تأمين اجتماعي", "تأمينات", "تأمين"], code: "61002" },
    { keywords: ["مكافأة", "مكافآت", "بونص"], code: "61003" },
    { keywords: ["أوراق", "قرطاسية", "مكتبي", "مستلزمات مكتبية"], code: "65001" },
    { keywords: ["قانوني", "محامي", "محاماة", "استشارة قانونية"], code: "65002" },
    { keywords: ["استشاري", "استشارة", "استشارات", "consulting"], code: "65003" },
    { keywords: ["صيانة", "إصلاح", "تصليح", "repair", "maintenance"], code: "66001" },
    { keywords: ["تسويق", "إعلان", "إعلانات", "marketing", "ads"], code: "67001" },
    { keywords: ["سفر", "مواصلات", "نقل", "بنزين", "وقود"], code: "67002" },
    { keywords: ["بنك", "رسوم بنكية", "رسوم تحويل"], code: "64001" },
    { keywords: ["فوائد", "فايدة", "interest"], code: "64002" },
    { keywords: ["إهلاك", "اهلاك", "depreciation"], code: "63001" },
    { keywords: ["مشتريات", "شراء", "شرا", "bought"], code: "51002" },
    { keywords: ["مبيعات", "بيع", "sold", "sales"], code: "41001" },
    { keywords: ["خدمات", "service"], code: "42001" },
    { keywords: ["مخزون", "بضاعة", "inventory", "stock"], code: "13001" },
    { keywords: ["زكاة", "زكاه"], code: "71003" },
    { keywords: ["ضريبة قيمة مضافة", "ضريبة القيمة المضافة", "vat"], code: "71001" },
    { keywords: ["ضريبة دخل", "ضريبة الدخل"], code: "71002" },
    { keywords: ["عميل", "عملاء", "customer"], code: "12001" },
    { keywords: ["مورد", "موردون", "supplier"], code: "21001" },
    { keywords: ["سلفة", "سلف", "advance"], code: "92001" },
    { keywords: ["عهدة", "عهاد", "custody"], code: "92002" },
  ];

  for (const { keywords, code } of patterns) {
    for (const keyword of keywords) {
      if (normalized.includes(keyword.toLowerCase())) {
        return findAccount(code);
      }
    }
  }

  return null;
}

/**
 * Get all accounts in a category
 */
export function getAccountsByCategory(category: string) {
  return DEFAULT_CHART_OF_ACCOUNTS.filter((a) => a.category === category);
}

/**
 * Get account balance type
 */
export function getAccountNormalBalance(code: string): "debit" | "credit" | null {
  const account = findAccount(code);
  return account?.normalBalance || null;
}

/**
 * Validate if an account code exists
 */
export function isValidAccountCode(code: string): boolean {
  return codeMap.has(code);
}

/**
 * Search accounts by keyword
 */
export function searchAccounts(query: string) {
  const normalized = query.toLowerCase();
  return DEFAULT_CHART_OF_ACCOUNTS.filter(
    (a) =>
      a.nameAr.toLowerCase().includes(normalized) ||
      a.nameEn.toLowerCase().includes(normalized) ||
      a.code.includes(query)
  );
}

/**
 * Get full chart of accounts
 */
export function getFullChartOfAccounts() {
  return DEFAULT_CHART_OF_ACCOUNTS;
}
