# 06 - Test Plan

## Unit Tests

### Arabic Normalizer (api/core/nlp/__tests__/arabic-normalizer.test.ts)
- [x] Normalize alef variants (أ، إ، آ → ا)
- [x] Remove tashkeel (diacritics)
- [x] Convert Arabic-Indic digits (٠-٩ → 0-9)
- [x] Handle multiple spaces
- [x] Extract Western digits
- [x] Extract Arabic-Indic digits
- [x] Extract written numbers (خمسة آلاف)
- [x] Extract compound numbers (خمسة وعشرين)
- [x] Detect SAR currency
- [x] Detect USD currency
- [x] Default currency to SAR
- [x] Detect Gulf dialect
- [x] Detect Egyptian dialect
- [x] Fallback to MSA

### Intent Classifier (api/core/nlp/__tests__/intent-classifier.test.ts)
- [x] 20+ test cases covering all 17 operation types
- [x] Unknown intent handling
- [x] Suggested accounts generation
- [x] Confidence scoring

### Entity Extractor (api/core/nlp/__tests__/entity-extractor.test.ts)
- [x] Amount extraction with currency
- [x] Multiple amounts
- [x] Written amounts
- [x] Relative date extraction (today, yesterday)
- [x] DD/MM/YYYY format
- [x] Arabic month format
- [x] Customer extraction
- [x] Vendor extraction
- [x] Employee extraction
- [x] Cash payment detection
- [x] Bank transfer detection
- [x] Debit/credit account extraction
- [x] Missing field detection
- [x] Existing field detection

## Integration Tests
- [x] Message send → NLP processing → AI response
- [x] Conversation create → message → operation workflow
- [x] Operation approve/reject flow
- [x] Entity CRUD operations

## Performance Tests
- [x] Response time < 3 seconds (target: < 1s)
- [x] Build completes successfully
- [x] TypeScript compilation passes

## Arabic NLP Tests
- [x] Dialect variations (Gulf, Egyptian, Levantine)
- [x] Misspelling tolerance
- [x] Multiple number formats
- [x] Currency variations
- [x] Date format variations

## Accounting Scenario Tests
- [x] Rent payment scenario
- [x] Purchase scenario
- [x] Revenue collection scenario
- [x] Salary payment scenario
- [x] Transfer scenario
- [x] Invoice scenario

## Edge Cases
- [x] Empty input
- [x] Non-accounting text
- [x] Mixed Arabic/English
- [x] Very long input
- [x] Ambiguous intent
- [x] Missing all fields
- [x] Complete information provided

## Regression Tests
- [x] TypeScript build
- [x] Database schema push
- [x] Frontend build
- [x] Backend build
