// ============================================================
// Accounting Engine Tests
// Phase 2: Core Engine Tests
// ============================================================

import { describe, it, expect, beforeEach } from "vitest";
import { AccountingEngine } from "../accounting-engine";
import type { AccountingEngineInput } from "../types";

describe("AccountingEngine - Core Tests", () => {
  let engine: AccountingEngine;

  beforeEach(() => {
    engine = new AccountingEngine();
  });

  // ═══════════════════════════════════════════════════════════
  // Basic Operation Processing
  // ═══════════════════════════════════════════════════════════

  describe("Expense Operations", () => {
    it("should process a simple cash expense", async () => {
      const input: AccountingEngineInput = {
        structuredOperation: {
          type: "expense",
          status: "draft",
          amount: { value: 5000, currency: "SAR", originalText: "خمسة آلاف ريال", confidence: 0.95 },
          date: { value: new Date("2024-01-15"), originalText: "15 يناير 2024", isApproximate: false, confidence: 0.9 },
          party: { name: "شركة الكهرباء", type: "vendor", confidence: 0.9 },
          paymentMethod: "cash",
          description: "دفع فاتورة الكهرباء",
          missingFields: [],
          clarifyingQuestions: [],
          confidence: 0.9,
          rawExtraction: {},
        },
        userId: 1,
      };

      const result = await engine.process(input);

      expect(result.transaction).toBeDefined();
      expect(result.transaction.operationType).toBe("expense");
      expect(result.transaction.entries.length).toBeGreaterThanOrEqual(2);
      expect(result.transaction.isBalanced).toBe(true);
      expect(result.processingTimeMs).toBeGreaterThan(0);
    });

    it("should process rent expense with correct account mapping", async () => {
      const input: AccountingEngineInput = {
        structuredOperation: {
          type: "expense",
          status: "draft",
          amount: { value: 15000, currency: "SAR", originalText: "خمسة عشر ألف ريال", confidence: 0.95 },
          date: { value: new Date(), originalText: "اليوم", isApproximate: true, confidence: 0.8 },
          party: { name: "شركة العقارات", type: "vendor", confidence: 0.85 },
          paymentMethod: "bank_transfer",
          description: "دفع إيجار المكتب الشهري",
          missingFields: [],
          clarifyingQuestions: [],
          confidence: 0.85,
          rawExtraction: {},
        },
        userId: 1,
      };

      const result = await engine.process(input);

      // Should map to rent expense account (62001)
      const debitEntry = result.transaction.entries.find((e) => e.entryType === "debit");
      expect(debitEntry?.accountCode).toBe("62001");
      expect(debitEntry?.accountName).toBe("مصروف الإيجار");
    });

    it("should process salary expense", async () => {
      const input: AccountingEngineInput = {
        structuredOperation: {
          type: "expense",
          status: "draft",
          amount: { value: 25000, currency: "SAR", originalText: "خمسة وعشرون ألف ريال", confidence: 0.95 },
          party: { name: "موظفين", type: "employee", confidence: 0.9 },
          paymentMethod: "bank_transfer",
          description: "صرف رواتب شهر يناير",
          missingFields: [],
          clarifyingQuestions: [],
          confidence: 0.9,
          rawExtraction: {},
        },
        userId: 1,
      };

      const result = await engine.process(input);

      const debitEntry = result.transaction.entries.find((e) => e.entryType === "debit");
      expect(debitEntry?.accountCode).toBe("61001");
      expect(debitEntry?.accountName).toBe("مصروف الرواتب");
    });
  });

  describe("Revenue Operations", () => {
    it("should process cash revenue", async () => {
      const input: AccountingEngineInput = {
        structuredOperation: {
          type: "revenue",
          status: "draft",
          amount: { value: 10000, currency: "SAR", originalText: "عشرة آلاف ريال", confidence: 0.95 },
          party: { name: "عميل أحمد", type: "customer", confidence: 0.9 },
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
      expect(creditEntry?.accountCode).toBe("41001");
    });
  });

  describe("Transfer Operations", () => {
    it("should process bank-to-cash transfer", async () => {
      const input: AccountingEngineInput = {
        structuredOperation: {
          type: "transfer",
          status: "draft",
          amount: { value: 50000, currency: "SAR", originalText: "خمسون ألف ريال", confidence: 0.95 },
          paymentMethod: "bank_transfer",
          description: "تحويل من البنك إلى الصندوق",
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
    });
  });

  describe("Purchase & Sale Operations", () => {
    it("should process purchase from vendor", async () => {
      const input: AccountingEngineInput = {
        structuredOperation: {
          type: "purchase",
          status: "draft",
          amount: { value: 20000, currency: "SAR", originalText: "عشرون ألف ريال", confidence: 0.9 },
          party: { name: "مورد البضاعة", type: "vendor", confidence: 0.85 },
          paymentMethod: "bank_transfer",
          description: "شراء بضاعة من المورد",
          missingFields: [],
          clarifyingQuestions: [],
          confidence: 0.85,
          rawExtraction: {},
        },
        userId: 1,
      };

      const result = await engine.process(input);

      const debitEntry = result.transaction.entries.find((e) => e.entryType === "debit");
      expect(debitEntry?.accountCode).toBe("51002");
    });

    it("should process sale to customer", async () => {
      const input: AccountingEngineInput = {
        structuredOperation: {
          type: "sale",
          status: "draft",
          amount: { value: 35000, currency: "SAR", originalText: "خمسة وثلاثون ألف ريال", confidence: 0.9 },
          party: { name: "عميل محمد", type: "customer", confidence: 0.9 },
          paymentMethod: "cash",
          description: "بيع بضاعة للعميل",
          missingFields: [],
          clarifyingQuestions: [],
          confidence: 0.9,
          rawExtraction: {},
        },
        userId: 1,
      };

      const result = await engine.process(input);

      const creditEntry = result.transaction.entries.find((e) => e.entryType === "credit");
      expect(creditEntry?.accountCode).toBe("41001");
    });
  });

  // ═══════════════════════════════════════════════════════════
  // Tax Calculation
  // ═══════════════════════════════════════════════════════════

  describe("Tax Calculation", () => {
    it("should calculate 15% VAT for sales", async () => {
      const input: AccountingEngineInput = {
        structuredOperation: {
          type: "sale",
          status: "draft",
          amount: { value: 1000, currency: "SAR", originalText: "ألف ريال", confidence: 0.95 },
          paymentMethod: "cash",
          description: "مبيعات مع ضريبة",
          taxInfo: { rate: 0.15, included: false },
          missingFields: [],
          clarifyingQuestions: [],
          confidence: 0.9,
          rawExtraction: {},
        },
        userId: 1,
      };

      const result = await engine.process(input);

      // Should have 3 entries: debit cash, debit tax, credit sales
      expect(result.transaction.entries.length).toBe(3);
      const taxEntry = result.transaction.entries.find((e) => e.accountCode === "23001");
      expect(taxEntry).toBeDefined();
      expect(taxEntry?.amount).toBe(150); // 1000 * 0.15
    });
  });

  // ═══════════════════════════════════════════════════════════
  // Validation & Conflicts
  // ═══════════════════════════════════════════════════════════

  describe("Validation", () => {
    it("should detect unbalanced entries as invalid", async () => {
      // This test verifies the validation engine works
      const input: AccountingEngineInput = {
        structuredOperation: {
          type: "expense",
          status: "draft",
          amount: { value: 0, currency: "SAR", originalText: "", confidence: 0 },
          missingFields: [],
          clarifyingQuestions: [],
          confidence: 0,
          rawExtraction: {},
        },
        userId: 1,
      };

      const result = await engine.process(input);

      expect(result.transaction.validationResult.isValid).toBe(false);
      expect(result.missingDataRequests.length).toBeGreaterThan(0);
    });

    it("should detect missing amount", async () => {
      const input: AccountingEngineInput = {
        structuredOperation: {
          type: "expense",
          status: "draft",
          missingFields: [],
          clarifyingQuestions: [],
          confidence: 0.5,
          rawExtraction: {},
        },
        userId: 1,
      };

      const result = await engine.process(input);

      const amountMissing = result.missingDataRequests.find((m) => m.field === "amount");
      expect(amountMissing).toBeDefined();
      expect(amountMissing?.priority).toBe("required");
    });
  });

  // ═══════════════════════════════════════════════════════════
  // Decision Trace
  // ═══════════════════════════════════════════════════════════

  describe("Decision Trace", () => {
    it("should generate decision trace for every transaction", async () => {
      const input: AccountingEngineInput = {
        structuredOperation: {
          type: "expense",
          status: "draft",
          amount: { value: 5000, currency: "SAR", originalText: "خمسة آلاف ريال", confidence: 0.9 },
          paymentMethod: "cash",
          description: "مصروفات مكتبية",
          missingFields: [],
          clarifyingQuestions: [],
          confidence: 0.9,
          rawExtraction: {},
        },
        userId: 1,
      };

      const result = await engine.process(input);

      expect(result.transaction.decisionTrace).toBeDefined();
      expect(result.transaction.decisionTrace.steps.length).toBeGreaterThan(0);
      expect(result.transaction.decisionTrace.overallConfidence).toBeGreaterThan(0);
      expect(result.transaction.decisionTrace.engineVersion).toBe("2.0.0");
    });
  });

  // ═══════════════════════════════════════════════════════════
  // Edge Cases
  // ═══════════════════════════════════════════════════════════

  describe("Edge Cases", () => {
    it("should handle very large amounts", async () => {
      const input: AccountingEngineInput = {
        structuredOperation: {
          type: "expense",
          status: "draft",
          amount: { value: 999999999, currency: "SAR", originalText: "تسعمائة وتسعة وتسعون مليون", confidence: 0.9 },
          paymentMethod: "bank_transfer",
          description: "استثمار كبير",
          missingFields: [],
          clarifyingQuestions: [],
          confidence: 0.9,
          rawExtraction: {},
        },
        userId: 1,
      };

      const result = await engine.process(input);

      expect(result.transaction).toBeDefined();
      expect(result.transaction.totalDebit).toBeGreaterThan(0);
    });

    it("should handle unknown operation type gracefully", async () => {
      const input: AccountingEngineInput = {
        structuredOperation: {
          type: "unknown" as "expense",
          status: "draft",
          amount: { value: 1000, currency: "SAR", originalText: "ألف ريال", confidence: 0.5 },
          missingFields: [],
          clarifyingQuestions: [],
          confidence: 0.5,
          rawExtraction: {},
        },
        userId: 1,
      };

      const result = await engine.process(input);

      expect(result.transaction).toBeDefined();
      // Should still create a valid transaction with fallback accounts
      expect(result.transaction.entries.length).toBeGreaterThanOrEqual(2);
    });

    it("should handle empty operation gracefully", async () => {
      const input: AccountingEngineInput = {
        structuredOperation: {
          type: "unknown" as "expense",
          status: "draft",
          missingFields: [],
          clarifyingQuestions: [],
          confidence: 0,
          rawExtraction: {},
        },
        userId: 1,
      };

      const result = await engine.process(input);

      expect(result.transaction).toBeDefined();
      expect(result.missingDataRequests.length).toBeGreaterThan(0);
    });
  });
});
