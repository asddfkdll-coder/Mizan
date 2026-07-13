import { describe, it, expect } from "vitest";
import { classifyIntent } from "../intent-classifier";

describe("Intent Classifier", () => {
  const testCases = [
    // Expense
    { text: "دفعت خمسة آلاف ريال إيجار المكتب", expected: "expense" },
    { text: "صرفت مبلغ 2000 ريال على الكهرباء", expected: "expense" },
    { text: "سويت شراء أوراق للمكتب", expected: "expense" },
    { text: "جبت أدوات مكتبية ب ٣٠٠ ريال", expected: "expense" },
    { text: "دفعت حق البنزين", expected: "expense" },

    // Revenue
    { text: "استلمت عشرة آلاف من العميل أحمد", expected: "revenue" },
    { text: "جاني مبلغ 5000 ريال", expected: "revenue" },

    // Purchase
    { text: "اشتريت بضاعة بقيمة 15000 ريال", expected: "purchase" },
    { text: "اشترينا أجهزة كمبيوتر جديدة", expected: "purchase" },

    // Sale
    { text: "بيعنا منتجات ب 25000 ريال", expected: "sale" },
    { text: "بعت بضاعة للعميل خالد", expected: "sale" },

    // Transfer
    { text: "حولت من حسابي إلى حساب الشركة", expected: "transfer" },

    // Salary
    { text: "صرفت رواتب الشهر", expected: "salary" },
    { text: "راتب الموظف محمد 8000 ريال", expected: "salary" },

    // Rent
    { text: "دفعت الإيجار الشهري", expected: "rent" },

    // Invoice
    { text: "عندي فاتورة ضريبية من المورد", expected: "invoice" },

    // Tax
    { text: "ضريبة القيمة المضافة للربع", expected: "tax" },

    // Deposit
    { text: "أيدعت مبلغ في البنك", expected: "deposit" },

    // Withdrawal
    { text: "سحبت من الصراف", expected: "withdrawal" },
  ];

  testCases.forEach(({ text, expected }) => {
    it(`should classify "${text}" as "${expected}"`, () => {
      const result = classifyIntent(text);
      expect(result.primaryType).toBe(expected);
      expect(result.confidence).toBeGreaterThan(0);
    });
  });

  it("should return unknown for unrecognized text", () => {
    const result = classifyIntent("مرحبا كيف حالك");
    expect(result.primaryType).toBe("unknown");
  });

  it("should have suggested accounts", () => {
    const result = classifyIntent("دفعت الإيجار");
    expect(result.suggestedAccounts.length).toBeGreaterThan(0);
  });
});
