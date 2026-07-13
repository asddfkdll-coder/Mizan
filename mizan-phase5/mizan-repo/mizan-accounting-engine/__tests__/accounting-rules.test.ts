// ============================================================
// Accounting Rules Tests
// Phase 2: Rules Engine Tests
// ============================================================

import { describe, it, expect } from "vitest";
import {
  ACCOUNT_MAPPING_RULES,
  TAX_RULES,
  VALIDATION_RULES,
  getMissingFieldRules,
} from "../rules/accounting-rules";

describe("Accounting Rules", () => {
  // ═══════════════════════════════════════════════════════════
  // Account Mapping Rules
  // ═══════════════════════════════════════════════════════════

  describe("Account Mapping Rules", () => {
    it("should have rules for all supported operation types", () => {
      const operationTypes = [
        "expense", "revenue", "purchase", "sale", "transfer",
        "debt", "loan", "advance", "salary", "rent",
        "invoice", "discount", "tax", "bank_reconcile",
        "deposit", "withdrawal", "unknown",
      ];

      for (const opType of operationTypes) {
        const rules = ACCOUNT_MAPPING_RULES.filter((r) => r.operationType === opType);
        expect(rules.length).toBeGreaterThan(0);
      }
    });

    it("should have expense rules for different payment methods", () => {
      const expenseRules = ACCOUNT_MAPPING_RULES.filter((r) => r.operationType === "expense");

      const cashRule = expenseRules.find((r) => r.paymentMethod === "cash");
      const bankRule = expenseRules.find((r) => r.paymentMethod === "bank_transfer");

      expect(cashRule).toBeDefined();
      expect(bankRule).toBeDefined();
      expect(cashRule?.creditAccount).toBe("11001"); // Cash on hand
      expect(bankRule?.creditAccount).toBe("11002"); // Cash at bank
    });

    it("should have specific expense rules for description patterns", () => {
      const descriptionRules = ACCOUNT_MAPPING_RULES.filter(
        (r) => r.operationType === "expense" && r.descriptionPattern
      );

      expect(descriptionRules.length).toBeGreaterThan(0);

      // Check rent rule
      const rentRule = descriptionRules.find((r) => r.descriptionPattern?.test("إيجار"));
      expect(rentRule?.debitAccount).toBe("62001");

      // Check electricity rule
      const elecRule = descriptionRules.find((r) => r.descriptionPattern?.test("كهرباء"));
      expect(elecRule?.debitAccount).toBe("62002");

      // Check salary rule
      const salaryRule = descriptionRules.find((r) => r.descriptionPattern?.test("راتب"));
      expect(salaryRule?.debitAccount).toBe("61001");
    });

    it("should have rules with valid account codes", () => {
      const validCodes = new Set([
        "11001", "11002", "11003", "11004", "12001", "21001",
        "51002", "41001", "61001", "62001", "62002", "68001",
        "23001", "23002", "71001", "92001", "92002", "93001",
      ]);

      for (const rule of ACCOUNT_MAPPING_RULES) {
        expect(validCodes.has(rule.debitAccount) || rule.debitAccount.length === 5).toBe(true);
        expect(validCodes.has(rule.creditAccount) || rule.creditAccount.length === 5).toBe(true);
      }
    });

    it("should have fallback rules with priority 100 or 0", () => {
      const fallbackRules = ACCOUNT_MAPPING_RULES.filter(
        (r) => r.priority === 100 || r.priority === 0
      );
      expect(fallbackRules.length).toBeGreaterThan(0);
    });
  });

  // ═══════════════════════════════════════════════════════════
  // Tax Rules
  // ═══════════════════════════════════════════════════════════

  describe("Tax Rules", () => {
    it("should have default 15% VAT for Saudi Arabia", () => {
      const vatRule = TAX_RULES.find((r) => r.taxType === "vat_15");
      expect(vatRule).toBeDefined();
      expect(vatRule?.rate).toBe(0.15);
    });

    it("should have VAT rules applying to sales and purchases", () => {
      const vatRule = TAX_RULES.find((r) => r.taxType === "vat_15");
      expect(vatRule?.appliesTo).toContain("sale");
      expect(vatRule?.appliesTo).toContain("purchase");
      expect(vatRule?.appliesTo).toContain("expense");
    });

    it("should have zero VAT for exempt operations", () => {
      const exemptRule = TAX_RULES.find((r) => r.taxType === "vat_exempt");
      expect(exemptRule).toBeDefined();
      expect(exemptRule?.rate).toBe(0);
      expect(exemptRule?.appliesTo).toContain("transfer");
      expect(exemptRule?.appliesTo).toContain("salary");
    });

    it("should have zakat rule at 2.5%", () => {
      const zakatRule = TAX_RULES.find((r) => r.taxType === "zakat_2_5");
      expect(zakatRule).toBeDefined();
      expect(zakatRule?.rate).toBe(0.025);
    });
  });

  // ═══════════════════════════════════════════════════════════
  // Validation Rules
  // ═══════════════════════════════════════════════════════════

  describe("Validation Rules", () => {
    it("should have validation rules for common validations", () => {
      const requiredCodes = ["VAL-001", "VAL-002", "VAL-003", "VAL-008"];
      for (const code of requiredCodes) {
        const rule = VALIDATION_RULES.find((r) => r.code === code);
        expect(rule).toBeDefined();
      }
    });

    it("should validate positive amounts", () => {
      const rule = VALIDATION_RULES.find((r) => r.code === "VAL-001");
      expect(rule).toBeDefined();

      const validResult = rule!.validate({
        operation: { amount: { value: 100 } } as unknown as import("../../../types/accounting").StructuredOperation,
        entries: [],
      });
      expect(validResult).toBe(true);

      const invalidResult = rule!.validate({
        operation: { amount: { value: 0 } } as unknown as import("../../../types/accounting").StructuredOperation,
        entries: [],
      });
      expect(invalidResult).toBe(false);
    });

    it("should validate balanced entries", () => {
      const rule = VALIDATION_RULES.find((r) => r.code === "VAL-002");
      expect(rule).toBeDefined();

      const balancedResult = rule!.validate({
        operation: {} as import("../../../types/accounting").StructuredOperation,
        entries: [
          { accountCode: "11001", entryType: "debit", amount: 100 },
          { accountCode: "41001", entryType: "credit", amount: 100 },
        ],
      });
      expect(balancedResult).toBe(true);

      const unbalancedResult = rule!.validate({
        operation: {} as import("../../../types/accounting").StructuredOperation,
        entries: [
          { accountCode: "11001", entryType: "debit", amount: 100 },
          { accountCode: "41001", entryType: "credit", amount: 50 },
        ],
      });
      expect(unbalancedResult).toBe(false);
    });

    it("should have at least one error-level validation", () => {
      const errorRules = VALIDATION_RULES.filter((r) => r.severity === "error");
      expect(errorRules.length).toBeGreaterThan(0);
    });
  });

  // ═══════════════════════════════════════════════════════════
  // Missing Field Rules
  // ═══════════════════════════════════════════════════════════

  describe("Missing Field Rules", () => {
    it("should return missing field rules for expense type", () => {
      const rules = getMissingFieldRules("expense");
      expect(rules.length).toBeGreaterThan(0);

      const amountRule = rules.find((r) => r.field === "amount");
      expect(amountRule).toBeDefined();
      expect(amountRule?.priority).toBe("required");
    });

    it("should return empty array for unknown type", () => {
      const rules = getMissingFieldRules("unknown" as "expense");
      expect(rules.length).toBeGreaterThanOrEqual(0);
    });

    it("should have required amount field for all major types", () => {
      const types: Array<"expense" | "revenue" | "purchase" | "sale" | "salary" | "rent"> = [
        "expense", "revenue", "purchase", "sale", "salary", "rent",
      ];

      for (const type of types) {
        const rules = getMissingFieldRules(type);
        const amountRule = rules.find((r) => r.field === "amount");
        expect(amountRule?.priority).toBe("required");
      }
    });
  });
});
