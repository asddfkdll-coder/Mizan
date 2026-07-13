// ============================================================
// Conversation Intelligence Engine
// Main orchestrator that processes user messages and produces
// structured accounting operations
// ============================================================

import {
  normalizeArabicText,
  detectDialect,
} from "../nlp/arabic-normalizer";
import { classifyIntent } from "../nlp/intent-classifier";
import {
  extractAmounts,
  extractDates,
  extractParties,
  extractPaymentMethod,
  extractAccounts,
  extractDescription,
  detectMissingFields,
} from "../nlp/entity-extractor";
import type {
  NLPResult,
  StructuredOperation,
  ConversationContext,
  ExtractedAmount,
  ExtractedParty,
  MissingField,
} from "../../types/accounting";

// ============================================================
// Main Engine
// ============================================================
export class ConversationEngine {
  private context: ConversationContext;

  constructor(initialContext?: Partial<ConversationContext>) {
    this.context = {
      lastOperationType: undefined,
      mentionedEntities: [],
      pendingQuestions: [],
      userPreferences: {},
      sessionData: {},
      ...initialContext,
    };
  }

  /**
   * Process a user message through the full NLP pipeline
   */
  async processMessage(text: string): Promise<NLPResult> {
    const startTime = Date.now();

    // Step 1: Normalize text
    const normalizedText = normalizeArabicText(text);
    const dialectInfo = detectDialect(text);

    // Step 2: Classify intent
    const intent = classifyIntent(text);

    // Step 3: Extract entities
    const amounts = extractAmounts(text);
    const dates = extractDates(text);
    const parties = extractParties(text);
    const paymentMethod = extractPaymentMethod(text);
    const accounts = extractAccounts(text);
    const description = extractDescription(text, intent.primaryType);

    // Step 4: Build structured operation
    const primaryAmount = amounts.length > 0 ? amounts[0] : undefined;
    const primaryDate = dates.length > 0 ? dates[0] : undefined;
    const primaryDateConverted = primaryDate ? {
      value: primaryDate.value,
      originalText: primaryDate.originalText,
      isApproximate: primaryDate.isApproximate,
      confidence: primaryDate.confidence,
    } : undefined;
    const primaryParty = parties.length > 0 ? parties[0] : undefined;

    const operation: StructuredOperation = {
      type: intent.primaryType,
      status: "draft",
      amount: primaryAmount,
      date: primaryDateConverted,
      party: primaryParty,
      paymentMethod: paymentMethod.method as unknown as undefined,
      description,
      debitAccount: accounts.debit,
      creditAccount: accounts.credit,
      missingFields: [],
      clarifyingQuestions: [],
      confidence: 0,
      rawExtraction: {
        originalText: text,
        normalizedText,
        extractedEntities: {
          amounts: amounts.map((a) => a.originalText),
          dates: dates.map((d) => d.originalText),
          parties: parties.map((p) => ({ name: p.name, type: p.type })),
          paymentMethod: paymentMethod.method,
          accounts,
        },
        dialect: dialectInfo,
      },
    };

    // Step 5: Detect missing fields
    const missingFields = detectMissingFields(operation, intent.primaryType);
    operation.missingFields = missingFields;

    // Step 6: Generate clarifying questions
    const clarifyingQuestions = this.generateQuestions(missingFields, intent.primaryType, operation);
    operation.clarifyingQuestions = clarifyingQuestions;

    // Step 7: Calculate overall confidence
    const overallConfidence = this.calculateOverallConfidence(
      intent,
      amounts.length,
      dates.length,
      parties.length,
      missingFields.length
    );
    operation.confidence = overallConfidence;

    // Step 8: Update context
    this.context.lastOperationType = intent.primaryType;
    if (primaryParty) {
      this.context.mentionedEntities.push(primaryParty.name);
    }
    this.context.pendingQuestions = clarifyingQuestions;
    this.context.sessionData = {
      ...this.context.sessionData,
      lastAmount: primaryAmount?.value,
      lastParty: primaryParty?.name,
    };

    const processingTimeMs = Date.now() - startTime;

    return {
      originalText: text,
      normalizedText,
      language: "ar",
      dialect: dialectInfo.dialect,
      intent,
      entities: this.convertToEntities(amounts, dates, parties),
      amounts,
      dates,
      parties,
      missingFields,
      clarifyingQuestions,
      operation,
      confidence: overallConfidence,
      processingTimeMs,
    };
  }

