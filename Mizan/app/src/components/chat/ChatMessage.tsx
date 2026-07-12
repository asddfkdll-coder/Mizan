import { cn } from "@/lib/utils";
import { User, Bot, AlertCircle, CheckCircle2, HelpCircle } from "lucide-react";
import type { ChatMessage as ChatMessageType } from "@/types/chat";

interface ChatMessageProps {
  message: ChatMessageType;
}

export function ChatMessage({ message }: ChatMessageProps) {
  const isUser = message.role === "user";

  return (
    <div
      className={cn(
        "flex gap-3 mb-4",
        isUser ? "flex-row-reverse" : "flex-row"
      )}
    >
      {/* Avatar */}
      <div
        className={cn(
          "flex-shrink-0 w-9 h-9 rounded-full flex items-center justify-center",
          isUser
            ? "bg-emerald-100 text-emerald-700"
            : "bg-blue-100 text-blue-700"
        )}
      >
        {isUser ? <User size={18} /> : <Bot size={18} />}
      </div>

      {/* Message bubble */}
      <div
        className={cn(
          "max-w-[80%] rounded-2xl px-4 py-3",
          isUser
            ? "bg-emerald-600 text-white rounded-tr-sm"
            : "bg-gray-100 text-gray-800 rounded-tl-sm"
        )}
      >
        <p className="text-sm whitespace-pre-wrap leading-relaxed">{message.content}</p>

        {/* Metadata for assistant messages */}
        {!isUser && message.intent && (
          <div className="mt-2 flex flex-wrap gap-2">
            <span className="inline-flex items-center gap-1 text-xs bg-blue-200/50 text-blue-700 px-2 py-0.5 rounded-full">
              <CheckCircle2 size={10} />
              {getIntentLabel(message.intent)}
            </span>
            {message.confidence !== undefined && (
              <span
                className={cn(
                  "inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full",
                  message.confidence > 0.7
                    ? "bg-green-200/50 text-green-700"
                    : message.confidence > 0.4
                    ? "bg-yellow-200/50 text-yellow-700"
                    : "bg-red-200/50 text-red-700"
                )}
              >
                <AlertCircle size={10} />
                {Math.round(message.confidence * 100)}%
              </span>
            )}
          </div>
        )}

        {/* Clarifying questions */}
        {!isUser && message.clarifyingQuestions && message.clarifyingQuestions.length > 0 && (
          <div className="mt-3 space-y-1.5 border-t border-gray-200 pt-2">
            {message.clarifyingQuestions.map((q, i) => (
              <div
                key={i}
                className="flex items-start gap-1.5 text-xs text-amber-700"
              >
                <HelpCircle size={12} className="mt-0.5 flex-shrink-0" />
                <span>{q}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function getIntentLabel(intent: string): string {
  const labels: Record<string, string> = {
    expense: "مصروفات",
    revenue: "إيرادات",
    purchase: "شراء",
    sale: "بيع",
    transfer: "تحويل",
    debt: "دين",
    loan: "سلفة",
    advance: "عهدة",
    salary: "مرتب",
    rent: "إيجار",
    invoice: "فاتورة",
    discount: "خصم",
    tax: "ضريبة",
    bank_reconcile: "مطابقة بنكية",
    deposit: "إيداع",
    withdrawal: "سحب",
    unknown: "غير محدد",
  };
  return labels[intent] || intent;
}
