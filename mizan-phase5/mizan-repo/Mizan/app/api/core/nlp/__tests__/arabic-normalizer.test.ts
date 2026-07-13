import { describe, it, expect } from "vitest";
import {
  normalizeArabicText,
  extractNumbers,
  normalizeCurrency,
  detectDialect,
} from "../arabic-normalizer";

describe("Arabic Normalizer", () => {
  describe("normalizeArabicText", () => {
    it("should normalize alef variants", () => {
      const result = normalizeArabicText("أحمد إبراهيم آمنة");
      expect(result).toBe("احمد ابراهيم امنة");
    });

    it("should remove tashkeel", () => {
      const result = normalizeArabicText("دَفَعْتُ");
      expect(result).toBe("دفعت");
    });

    it("should convert Arabic-Indic digits", () => {
      const result = normalizeArabicText("٥٠٠٠ ريال");
      expect(result).toBe("5000 ريال");
    });

    it("should handle multiple spaces", () => {
      const result = normalizeArabicText("دفعت    5000   ريال");
      expect(result).toBe("دفعت 5000 ريال");
    });
  });

  describe("extractNumbers", () => {
    it("should extract Western digits", () => {
      const result = extractNumbers("دفعت 5000 ريال");
      expect(result).toHaveLength(1);
      expect(result[0].value).toBe(5000);
    });

    it("should extract Arabic-Indic digits", () => {
      const result = extractNumbers("دفعت ٥٠٠٠ ريال");
      expect(result.length).toBeGreaterThan(0);
    });

    it("should extract written numbers", () => {
      const result = extractNumbers("دفعت خمسة آلاف ريال");
      expect(result.length).toBeGreaterThan(0);
      const total = result.reduce((sum, r) => sum + r.value, 0);
      expect(total).toBe(5000);
    });

    it("should extract compound numbers", () => {
      const result = extractNumbers("دفعت خمسة وعشرين ريال");
      expect(result.length).toBeGreaterThan(0);
    });
  });

  describe("normalizeCurrency", () => {
    it("should detect SAR", () => {
      const result = normalizeCurrency("5000 ريال");
      expect(result.currency).toBe("SAR");
    });

    it("should detect USD", () => {
      const result = normalizeCurrency("100 دولار");
      expect(result.currency).toBe("USD");
    });

    it("should default to SAR", () => {
      const result = normalizeCurrency("5000");
      expect(result.currency).toBe("SAR");
    });
  });

  describe("detectDialect", () => {
    it("should detect Gulf dialect", () => {
      const result = detectDialect("سويت شراء ودفعت الفلوس");
      expect(result.dialect).toBe("gulf");
    });

    it("should detect Egyptian dialect", () => {
      const result = detectDialect("عملت شرا وعندي فلوس");
      expect(result.dialect).toBe("egyptian");
    });

    it("should fallback to MSA", () => {
      const result = detectDialect("قمت بشراء بعض الأوراق");
      expect(result.dialect).toBe("msa");
    });
  });
});
