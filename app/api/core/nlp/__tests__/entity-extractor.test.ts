import { describe, it, expect } from "vitest";
import {
  extractAmounts,
  extractDates,
  extractParties,
  extractPaymentMethod,
  extractAccounts,
  extractDescription,
  detectMissingFields,
} from "../entity-extractor";

describe("Entity Extractor", () => {
  describe("extractAmounts", () => {
    it("should extract amounts with currency", () => {
      const result = extractAmounts("دفعت 5000 ريال");
      expect(result.length).toBeGreaterThan(0);
      expect(result[0].value).toBe(5000);
    });

    it("should extract multiple amounts", () => {
      const result = extractAmounts("دفعت 3000 و 2000 ريال");
      expect(result.length).toBeGreaterThanOrEqual(1);
    });

    it("should extract written amounts", () => {
      const result = extractAmounts("دفعت عشرة آلاف ريال");
      expect(result.length).toBeGreaterThan(0);
    });
  });

  describe("extractDates", () => {
    it("should extract relative dates", () => {
      const result = extractDates("دفعت اليوم");
      expect(result.length).toBeGreaterThan(0);
    });

    it("should extract yesterday", () => {
      const result = extractDates("دفعت أمس");
      expect(result.length).toBeGreaterThan(0);
    });

    it("should extract DD/MM/YYYY format", () => {
      const result = extractDates("بتاريخ 15/01/2024");
      expect(result.length).toBeGreaterThan(0);
    });

    it("should extract Arabic month format", () => {
      const result = extractDates("15 يناير 2024");
      expect(result.length).toBeGreaterThan(0);
    });
  });

  describe("extractParties", () => {
    it("should extract customer", () => {
      const result = extractParties("استلمت من العميل أحمد");
      expect(result.length).toBeGreaterThan(0);
      expect(result[0].type).toBe("customer");
    });

    it("should extract vendor", () => {
      const result = extractParties("دفعت للمورد شركة التقنية");
      expect(result.length).toBeGreaterThan(0);
    });

    it("should extract employee", () => {
      const result = extractParties("صرفت للموظف محمد");
      expect(result.length).toBeGreaterThan(0);
    });
  });

  describe("extractPaymentMethod", () => {
    it("should detect cash", () => {
      const result = extractPaymentMethod("دفعت نقداً");
      expect(result.method).toBe("cash");
    });

    it("should detect bank transfer", () => {
      const result = extractPaymentMethod("حوالة بنكية");
      expect(result.method).toBe("bank_transfer");
    });

    it("should return unknown for unclear text", () => {
      const result = extractPaymentMethod("دفعت المبلغ");
      expect(result.method).toBe("unknown");
    });
  });

  describe("extractAccounts", () => {
    it("should extract debit and credit accounts", () => {
      const result = extractAccounts("من حساب النقدية إلى حساب الإيجارات");
      expect(result.debit).toBeDefined();
      expect(result.credit).toBeDefined();
    });
  });

  describe("detectMissingFields", () => {
    it("should detect missing amount", () => {
      const result = detectMissingFields(
        { type: "expense", paymentMethod: "cash" },
        "expense"
      );
      const amountMissing = result.find((f) => f.field === "amount");
      expect(amountMissing).toBeDefined();
      expect(amountMissing?.priority).toBe("required");
    });

    it("should not report fields that exist", () => {
      const result = detectMissingFields(
        { type: "expense", amount: { value: 5000, currency: "SAR", originalText: "5000", confidence: 1 } },
        "expense"
      );
      const amountMissing = result.find((f) => f.field === "amount");
      expect(amountMissing).toBeUndefined();
    });
  });
});
