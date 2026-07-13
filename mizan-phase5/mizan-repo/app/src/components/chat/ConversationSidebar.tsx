import { cn } from "@/lib/utils";
import { Plus, MessageSquare, Clock, CheckCircle2, Archive } from "lucide-react";
import type { Conversation } from "@/types/chat";

interface ConversationSidebarProps {
  conversations: Conversation[];
  activeId?: number;
  onSelect: (id: number) => void;
  onNew: () => void;
}

export function ConversationSidebar({
  conversations,
  activeId,
  onSelect,
  onNew,
}: ConversationSidebarProps) {
  return (
    <div className="w-64 bg-gray-50 border-l h-full flex flex-col">
      {/* Header */}
      <div className="p-4 border-b bg-white">
        <button
          onClick={onNew}
          className="w-full flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg px-4 py-2.5 text-sm font-medium transition-colors"
        >
          <Plus size={16} />
          <span>محادثة جديدة</span>
        </button>
      </div>

      {/* Conversation list */}
      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {conversations.length === 0 && (
          <div className="text-center py-8 text-gray-400 text-sm">
            <MessageSquare size={32} className="mx-auto mb-2 opacity-40" />
            <p>لا توجد محادثات</p>
            <p className="text-xs mt-1">ابدأ محادثة جديدة</p>
          </div>
        )}

        {conversations.map((conv) => (
          <button
            key={conv.id}
            onClick={() => onSelect(conv.id)}
            className={cn(
              "w-full text-right px-3 py-2.5 rounded-lg text-sm transition-colors flex items-start gap-2",
              activeId === conv.id
                ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                : "hover:bg-gray-100 text-gray-700"
            )}
          >
            <div className="mt-0.5 flex-shrink-0">
              {conv.status === "active" && (
                <MessageSquare size={14} className="text-emerald-500" />
              )}
              {conv.status === "completed" && (
                <CheckCircle2 size={14} className="text-blue-500" />
              )}
              {conv.status === "archived" && (
                <Archive size={14} className="text-gray-400" />
              )}
              {conv.status === "paused" && (
                <Clock size={14} className="text-amber-500" />
              )}
            </div>
            <div className="flex-1 min-w-0">
              <p className="truncate font-medium">{conv.title}</p>
              <p className="text-xs text-gray-400 mt-0.5">
                {new Date(conv.updatedAt).toLocaleDateString("ar-SA")}
              </p>
            </div>
          </button>
        ))}
      </div>

      {/* Footer */}
      <div className="p-3 border-t bg-white">
        <div className="text-xs text-center text-gray-400">
          Mizan v1.0 — المرحلة الأولى
        </div>
      </div>
    </div>
  );
}
