// ============================================================
// Arabic Text Normalizer
// Handles: dialects, misspellings, abbreviations, numbers
// ============================================================

const ARABIC_DIGITS: Record<string, string> = {
  "٠": "0", "١": "1", "٢": "2", "٣": "3", "٤": "4",
  "٥": "5", "٦": "6", "٧": "7", "٨": "8", "٩": "9",
};

const ARABIC_NUMBERS: Record<string, number> = {
  "صفر": 0, "واحد": 1, "واحدة": 1, "اثنين": 2, "ثلاثة": 3, "ثلاث": 3,
  "اربعة": 4, "أربعة": 4, "خمسة": 5, "خمس": 5, "ستة": 6, "ست": 6,
  "سبعة": 7, "سبع": 7, "ثمانية": 8, "ثمان": 8, "تسعة": 9, "تسع": 9,
  "عشرة": 10, "عشر": 10,
  "عشرون": 20, "عشرين": 20,
  "ثلاثون": 30, "ثلاثين": 30,
  "اربعون": 40, "أربعين": 40,
  "خمسون": 50, "خمسين": 50,
  "ستون": 60, "ستين": 60,
  "سبعون": 70, "سبعين": 70,
  "ثمانون": 80, "ثمانين": 80,
  "تسعون": 90, "تسعين": 90,
  "مئة": 100, "مائة": 100, "مية": 100, "ميتين": 200, "مئتين": 200,
  "ألف": 1000, "الف": 1000, "ألفين": 2000, "آلاف": 1000,
  "مليون": 1000000, "ملايين": 1000000,
  "مليار": 1000000000,
};

const COMPOUND_MULTIPLIERS = ["ألف", "الف", "ألفين", "مليون", "ملايين", "مليار"];

export function normalizeArabicText(text: string): string {
  if (!text) return "";

  let normalized = text;

  // 1. Convert Arabic-Indic digits to Western digits
  normalized = normalized.replace(/[٠-٩]/g, (ch) => ARABIC_DIGITS[ch] || ch);

  // 2. Remove diacritics (tashkeel)
  normalized = normalized.replace(/[\u064B-\u065F\u0670\u0640]/g, "");

  // 3. Normalize Alef variants
  normalized = normalized.replace(/[\u0622\u0623\u0625]/g, "\u0627"); // أ، إ، آ → ا

  // 4. Normalize Teh Marbuta
  normalized = normalized.replace(/\u0629/g, "\u0647"); // ة → ه

  // 5. Normalize Yeh variants
  normalized = normalized.replace(/[\u064A\u06CC]/g, "\u064A"); // ي

  // 6. Normalize Kaf variants
  normalized = normalized.replace(/[\u06A9\u0643]/g, "\u0643"); // ك

  // 7. Whitespace normalization
  normalized = normalized.replace(/\s+/g, " ").trim();

  return normalized;
}

export function extractNumbers(text: string): Array<{ value: number; original: string; position: [number, number] }> {
  const results: Array<{ value: number; original: string; position: [number, number] }> = [];

  // Pattern 1: Western digits (with optional commas/decimals)
  const digitPattern = /\d{1,3}(?:,\d{3})*(?:\.\d+)?|\d+(?:\.\d+)?/g;
  let match: RegExpExecArray | null;
  while ((match = digitPattern.exec(text)) !== null) {
    const clean = match[0].replace(/,/g, "");
    const val = parseFloat(clean);
    if (!isNaN(val)) {
      results.push({
        value: val,
        original: match[0],
        position: [match.index, match.index + match[0].length],
      });
    }
  }

  // Pattern 2: Written Arabic numbers
  const words = text.split(/\s+/);
  let i = 0;
  while (i < words.length) {
    // Try compound numbers first (e.g., "خمسة آلاف")
    let found = false;
    for (let len = Math.min(5, words.length - i); len >= 1; len--) {
      const phrase = words.slice(i, i + len).join(" ");
      const compoundValue = parseWrittenNumber(phrase);
      if (compoundValue !== null) {
        const startPos = text.indexOf(words[i]);
        const endPos = startPos + phrase.length;
        results.push({
          value: compoundValue,
          original: phrase,
          position: [startPos, endPos],
        });
        i += len;
        found = true;
        break;
      }
    }
    if (!found) {
      // Try single word
      const singleValue = ARABIC_NUMBERS[normalizeArabicText(words[i])];
      if (singleValue !== undefined) {
        const pos = text.indexOf(words[i]);
        results.push({
          value: singleValue,
          original: words[i],
          position: [pos, pos + words[i].length],
        });
      }
      i++;
    }
  }

  // Merge and deduplicate
  return mergeOverlappingNumbers(results);
}