  /**
   * Process a clarification response from the user
   */
  async processClarification(
    originalResult: NLPResult,
    clarificationText: string
  ): Promise<NLPResult> {
    // Re-process the combined text
    const combinedText = `${originalResult.originalText} ${clarificationText}`;
    const newResult = await this.processMessage(combinedText);

    // Merge with original result
    return {
      ...newResult,
      originalText: originalResult.originalText,
      operation: {
        ...newResult.operation,
        status: newResult.operation.missingFields.length === 0 ? "ready" : "pending_info",
      },
    };
  }

  /**
   * Get current context
   */
  getContext(): ConversationContext {
    return { ...this.context };
  }

  /**
   * Reset context
   */
  resetContext(): void {
    this.context = {
      lastOperationType: undefined,
      mentionedEntities: [],
      pendingQuestions: [],
      userPreferences: {},
      sessionData: {},
    };
  }

  // ============================================================
  // Private Helpers
  // ============================================================

  private generateQuestions(
    missingFields: MissingField[],
    operationType: string,
    operation: StructuredOperation
  ): string[] {
    const questions: string[] = [];

    for (const field of missingFields) {
      if (field.priority === "required") {
        questions.push(this.formatQuestion(field, operationType, operation));
      }
    }

    // Add one recommended question if no required ones
    if (questions.length === 0) {
      for (const field of missingFields) {
        if (field.priority === "recommended") {
          questions.push(this.formatQuestion(field, operationType, operation));
          break;
        }
      }
    }

    return questions;
  }

  private formatQuestion(
    field: MissingField,
    operationType: string,
    operation: StructuredOperation
  ): string {
    let question = field.question;

    // Personalize based on context
    if (field.field === "amount" && operation.party) {
      question = `كم المبلغ ${operationType === "expense" ? "المدفوع" : operationType === "revenue" ? "المستلم" : ""} ${operation.party.name ? `لـ ${operation.party.name}` : ""}؟`;
    }

    if (field.example) {
      question += ` (${field.example})`;
    }

    return question;
  }

  private calculateOverallConfidence(
    intent: { confidence: number; primaryType: string },
    amountCount: number,
    dateCount: number,
    partyCount: number,
    missingCount: number
  ): number {
    let score = intent.confidence * 0.4; // Intent is 40% of confidence

    if (amountCount > 0) score += 0.25;
    if (dateCount > 0) score += 0.1;
    if (partyCount > 0) score += 0.1;

    // Penalty for missing required fields
    const missingPenalty = Math.min(missingCount * 0.15, 0.5);
    score -= missingPenalty;

    return Math.max(0.05, Math.min(0.95, score));
  }

  private convertToEntities(
    amounts: ExtractedAmount[],
    dates: Array<{ originalText: string; value: Date; isApproximate: boolean; confidence: number }>,
    parties: ExtractedParty[]
  ): Array<{ type: string; value: string; normalizedValue: string; position: [number, number]; confidence: number }> {
    const entities: Array<{ type: string; value: string; normalizedValue: string; position: [number, number]; confidence: number }> = [];

    for (const a of amounts) {
      entities.push({
        type: "amount",
        value: a.originalText,
        normalizedValue: a.value.toString(),
        position: [0, 0],
        confidence: a.confidence,
      });
    }

    for (const d of dates) {
      entities.push({
        type: "date",
        value: d.originalText,
        normalizedValue: d.value.toISOString(),
        position: [0, 0] as [number, number],
        confidence: d.confidence,
      });
    }

    for (const p of parties) {
      entities.push({
        type: "party",
        value: p.name,
        normalizedValue: p.name,
        position: [0, 0],
        confidence: p.confidence,
      });
    }

    return entities;
  }
}

// Singleton instance
let engineInstance: ConversationEngine | null = null;

export function getConversationEngine(context?: Partial<ConversationContext>): ConversationEngine {
  if (!engineInstance) {
    engineInstance = new ConversationEngine(context);
  }
  return engineInstance;
}

export function resetEngine(): void {
  engineInstance = null;
}
