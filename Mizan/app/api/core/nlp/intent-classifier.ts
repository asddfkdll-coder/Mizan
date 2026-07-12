// ============================================================
// Intent Classifier for Accounting Operations
// Understands Arabic accounting terminology across dialects
// ============================================================

import { normalizeArabicText } from "./arabic-normalizer";
import type { AccountingIntent, OperationType } from "../../types/accounting";

// Keyword patterns for each operation type
// Each entry: [keywords, weight, context]
const OPERATION_PATTERNS: Record<OperationType, Array<{ patterns: RegExp[]; weight: number; context?: string }>> = {
  expense: [
    { patterns: [/دفعت/, /دفعنا/, /دفع/, /دفعة/, /دفعات/], weight: 1.0 },
    { patterns: [/صرفت/, /صرفنا/, /صرف/, /مصروف/, /مصاريف/, /مصروفات/], weight: 1.0 },
    { patterns: [/كلفة/, /تكلفة/, /كلف/, /كالف/, /كالفت/], weight: 0.8 },
    { patterns: [/فاتورة/, /فواتير/, /فاتورت/], weight: 0.7, context: "with payment verb" },
    { patterns: [/حساب/, /فاتور/, /اشتراك/], weight: 0.5 },
    { patterns: [/شراء\s+(?:أوراق|قرطاسية|مستلزمات|خدمات)/, /اشتريت\s+/, /اشترينا\s+/], weight: 0.9 },
    { patterns: [/سويت\s+شراء/, /سوينا\s+شراء/], weight: 0.9 },
    { patterns: [/جبت\s+/, /جبنا\s+/], weight: 0.8 },
    { patterns: [/حق\s+/, /ثمن\s+/, /سعر\s+/], weight: 0.7 },
  ],
  revenue: [
    { patterns: [/استلمت/, /استلمنا/, /استلام/, /استلمت/], weight: 1.0 },
    { patterns: [/جاني/, /جانا/, /وصلني/, /وصلنا/, /تحصيل/], weight: 0.9 },
    { patterns: [/إيراد/, /ايراد/, /إيرادات/, /ايرادات/], weight: 1.0 },
    { patterns: [/قبضت/, /قبض/, /مقبوضات/], weight: 0.9 },
    { patterns: [/تحصيل/, /تحصيلات/], weight: 0.8 },
  ],
  purchase: [
    { patterns: [/شراء/, /شرت/, /اشترى/, /اشترينا/, /اشتريت/, /اشترينا/], weight: 1.0 },
    { patterns: [/شتريت/, /شترينا/, /شترينا/, /شترى/], weight: 1.0 },
    { patterns: [/مشتريات/, /مشتري/, /مشترى/], weight: 1.0 },
    { patterns: [/وصل\s+شراء/, /فاتورة\s+شراء/], weight: 1.0 },
    { patterns: [/سويت\s+طلبية/, /طلبية/, /طلبيات/, /أمر\s+شراء/], weight: 0.8 },
    { patterns: [/ورد\s+/, /وارد/, /واردات/], weight: 0.7 },
    { patterns: [/جبت\s+(?:بضاعة|سلع|منتجات|أصناف)/, /جبنا\s+(?:بضاعة|سلع|منتجات|أصناف)/], weight: 0.9 },
  ],
  sale: [
    { patterns: [/بيع/, /بعت/, /بيعنا/, /باع/, /مبيعات/, /مبيع/], weight: 1.0 },
    { patterns: [/مباع/, /تم\s+البيع/, /فاتورة\s+بيع/], weight: 1.0 },
    { patterns: [/صرفت\s+(?:بضاعة|سلع)/, /صرفنا\s+(?:بضاعة|سلع)/], weight: 0.8 },
    { patterns: [/سولت/, /سولنا/, /مبيوع/], weight: 0.9 },
    { patterns: [/فاتورة\s+مبيعات/, /فاتورة\s+ضريبية/], weight: 0.8 },
  ],
  transfer: [
    { patterns: [/حولت/, /حولنا/, /تحويل/, /حوالة/, /حواله/, /حوّلت/], weight: 1.0 },
    { patterns: [/نقلت/, /نقل/, /نقلنا/, /نقلة/], weight: 0.8 },
    { patterns: [/حرّكت/, /حّركت/, /تحريك/], weight: 0.7 },
    { patterns: [/من\s+حساب.*إلى\s+حساب/, /من\s+بنك.*إلى\s+بنك/], weight: 1.0 },
  ],
  debt: [
    { patterns: [/ديون/, /دين/, /دائن/, /مدين/, /مديون/, /ذمم/], weight: 1.0 },
    { patterns: [/لنا\s+فلوس/, /عليه\s+فلوس/, /عليه\s+مبلغ/, /لنا\s+مبلغ/], weight: 0.9 },
    { patterns: [/قسط/, /أقساط/, /اقساط/, /تقسيط/], weight: 0.8 },
    { patterns: [/آجل/, /اجل/, /آجلة/, /اجلة/], weight: 0.9 },
  ],
  loan: [
    { patterns: [/سلفة/, /سلفه/, /سلف/, /سلفيات/, /سُلف/], weight: 1.0 },
    { patterns: [/قرض/, /قروض/, /مقترض/, /مقرض/], weight: 1.0 },
    { patterns: [/اعارت/, /اعارة/, /عاريت/, /عار/], weight: 0.8 },
    { patterns: [/سحبت\s+من\s+الراتب/, /خصم\s+من\s+الراتب/], weight: 0.6 },
  ],
  advance: [
    { patterns: [/عهدة/, /عهد/, /عهاد/, /عهدة\s+شراء/], weight: 1.0 },
    { patterns: [/سلفة\s+(?:صيانة|تشغيل|محطة|بنزين)/, /مصروفات\s+جيب/], weight: 0.9 },
    { patterns: [/مقدم/, /دفعة\s+مقدمة/, /تسبيق/], weight: 0.8 },
    { patterns: [/كاش/, /نقد/, /نقود/, /مصاريف\s+جيب/], weight: 0.7 },
  ],
  salary: [
    { patterns: [/راتب/, /رواتب/, /مرتب/, /مرتبات/, /راتبي/, /مرتبي/], weight: 1.0 },
    { patterns: [/ payroll /i, /رواتب/, /شهرية/, /شهري/], weight: 0.9 },
    { patterns: [/موظف.*راتب/, /موظف.*مرتب/, /موظفين.*رواتب/], weight: 1.0 },
    { patterns: [/استقطاع/, /تأمينات/, /تأمين\s+اجتماعي/, /غياب/], weight: 0.7 },
  ],
  rent: [
    { patterns: [/إيجار/, /ايجار/, /إيجارات/, /ايجارات/, /إيجار/, /ايجارات/], weight: 1.0 },
    { patterns: [/استأجرت/, /استأجرنا/, /استئجار/, /مستأجر/], weight: 1.0 },
    { patterns: [/تأجير/, /مؤجر/, /الموجر/, /عقد\s+إيجار/], weight: 0.9 },
    { patterns: [/كراء/, /كرا/, /مكروي/], weight: 0.9 },
    { patterns: [/شقة/, /مكتب/, /محل/, /مستودع/, /فيلا/, /عمارة/], weight: 0.5 },
  ],
  invoice: [
    { patterns: [/فاتورة/, /فواتير/, /فاتورت/, /فاتورتي/], weight: 1.0 },
    { patterns: [/فاتورة\s+ضريبية/, /فاتورة\s+مبسطة/], weight: 1.0 },
    { patterns: [/فاتورة\s+شراء/, /فاتورة\s+مبيعات/], weight: 1.0 },
    { patterns: [/فاتورة\s+إلكترونية/, /فاتورة\s+رقمية/], weight: 0.9 },
    { patterns: [/tax\s+invoice/i], weight: 1.0 },
  ],
  discount: [
    { patterns: [/خصم/, /خصومات/, /مخصوم/, /تخفيض/, /تخفيضات/], weight: 1.0 },
    { patterns: [/كوبون/, /قسيمة/, /عروض/, /عرض/, /بونص/], weight: 0.8 },
    { patterns: [/نسبة/, /نسبه/, /نسبة\s+خصم/, /نسبه\s+خصم/], weight: 0.9 },
    { patterns: [/discount\s+coupon/i, /promo/i, /cashback/i], weight: 0.8 },
  ],
  tax: [
    { patterns: [/(?:ضريبة\s+)?القيمة\s+المضافة/, /ضريبة/, /ضرائب/, /قيمة\s+مضافة/, /vat/i], weight: 1.0 },
    { patterns: [/زكاة/, /زكاه/, /زكاة\s+المحلات/, /زكاة\s+التجارة/], weight: 1.0 },
    { patterns: [/(?:ضريبة\s+)?الدخل/, /استقطاع/, / withholding /i], weight: 0.9 },
    { patterns: [/تصريح\s+ضريبي/, /إقرار\s+ضريبي/, /اقرار\s+ضريبي/], weight: 1.0 },
  ],
  bank_reconcile: [
    { patterns: [/مطابقة/, /مطابقه/, /تسوية/, /تسويه/, /reconcile/i, /reconciliation/i], weight: 1.0 },
    { patterns: [/كشف\s+حساب/, /كشف\s+بنك/, /كشف\s+بنكي/, /كشوف/], weight: 0.9 },
    { patterns: [/فرق\s+بنكي/, /فروقات/, /فروق\s+بنكية/], weight: 0.8 },
    { patterns: [/رصيد\s+بنكي/, /رصيد\s+الحساب/], weight: 0.7 },
  ],
  deposit: [
    { patterns: [/إيداع/, /ايداع/, /إيدع/, /ايدع/, /ودعت/, /ودعنا/], weight: 1.0 },
    { patterns: [/حولت\s+للبنك/, /حطيت\s+في\s+البنك/, / deposited /i], weight: 0.9 },
    { patterns: [/وديعة/, /ودايع/, /ودائع/], weight: 0.8 },
  ],
  withdrawal: [
    { patterns: [/سحب/, /سحبت/, /سحبنا/, /سحبتها/], weight: 1.0 },
    { patterns: [/سحبت\s+من\s+البنك/, /سحب\s+من\s+الحساب/, /سحبت\s+من\s+الرصيد/], weight: 1.0 },
    { patterns: [/سحبت\s+فلوس/, /سحبت\s+مبلغ/, /سحب\s+نقدي/], weight: 0.9 },
    { patterns: [/ATM/, /ماكينة\s+الصرف/, /صراف\s+آلي/], weight: 0.8 },
  ],
  unknown: [],
};

