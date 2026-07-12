import { useState, useRef, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { trpc } from "@/providers/trpc";
import { ConversationSidebar } from "@/components/chat/ConversationSidebar";
import { ChatMessage } from "@/components/chat/ChatMessage";
import { ChatInput } from "@/components/chat/ChatInput";
import { OperationPreview } from "@/components/accounting/OperationPreview";
import type { ChatMessage as ChatMessageType, Conversation } from "@/types/chat";
import { Bot, BookOpen, Sparkles } from "lucide-react";

export default function ChatPage() {
  const { user } = useAuth();
  const [activeConversationId, setActiveConversationId] = useState<number | undefined>();
  const [messages, setMessages] = useState<ChatMessageType[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [currentOperation, setCurrentOperation] = useState<Record<string, unknown> | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Fetch conversations
  const { data: conversations = [] } = trpc.conversation.list.useQuery(
    { userId: user?.id || 0, limit: 50 },
    { enabled: !!user }
  );

  // Fetch messages for active conversation
  const { data: dbMessages = [] } = trpc.message.list.useQuery(
    { conversationId: activeConversationId || 0, limit: 100 },
    { enabled: !!activeConversationId }
  );

  // Mutations
  const createConversation = trpc.conversation.create.useMutation();
  const sendMessage = trpc.message.send.useMutation();
  const utils = trpc.useUtils();

  // Scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Load DB messages
  useEffect(() => {
    if (dbMessages.length > 0) {
      const formatted: ChatMessageType[] = dbMessages.map((m) => ({
        id: m.id,
        role: m.role as "user" | "assistant" | "system",
        content: m.content || "",
        intent: m.intent,
        confidence: m.intentConfidence ? parseFloat(m.intentConfidence) : undefined,
        missingFields: (m.missingFields as string[]) || [],
        clarifyingQuestions: (m.clarifyingQuestions as string[]) || [],
        createdAt: m.createdAt,
      }));
      setMessages(formatted);
    }
  }, [dbMessages]);

  const handleNewConversation = async () => {
    if (!user) return;
    const conv = await createConversation.mutateAsync({
      userId: user.id,
      title: "محادثة جديدة",
    });
    setActiveConversationId(conv.id);
    setMessages([]);
    setCurrentOperation(null);
    utils.conversation.list.invalidate({ userId: user.id });
  };

  const handleSendMessage = async (content: string) => {
    if (!user || !activeConversationId) return;

    // Add user message to UI
    const userMsg: ChatMessageType = {
      id: Date.now(),
      role: "user",
      content,
      createdAt: new Date(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setIsLoading(true);

    try {
      const result = await sendMessage.mutateAsync({
        conversationId: activeConversationId,
        userId: user.id,
        content,
      });

      // Add assistant message
      const assistantMsg: ChatMessageType = {
        id: result.assistantMessage.id,
        role: "assistant",
        content: result.assistantMessage.content,
        intent: result.assistantMessage.intent || undefined,
        confidence: result.assistantMessage.confidence,
        missingFields: result.assistantMessage.missingFields.map((f) => f.field),
        clarifyingQuestions: result.assistantMessage.clarifyingQuestions,
        createdAt: new Date(),
      };
      setMessages((prev) => [...prev, assistantMsg]);

      // Set current operation for preview
      if (result.assistantMessage.operation) {
        setCurrentOperation(result.assistantMessage.operation as unknown as Record<string, unknown>);
      }
    } catch (error) {
      console.error("Error sending message:", error);
      // Add error message
      const errorMsg: ChatMessageType = {
        id: Date.now() + 1,
        role: "assistant",
        content: "عذراً، حدث خطأ في معالجة رسالتك. الرجاء المحاولة مرة أخرى.",
        createdAt: new Date(),
      };
      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      setIsLoading(false);
    }
  };

  const typedConversations: Conversation[] = conversations.map((c) => ({
    id: c.id,
    title: c.title,
    status: c.status as "active" | "paused" | "completed" | "archived",
    createdAt: c.createdAt,
    updatedAt: c.updatedAt,
  }));

  return (
    <div className="h-screen flex flex-col bg-gray-100">
      {/* Top bar */}
      <header className="bg-white border-b px-6 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 bg-emerald-600 rounded-lg flex items-center justify-center">
            <Bot size={20} className="text-white" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-gray-900">Mizan</h1>
            <p className="text-xs text-gray-500">المحاسب الذكي — المرحلة الأولى</p>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-1.5 text-xs text-gray-500">
            <Sparkles size={12} className="text-amber-500" />
            <span>محرك المحادثة الذكي</span>
          </div>
          {user && (
            <div className="flex items-center gap-2 text-sm text-gray-600">
              <span className="w-7 h-7 bg-emerald-100 rounded-full flex items-center justify-center text-emerald-700 text-xs font-bold">
                {user.name?.charAt(0) || "U"}
              </span>
              <span className="hidden md:inline">{user.name}</span>
            </div>
          )}
        </div>
      </header>

      {/* Main content */}
      <div className="flex-1 flex overflow-hidden">
        {/* Sidebar */}
        <div className="hidden md:block">
          <ConversationSidebar
            conversations={typedConversations}
            activeId={activeConversationId}
            onSelect={setActiveConversationId}
            onNew={handleNewConversation}
          />
        </div>

        {/* Chat area */}
        <div className="flex-1 flex flex-col">
          {!activeConversationId ? (
            <div className="flex-1 flex items-center justify-center">
              <div className="text-center max-w-md px-6">
                <div className="w-20 h-20 bg-emerald-50 rounded-2xl flex items-center justify-center mx-auto mb-4">
                  <BookOpen size={36} className="text-emerald-600" />
                </div>
                <h2 className="text-xl font-bold text-gray-900 mb-2">
                  مرحباً بك في Mizan
                </h2>
                <p className="text-sm text-gray-600 mb-6 leading-relaxed">
                  محرك المحادثة الذكي للمحاسبة العربية. ابدأ محادثة جديدة لوصف
                  عملياتك المحاسبية باللغة العربية.
                </p>
                <button
                  onClick={handleNewConversation}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white px-6 py-2.5 rounded-lg text-sm font-medium transition-colors"
                >
                  بدء محادثة جديدة
                </button>
                <div className="mt-6 text-xs text-gray-400 space-y-1">
                  <p>أمثلة:</p>
                  <p>"دفعت خمسة آلاف ريال إيجار المكتب"</p>
                  <p>"اشتريت أوراق عمل ب ٢٥٠ ريال"</p>
                  <p>"استلمت مبلغ ١٠٠٠٠ ريال من العميل أحمد"</p>
                </div>
              </div>
            </div>
          ) : (
            <>
              {/* Messages */}
              <div className="flex-1 overflow-y-auto px-4 py-6">
                <div className="max-w-3xl mx-auto space-y-1">
                  {messages.map((msg) => (
                    <ChatMessage key={msg.id} message={msg} />
                  ))}
                  <div ref={messagesEndRef} />
                </div>
              </div>

              {/* Operation preview (if available) */}
              {currentOperation && (
                <div className="px-4 pb-2 max-w-3xl mx-auto w-full">
                  <OperationPreview
                    operation={currentOperation as unknown as import("@/types/chat").AccountingOperationPreview}
                  />
                </div>
              )}

              {/* Input */}
              <ChatInput
                onSend={handleSendMessage}
                isLoading={isLoading}
              />
            </>
          )}
        </div>
      </div>
    </div>
  );
}
