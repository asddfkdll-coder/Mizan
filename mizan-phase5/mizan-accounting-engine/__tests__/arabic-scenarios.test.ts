// ============================================================
// Arabic Scenario Tests
// Phase 2: Real-world Arabic accounting scenarios
// ============================================================

import { describe, it, expect, beforeEach } from "vitest";
import { AccountingEngine } from "../accounting-engine";
import type { AccountingEngineInput } from "../types";

describe("Arabic Accounting Scenarios", () => {
  let engine: AccountingEngine;

  beforeEach(() => {
    engine = new AccountingEngine();
  });

  // ═══════════════════════════════════════════════════════════
  // Real-world Saudi accounting scenarios
  // ═══════════════════════════════════════════════════════════

  describe("Common Saudi Business Transactions", () => {
    it("should process: دفعت خمسة آلاف ريال إيجار المكتب", async () => {
      const input: AccountingEngineInput = {
        structuredOperation: {
          type: "expense",
          status: "draft",
          amount: { value: 5000, currency: "SAR", originalText: "خمسة آلاف ريال", confidence: 0.95 },
          party: { name: "شركة العقارات", type: "vendor", confidence: 0.8 },
          paymentMethod: "cash",
          description: "إيجار مكتب",
          missingFields: [],
          clarifyingQuestions: [],
          confidence: 0.9,
          rawExtraction: {},
        },
        userId: 1,
      };

      const result = await engine.process(input);

      expect(result.transaction.isBalanced).toBe(true);
      expect(result.transaction.entries.some((e) => e.accountCode === "62001")).toBe(true); // Rent expense
    });

    it("should process: اشتريت أوراق عمل ب ٢٥٠ ريال", async () => {
      const input: AccountingEngineInput = {
        structuredOperation: {
          type: "purchase",
          status: "draft",
          amount: { value: 250, currency: "SAR", originalText: "٢٥٠ ريال", confidence: 0.9 },
          party: { name: "مكتبة الجرير", type: "vendor", confidence: 0.85 },
          paymentMethod: "cash",
          description: "أوراق عمل",
          missingFields: [],
          clarifyingQuestions: [],
          confidence: 0.85,
          rawExtraction: {},
        },
        userId: 1,
      };

      const result = await engine.process(input);

      expect(result.transaction.isBalanced).toBe(true);
      const debitEntry = result.transaction.entries.find((e) => e.entryType === "debit");
      expect(debitEntry?.accountCode).toBe("51002"); // Purchases
    });

    it("should process: استلمت مبلغ ١٠٠٠٠ ريال من العميل أحمد", async () => {
      const input: AccountingEngineInput = {
        structuredOperation: {
          type: "revenue",
          status: "draft",
          amount: { value: 10000, currency: "SAR", originalText: "١٠٠٠٠ ريال", confidence: 0.95 },
          party: { name: "أحمد", type: "customer", confidence: 0.9 },
          paymentMethod: "cash",
          description: "استلام مبلغ من العميل أحمد",
          missingFields: [],
          clarifyingQuestions: [],
          confidence: 0.9,
          rawExtraction: {},
        },
        userId: 1,
      };

      const result = await engine.process(input);

      expect(result.transaction.isBalanced).toBe(true);
      const creditEntry = result.transaction.entries.find((e) => e.entryType === "credit");
      expect(creditEntry?.accountCode).toBe("41001"); // Sales
    });

    it("should process: حولت ٥٠٠٠٠ ريال من الصندوق للبنك", async () => {
      const input: AccountingEngineInput = {
        structuredOperation: {
          type: "transfer",
          status: "draft",
          amount: { value: 50000, currency: "SAR", originalText: "٥٠٠٠٠ ريال", confidence: 0.95 },
          paymentMethod: "bank_transfer",
          description: "تحويل من الصندوق للبنك",
          missingFields: [],
          clarifyingQuestions: [],
          confidence: 0.9,
          rawExtraction: {},
        },
        userId: 1,
      };

      const result = await engine.process(input);

      expect(result.transaction.isBalanced).toBe(true);
      expect(result.transaction.entries.length).toBe(2);
      expect(result.transaction.entries.some((e) => e.accountCode === "11002" && e.entryType === "debit")).toBe(true); // Bank debit
      expect(result.transaction.entries.some((e) => e.accountCode === "11001" && e.entryType === "credit")).toBe(true); // Cash credit
    });

    it("should process: سلفة للموظف خالد بمبلغ ٣٠٠٠ ريال", async () => {
      const input: AccountingEngineInput = {
        structuredOperation: {
          type: "loan",
          status: "draft",
          amount: { value: 3000, currency: "SAR", originalText: "٣٠٠٠ ريال", confidence: 0.95 },
          party: { name: "خالد", type: "employee", confidence: 0.9 },
          paymentMethod: "cash",
          description: "سلفة للموظف خالد",
          missingFields: [],
          clarifyingQuestions: [],
          confidence: 0.9,
          rawExtraction: {},
        },
        userId: 1,
      };

      const result = await engine.process(input);

      expect(result.transaction.isBalanced).toBe(true);
      const debitEntry = result.transaction.entries.find((e) => e.entryType === "debit");
      expect(debitEntry?.accountCode).toBe("92001"); // Employee advances
    });

    it("should process: عهدة للموظف سعود ب ١٥٠٠ ريال", async () => {
      const input: AccountingEngineInput = {
        structuredOperation: {
          type: "advance",
          status: "draft",
          amount: { value: 1500, currency: "SAR", originalText: "١٥٠٠ ريال", confidence: 0.9 },
          party: { name: "سعود", type: "employee", confidence: 0.9 },
          paymentMethod: "cash",
          description: "عهدة للموظف سعود",
          missingFields: [],
          clarifyingQuestions: [],
          confidence: 0.85,
          rawExtraction: {},
        },
        userId: 1,
      };

      const result = await engine.process(input);

      expect(result.transaction.isBalanced).toBe(true);
      const debitEntry = result.transaction.entries.find((e) => e.entryType === "debit");
      expect(debitEntry?.accountCode).toBe("92002"); // Employee custody
    });

    it("should process: صرفت مرتب الموظف فهد ١٢٠٠٠ ريال", async () => {
      const input: AccountingEngineInput = {
        structuredOperation: {
          type: "salary",
          status: "draft",
          amount: { value: 12000, currency: "SAR", originalText: "١٢٠٠٠ ريال", confidence: 0.95 },
          party: { name: "فهد", type: "employee", confidence: 0.9 },
          paymentMethod: "bank_transfer",
          description: "مرتب الموظف فهد",
          missingFields: [],
          clarifyingQuestions: [],
          confidence: 0.9,
          rawExtraction: {},
        },
        userId: 1,
      };

      const result = await engine.process(input);

      expect(result.transaction.isBalanced).toBe(true);
      const debitEntry = result.transaction.entries.find((e) => e.entryType === "debit");
      expect(debitEntry?.accountCode).toBe("61001"); // Salary expense
    });

    it("should process: فاتورة ضريبة القيمة المضافة ١٥٪؜", async () => {
      const input: AccountingEngineInput = {
        structuredOperation: {
          type: "tax",
          status: "draft",
          amount: { value: 1500, currency: "SAR", originalText: "١٥٠٠ ريال", confidence: 0.9 },
          paymentMethod: "bank_transfer",
          description: "ضريبة القيمة المضافة",
          taxInfo: { rate: 0.15, type: "vat" },
          missingFields: [],
          clarifyingQuestions: [],
          confidence: 0.85,
          rawExtraction: {},
        },
        userId: 1,
      };

      const result = await engine.process(input);

      expect(result.transaction.isBalanced).toBe(true);
      const debitEntry = result.transaction.entries.find((e) => e.entryType === "debit");
      expect(debitEntry?.accountCode).toBe("71001"); // VAT expense
    });

    it("should process: إيداع نقدي في البنك ٢٠٠٠٠ ريال", async () => {
      const input: AccountingEngineInput = {
        structuredOperation: {
          type: "deposit",
          status: "draft",
          amount: { value: 20000, currency: "SAR", originalText: "٢٠٠٠٠ ريال", confidence: 0.95 },
          paymentMethod: "cash",
          description: "إيداع نقدي في البنك",
          missingFields: [],
          clarifyingQuestions: [],
          confidence: 0.9,
          rawExtraction: {},
        },
        userId: 1,
      };

      const result = await engine.process(input);

      expect(result.transaction.isBalanced).toBe(true);
      expect(result.transaction.entries.some((e) => e.accountCode === "11002" && e.entryType === "debit")).toBe(true);
      expect(result.transaction.entries.some((e) => e.accountCode === "11001" && e.entryType === "credit")).toBe(true);
    });

    it("should process: سحبت ٥٠٠٠ ريال من البنك", async () => {
      const input: AccountingEngineInput = {
        structuredOperation: {
          type: "withdrawal",
          status: "draft",
          amount: { value: 5000, currency: "SAR", originalText: "٥٠٠٠ ريال", confidence: 0.95 },
          paymentMethod: "cash",
          description: "سحب من البنك",
          missingFields: [],
          clarifyingQuestions: [],
          confidence: 0.9,
          rawExtraction: {},
        },
        userId: 1,
      };

      const result = await engine.process(input);

      expect(result.transaction.isBalanced).toBe(true);
      expect(result.transaction.entries.some((e) => e.accountCode === "11001" && e.entryType === "debit")).toBe(true);
      expect(result.transaction.entries.some((e) => e.accountCode === "11002" && e.entryType === "credit")).toBe(true);
    });
  });

  // ═══════════════════════════════════════════════════════════
  // VAT scenarios
  // ═══════════════════════════════════════════════════════════

  describe("VAT (القيمة المضافة) Scenarios", () => {
    it("should calculate 15% VAT on sale of 10000 SAR", async () => {
      const input: AccountingEngineInput = {
        structuredOperation: {
          type: "sale",
          status: "draft",
          amount: { value: 10000, currency: "SAR", originalText: "١٠٠٠٠ ريال", confidence: 0.95 },
          party: { name: "عميل", type: "customer", confidence: 0.9 },
          paymentMethod: "cash",
          description: "مبيعات مع ضريبة القيمة المضافة",
          taxInfo: { rate: 0.15, included: false },
          missingFields: [],
          clarifyingQuestions: [],
          confidence: 0.9,
          rawExtraction: {},
        },
        userId: 1,
      };

      const result = await engine.process(input);

      // Debit: Cash 11500, VAT 1500; Credit: Sales 10000
      expect(result.transaction.isBalanced).toBe(true);
      expect(result.transaction.entries.length).toBe(3);

      const vatEntry = result.transaction.entries.find((e) => e.accountCode === "23001");
      expect(vatEntry).toBeDefined();
      expect(vatEntry?.amount).toBe(1500);
    });

    it("should handle VAT-inclusive pricing", async () => {
      const input: AccountingEngineInput = {
        structuredOperation: {
          type: "sale",
          status: "draft",
          amount: { value: 11500, currency: "SAR", originalText: "١١٥٠٠ ريال شامل الضريبة", confidence: 0.9 },
          party: { name: "عميل", type: "customer", confidence: 0.9 },
          paymentMethod: "cash",
          description: "مبيعات شامل الضريبة",
          taxInfo: { rate: 0.15, included: true },
          missingFields: [],
          clarifyingQuestions: [],
          confidence: 0.85,
          rawExtraction: {},
        },
        userId: 1,
      };

      const result = await engine.process(input);

      expect(result.transaction.isBalanced).toBe(true);
      // VAT should be ~1500 (11500 - 11500/1.15)
      const vatEntry = result.transaction.entries.find((e) => e.accountCode === "23001");
      expect(vatEntry).toBeDefined();
      expect(vatEntry!.amount).toBeCloseTo(1500, 0);
    });
  });

  // ═══════════════════════════════════════════════════════════
  // Edge cases in Arabic context
  // ═══════════════════════════════════════════════════════════

  describe("Arabic Edge Cases", () => {
    it("should handle operation with minimal data", async () => {
      const input: AccountingEngineInput = {
        structuredOperation: {
          type: "expense",
          status: "draft",
          amount: { value: 100, currency: "SAR", originalText: "مائة ريال", confidence: 0.7 },
          missingFields: [],
          clarifyingQuestions: [],
          confidence: 0.7,
          rawExtraction: {},
        },
        userId: 1,
      };

      const result = await engine.process(input);

      expect(result.transaction).toBeDefined();
      expect(result.transaction.isBalanced).toBe(true);
    });

    it("should handle very large amounts common in Saudi business", async () => {
      const input: AccountingEngineInput = {
        structuredOperation: {
          type: "purchase",
          status: "draft",
          amount: { value: 2500000, currency: "SAR", originalText: "مليونان وخمسمائة ألف ريال", confidence: 0.9 },
          party: { name: "مورد كبير", type: "vendor", confidence: 0.85 },
          paymentMethod: "bank_transfer",
          description: "شراء معدات ثقيلة",
          missingFields: [],
          clarifyingQuestions: [],
          confidence: 0.85,
          rawExtraction: {},
        },
        userId: 1,
      };

      const result = await engine.process(input);

      expect(result.transaction).toBeDefined();
      expect(result.transaction.totalDebit).toBe(2500000);
    });

    it("should handle fractional amounts (هللات)", async () => {
      const input: AccountingEngineInput = {
        structuredOperation: {
          type: "expense",
          status: "draft",
          amount: { value: 1500.75, currency: "SAR", originalText: "ألف وخمسمائة ريال وخمسة وسبعون هللة", confidence: 0.9 },
          paymentMethod: "cash",
          description: "مصروفات تشغيلية",
          missingFields: [],
          clarifyingQuestions: [],
          confidence: 0.85,
          rawExtraction: {},
        },
        userId: 1,
      };

      const result = await engine.process(input);

      expect(result.transaction).toBeDefined();
      expect(result.transaction.totalDebit).toBe(1500.75);
    });
  });
});

// Helper: Translate operation type for test names
function translateOperationType(type: string): string {
  const map: Record<string, string> = {
    expense: "مصروفات",
    revenue: "إيرادات",
    purchase: "مشتريات",
    sale: "مبيعات",
    transfer: "تحويل",
    debt: "ديون",
    loan: "سلف",
    advance: "عهدة",
    salary: "مرتبات",
    rent: "إيجار",
    invoice: "فاتورة",
    discount: "خصم",
    tax: "ضريبة",
    deposit: "إيداع",
    withdrawal: "سحب",
  };
  return map[type] || type;
}