function parseWrittenNumber(phrase: string): number | null {
  const normalized = normalizeArabicText(phrase).trim();
  const parts = normalized.split(/\s+/);

  // Direct match
  const direct = ARABIC_NUMBERS[normalized];
  if (direct !== undefined) return direct;

  // Compound: "خمسة آلاف" → 5000
  if (parts.length === 2) {
    const first = ARABIC_NUMBERS[parts[0]];
    const second = ARABIC_NUMBERS[parts[1]];
    if (first !== undefined && second !== undefined && COMPOUND_MULTIPLIERS.includes(parts[1])) {
      return first * second;
    }
    // "خمس الاف" (with definite article)
    if (parts[0] === "ال" && second !== undefined) {
      return second;
    }
  }

  // "خمسة وعشرين" → 25
  if (normalized.includes(" و ")) {
    const subParts = normalized.split(" و ");
    let total = 0;
    for (const p of subParts) {
      const val = ARABIC_NUMBERS[p.trim()];
      if (val !== undefined) total += val;
    }
    if (total > 0) return total;
  }

  return null;
}

function mergeOverlappingNumbers(
  results: Array<{ value: number; original: string; position: [number, number] }>
): Array<{ value: number; original: string; position: [number, number] }> {
  if (results.length <= 1) return results;

  // Sort by position
  results.sort((a, b) => a.position[0] - b.position[0]);

  const merged: typeof results = [results[0]];
  for (let i = 1; i < results.length; i++) {
    const last = merged[merged.length - 1];
    const current = results[i];

    // Check for overlap
    if (current.position[0] < last.position[1]) {
      // Overlapping - keep the larger number
      if (current.value > last.value) {
        merged[merged.length - 1] = current;
      }
    } else {
      merged.push(current);
    }
  }

  return merged;
}

export function normalizeCurrency(text: string): { currency: string; confidence: number } {
  const normalized = normalizeArabicText(text).toLowerCase();

  // SAR / Saudi Riyal patterns
  if (/\b(ريال|ريالات|ر\.س|رس|sr|sar|riyal|riyals)\b/.test(normalized)) {
    return { currency: "SAR", confidence: 0.95 };
  }
  // USD / Dollar patterns
  if (/\b(دولار|دولارات|\$|usd|dollar|dollars)\b/.test(normalized)) {
    return { currency: "USD", confidence: 0.95 };
  }
  // AED / Dirham patterns
  if (/\b(درهم|دراهم|aed|dh|dirham|dirhams)\b/.test(normalized)) {
    return { currency: "AED", confidence: 0.95 };
  }
  // EGP / Egyptian Pound
  if (/\b(جنيه|جنيهات|egp|eg\.p|pound)\b/.test(normalized)) {
    return { currency: "EGP", confidence: 0.9 };
  }
  // KWD / Kuwaiti Dinar
  if (/\b(دينار|دنانير|kwd|kd|dinar)\b/.test(normalized)) {
    return { currency: "KWD", confidence: 0.9 };
  }

  // Default: SAR for Arabic context
  return { currency: "SAR", confidence: 0.6 };
}

export function detectDialect(text: string): { dialect: string; confidence: number } {
  const normalized = normalizeArabicText(text).toLowerCase();

  // Gulf / Saudi dialect markers
  const gulfMarkers = ["سويت", "يالله", "هال", "دحين", "شلون", "هاذا", "يلا", "ان شاء"];
  const gulfCount = gulfMarkers.filter((m) => normalized.includes(m)).length;

  // Egyptian dialect markers
  const egyptianMarkers = ["عملت", "عندي", "ب", "احنا", "ايه", "ازاي", "عايز", "عايزه"];
  const egyptianCount = egyptianMarkers.filter((m) => normalized.includes(m)).length;

  // Levantine markers
  const levantineMarkers = ["عملت", "عندي", "شو", "كيف", "هيدا", "هاي", "يلا"];
  const levantineCount = levantineMarkers.filter((m) => normalized.includes(m)).length;

  // Maghrebi markers
  const maghrebiMarkers = ["دارت", "واخا", "شحال", "هاذ", "واخا", "شنو"];
  const maghrebiCount = maghrebiMarkers.filter((m) => normalized.includes(m)).length;

  const counts = [
    { dialect: "gulf", count: gulfCount },
    { dialect: "egyptian", count: egyptianCount },
    { dialect: "levantine", count: levantineCount },
    { dialect: "maghrebi", count: maghrebiCount },
  ];

  counts.sort((a, b) => b.count - a.count);

  if (counts[0].count === 0) {
    return { dialect: "msa", confidence: 0.8 }; // Modern Standard Arabic
  }

  const total = counts.reduce((s, c) => s + c.count, 0);
  return {
    dialect: counts[0].dialect,
    confidence: total > 0 ? counts[0].count / total : 0.5,
  };
}