// Keywords that suggest accounts to use
const ACCOUNT_SUGGESTIONS: Record<string, string[]> = {
  expense: ["مصروفات", "نقدية", "بنك", "موردين", "مصاريف تشغيل"],
  revenue: ["إيرادات", "عملاء", "نقدية", "بنك", "مبيعات"],
  purchase: ["مشتريات", "موردين", "بضاعة", "نقدية", "بنك"],
  sale: ["مبيعات", "عملاء", "إيرادات", "نقدية", "بنك"],
  transfer: ["بنك", "صندوق", "حسابات", "نقدية"],
  debt: ["ذمم مدينة", "ذمم دائنة", "عملاء", "موردين"],
  loan: ["سلف موظفين", "مصروفات", "نقدية", "بنك"],
  advance: ["عهدة", "مصروفات", "نقدية", "موظفين"],
  salary: ["رواتب", "مصروفات", "بنك", "موظفين"],
  rent: ["إيجارات", "مصروفات", "نقدية", "بنك", "مؤجر"],
  invoice: ["عملاء", "موردين", "إيرادات", "مصروفات"],
  discount: ["خصومات", "مبيعات", "عملاء"],
  tax: ["ضريبة القيمة المضافة", "ضريبة الدخل", "زكاة", "مصروفات"],
  bank_reconcile: ["بنك", "كشف حساب", "تسوية"],
  deposit: ["بنك", "نقدية", "صندوق", "ودائع"],
  withdrawal: ["نقدية", "بنك", "صندوق", "مصروفات"],
};

