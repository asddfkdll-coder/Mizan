// ============================================================
// Phase 5: Notifications Page
// ============================================================

import { useState } from "react";
import { Link } from "react-router";
import { trpc } from "@/providers/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Bell, Check, Trash2, AlertCircle, Info, CheckCircle, XCircle, MessageSquare, Clock } from "lucide-react";

const typeIcons: Record<string, typeof Info> = {
  info: Info,
  success: CheckCircle,
  warning: AlertCircle,
  error: XCircle,
  alert: AlertCircle,
  task_completed: CheckCircle,
  approval_request: MessageSquare,
  reminder: Clock,
  system: Info,
};

const typeColors: Record<string, string> = {
  info: "border-l-blue-400",
  success: "border-l-green-400",
  warning: "border-l-yellow-400",
  error: "border-l-red-400",
  alert: "border-l-orange-400",
  task_completed: "border-l-emerald-400",
  approval_request: "border-l-pink-400",
  reminder: "border-l-purple-400",
  system: "border-l-gray-400",
};

export default function NotificationsPage() {
  const [filter, setFilter] = useState<string>("");

  const utils = trpc.useUtils();
  const { data: notificationsList } = trpc.notification.list.useQuery(
    { status: filter as any, limit: 50 },
    { refetchInterval: 5000 }
  );
  const { data: unreadData } = trpc.notification.unreadCount.useQuery(undefined, { refetchInterval: 5000 });

  const markReadMutation = trpc.notification.markRead.useMutation({ onSuccess: () => utils.notification.list.invalidate() });
  const dismissMutation = trpc.notification.dismiss.useMutation({ onSuccess: () => utils.notification.list.invalidate() });
  const dismissAllMutation = trpc.notification.dismissAll.useMutation({ onSuccess: () => utils.notification.list.invalidate() });

  const unreadCount = unreadData?.count || 0;

  return (
    <div className="min-h-screen bg-gray-50" dir="rtl">
      <div className="bg-white border-b px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link to="/phase5"><Button variant="ghost" size="sm">Dashboard</Button></Link>
            <h1 className="text-xl font-bold">Notification Center</h1>
            {unreadCount > 0 && <Badge variant="destructive" className="text-xs">{unreadCount} new</Badge>}
          </div>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={() => dismissAllMutation.mutate({})}>Clear All</Button>
          </div>
        </div>
      </div>

      <div className="p-6 max-w-4xl mx-auto">
        {/* Filters */}
        <div className="flex gap-2 mb-6">
          {["", "pending", "sent", "delivered", "read", "failed"].map((s) => (
            <Button key={s} size="sm" variant={filter === s ? "default" : "outline"} onClick={() => setFilter(s)}>
              {s || "All"}
            </Button>
          ))}
        </div>

        {/* Notifications */}
        <div className="space-y-3">
          {notificationsList?.map((notif) => {
            const Icon = typeIcons[notif.notificationType] || Info;
            const isUnread = ["pending", "sent", "delivered"].includes(notif.status);
            return (
              <Card key={notif.id} className={`border-r-4 ${typeColors[notif.notificationType] || "border-l-gray-400"} ${isUnread ? "bg-white" : "bg-gray-50"}`}>
                <CardContent className="p-4">
                  <div className="flex items-start justify-between">
                    <div className="flex items-start gap-3">
                      <Icon className={`w-5 h-5 mt-0.5 ${isUnread ? "text-blue-500" : "text-gray-400"}`} />
                      <div>
                        <h3 className={`font-semibold text-sm ${isUnread ? "text-gray-900" : "text-gray-600"}`}>{notif.title}</h3>
                        {notif.body && <p className="text-sm text-gray-500 mt-0.5">{notif.body}</p>}
                        <div className="flex gap-2 mt-2">
                          <Badge variant="outline" className="text-xs">{notif.notificationType}</Badge>
                          <Badge variant="outline" className="text-xs">{notif.channel}</Badge>
                          <Badge className="text-xs" variant={notif.priority === "urgent" ? "destructive" : "secondary"}>{notif.priority}</Badge>
                          <span className="text-xs text-gray-400">{new Date(notif.createdAt).toLocaleString("ar-SA")}</span>
                        </div>
                      </div>
                    </div>
                    <div className="flex gap-1">
                      {isUnread && (
                        <Button size="sm" variant="ghost" onClick={() => markReadMutation.mutate({ id: notif.id })}><Check className="w-4 h-4" /></Button>
                      )}
                      <Button size="sm" variant="ghost" onClick={() => dismissMutation.mutate({ id: notif.id })}><Trash2 className="w-4 h-4 text-gray-400" /></Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
          {(!notificationsList || notificationsList.length === 0) && (
            <div className="text-center py-12">
              <Bell className="w-12 h-12 text-gray-300 mx-auto mb-3" />
              <p className="text-gray-400">No notifications</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
