export interface ChatMessage {
  id: number;
  role: "user" | "assistant" | "system";
  content: string;
  intent?: string | null;
  confidence?: number;
  missingFields?: string[];
  clarifyingQuestions?: string[];
  createdAt: Date;
}

export interface Conversation {
  id: number;
  title: string;
  status: "active" | "paused" | "completed" | "archived";
  createdAt: Date;
  updatedAt: Date;
}

export interface AccountingOperationPreview {
  type: string;
  status: string;
  amount?: {
    value: number;
    currency: string;
    originalText: string;
  };
  date?: {
    value: Date;
    originalText: string;
    isApproximate: boolean;
  };
  party?: {
    name: string;
    type: string;
  };
  paymentMethod?: string;
  description?: string;
  debitAccount?: string;
  creditAccount?: string;
  missingFields: Array<{
    field: string;
    question: string;
    priority: string;
  }>;
  clarifyingQuestions: string[];
  confidence: number;
}