export function classifyIntent(text: string): AccountingIntent {
  const normalized = normalizeArabicText(text);
  const scores: Record<string, number> = {};

  // Score each operation type
  for (const [opType, patterns] of Object.entries(OPERATION_PATTERNS)) {
    let score = 0;
    for (const { patterns: regexes, weight } of patterns) {
      for (const regex of regexes) {
        const matches = normalized.match(regex);
        if (matches) {
          score += weight * matches.length;
        }
      }
    }
    scores[opType] = score;
  }

  // Sort by score
  const sorted = Object.entries(scores)
    .filter(([_, score]) => score > 0)
    .sort((a, b) => b[1] - a[1]);

  if (sorted.length === 0) {
    return {
      primaryType: "unknown",
      secondaryTypes: [],
      confidence: 0.1,
      suggestedAccounts: [],
    };
  }

  const primaryType = sorted[0][0] as OperationType;
  const secondaryTypes = sorted.slice(1, 3).map(([type]) => type as OperationType);
  const confidence = calculateConfidence(sorted);

  return {
    primaryType,
    secondaryTypes,
    confidence,
    suggestedAccounts: ACCOUNT_SUGGESTIONS[primaryType] || [],
  };
}

function calculateConfidence(sorted: [string, number][]): number {
  if (sorted.length === 0) return 0;
  if (sorted.length === 1) return Math.min(0.95, sorted[0][1] * 0.3 + 0.5);

  const top = sorted[0][1];
  const second = sorted[1][1];
  const gap = top - second;

  if (gap > 3) return Math.min(0.95, 0.6 + gap * 0.05);
  if (gap > 1) return Math.min(0.85, 0.5 + gap * 0.1);
  return Math.min(0.6, 0.4 + gap * 0.1);
}
