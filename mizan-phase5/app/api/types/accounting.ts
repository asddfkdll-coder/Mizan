// ============================================================
// Accounting Types & Enums
// ============================================================

export type OperationType =
  | "expense"
  | "revenue"
  | "purchase"
  | "sale"
  | "transfer"
  | "debt"
  | "loan"
  | "advance"
  | "salary"
  | "rent"
  | "invoice"
  | "discount"
  | "tax"
  | "bank_reconcile"
  | "deposit"
  | "withdrawal"
  | "unknown";

export type PartyType = "customer" | "vendor" | "employee" | "bank" | "cash" | "other";

export type PaymentMethod =
  | "cash"
  | "bank_transfer"
  | "credit_card"
  | "debit_card"
  | "check"
  | "online_payment"
  | "crypto"
  | "unknown";

export interface ExtractedAmount {
  value: number;
  currency: string;
  originalText: string;
  confidence: number;
}

export interface ExtractedDate {
  value: Date;
  originalText: string;
  isApproximate: boolean;
  confidence: number;
}

export interface ExtractedEntity {
  type: string;
  value: string;
  normalizedValue: string;
  position: [number, number];
  confidence: number;
}

export interface ExtractedParty {
  name: string;
  type: PartyType;
  confidence: number;
}

export interface AccountingIntent {
  primaryType: OperationType;
  secondaryTypes: OperationType[];
  confidence: number;
  suggestedAccounts: string[];
}

export interface MissingField {
  field: string;
  question: string;
  priority: "required" | "recommended" | "optional";
  example?: string;
}

export interface StructuredOperation {
  type: OperationType;
  status: "draft" | "pending_info" | "ready" | "approved" | "rejected" | "cancelled";
  amount?: ExtractedAmount;
  date?: ExtractedDate;
  party?: ExtractedParty;
  paymentMethod?: PaymentMethod;
  description?: string;
  debitAccount?: string;
  creditAccount?: string;
  category?: string;
  subcategory?: string;
  items?: OperationLineItem[];
  missingFields: MissingField[];
  clarifyingQuestions: string[];
  confidence: number;
  rawExtraction: Record<string, unknown>;
}

export interface OperationLineItem {
  description: string;
  quantity: number;
  unitPrice?: number;
  totalAmount?: number;
  discount?: number;
  taxRate?: number;
  account?: string;
  category?: string;
}

export interface ConversationContext {
  lastOperationType?: OperationType;
  mentionedEntities: string[];
  pendingQuestions: string[];
  userPreferences: Record<string, unknown>;
  sessionData: Record<string, unknown>;
}

export interface NLPResult {
  originalText: string;
  normalizedText: string;
  language: string;
  dialect?: string;
  intent: AccountingIntent;
  entities: ExtractedEntity[];
  amounts: ExtractedAmount[];
  dates: ExtractedDate[];
  parties: ExtractedParty[];
  missingFields: MissingField[];
  clarifyingQuestions: string[];
  operation: StructuredOperation;
  confidence: number;
  processingTimeMs: number;
}
