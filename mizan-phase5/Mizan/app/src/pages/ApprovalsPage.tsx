// ============================================================
// Phase 5: Approvals Page
// ============================================================

import { useState } from "react";
import { Link } from "react-router";
import { trpc } from "@/providers/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ClipboardCheck, CheckCircle, XCircle, ArrowUpCircle, Clock, AlertCircle } from "lucide-react";

const statusColors: Record<string, string> = {
  pending: "bg-yellow-100 text-yellow-800",
  approved: "bg-green-100 text-green-800",
  rejected: "bg-red-100 text-red-800",
  escalated: "bg-orange-100 text-orange-800",
  expired: "bg-gray-100 text-gray-500",
  cancelled: "bg-gray-100 text-gray-400",
};

export default function ApprovalsPage() {
  const [filter, setFilter] = useState("");
  const [approvalNotes, setApprovalNotes] = useState<Record<number, string>>({});
  const [rejectReason, setRejectReason] = useState<Record<number, string>>({});

  const utils = trpc.useUtils();
  const { data: requests } = trpc.approval.list.useQuery(
    { status: filter as any },
    { refetchInterval: 5000 }
  );
  const { data: stats } = trpc.approval.getStats.useQuery(undefined, { refetchInterval: 10000 });

  const approveMutation = trpc.approval.approve.useMutation({ onSuccess: () => { utils.approval.list.invalidate(); utils.approval.getStats.invalidate(); } });
  const rejectMutation = trpc.approval.reject.useMutation({ onSuccess: () => { utils.approval.list.invalidate(); utils.approval.getStats.invalidate(); } });
  const escalateMutation = trpc.approval.escalate.useMutation({ onSuccess: () => utils.approval.list.invalidate() });

  return (
    <div className="min-h-screen bg-gray-50" dir="rtl">
      <div className="bg-white border-b px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link to="/phase5"><Button variant="ghost" size="sm">Dashboard</Button></Link>
            <h1 className="text-xl font-bold">Approval Center</h1>
            {stats && stats.pending > 0 && <Badge variant="destructive" className="text-xs">{stats.pending} pending</Badge>}
          </div>
        </div>
      </div>

      <div className="p-6 max-w-5xl mx-auto">
        {/* Stats */}
        {stats && (
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-6">
            <Card><CardContent className="p-3 text-center"><p className="text-2xl font-bold">{stats.total}</p><p className="text-xs text-gray-500">Total</p></CardContent></Card>
            <Card><CardContent className="p-3 text-center"><p className="text-2xl font-bold text-yellow-600">{stats.pending}</p><p className="text-xs text-gray-500">Pending</p></CardContent></Card>
            <Card><CardContent className="p-3 text-center"><p className="text-2xl font-bold text-green-600">{stats.approved}</p><p className="text-xs text-gray-500">Approved</p></CardContent></Card>
            <Card><CardContent className="p-3 text-center"><p className="text-2xl font-bold text-red-600">{stats.rejected}</p><p className="text-xs text-gray-500">Rejected</p></CardContent></Card>
            <Card><CardContent className="p-3 text-center"><p className="text-2xl font-bold text-orange-600">{stats.overdue}</p><p className="text-xs text-gray-500">Overdue</p></CardContent></Card>
          </div>
        )}

        {/* Filters */}
        <div className="flex gap-2 mb-6">
          {["", "pending", "approved", "rejected", "escalated"].map((s) => (
            <Button key={s} size="sm" variant={filter === s ? "default" : "outline"} onClick={() => setFilter(s)}>
              {s || "All"}
            </Button>
          ))}
        </div>

        {/* Requests */}
        <div className="space-y-3">
          {requests?.map((req) => (
            <Card key={req.id}>
              <CardContent className="p-4">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <ClipboardCheck className="w-4 h-4 text-pink-500" />
                      <h3 className="font-semibold">{req.title}</h3>
                      <Badge className={`text-xs ${statusColors[req.status] || ""}`}>{req.status}</Badge>
                      <Badge variant="outline" className="text-xs">{req.requestType}</Badge>
                    </div>
                    {req.description && <p className="text-sm text-gray-500 mb-2">{req.description}</p>}
                    <div className="flex gap-3 text-xs text-gray-400">
                      <span>Step {req.currentStep}/{req.totalSteps}</span>
                      <span>Priority: {req.priority}</span>
                      {req.dueDate && (
                        <span className={new Date(req.dueDate) < new Date() ? "text-red-500" : ""}>
                          Due: {new Date(req.dueDate).toLocaleDateString("ar-SA")}
                        </span>
                      )}
                    </div>

                    {req.status === "pending" && (
                      <div className="mt-3 space-y-2">
                        <Textarea
                          placeholder="Approval notes (optional)"
                          className="text-sm"
                          value={approvalNotes[req.id] || ""}
                          onChange={(e) => setApprovalNotes({ ...approvalNotes, [req.id]: e.target.value })}
                        />
                        <div className="flex gap-2">
                          <Button size="sm" onClick={() => approveMutation.mutate({ id: req.id, approverId: 1, notes: approvalNotes[req.id] })}>
                            <CheckCircle className="w-4 h-4 ml-1" /> Approve
                          </Button>
                          <div className="flex gap-1 flex-1">
                            <Textarea
                              placeholder="Rejection reason"
                              className="text-sm h-9 min-h-0"
                              value={rejectReason[req.id] || ""}
                              onChange={(e) => setRejectReason({ ...rejectReason, [req.id]: e.target.value })}
                            />
                            <Button size="sm" variant="destructive" onClick={() => rejectMutation.mutate({ id: req.id, approverId: 1, reason: rejectReason[req.id] || "No reason" })}>
                              <XCircle className="w-4 h-4" />
                            </Button>
                          </div>
                          <Button size="sm" variant="outline" onClick={() => escalateMutation.mutate({ id: req.id })}>
                            <ArrowUpCircle className="w-4 h-4 ml-1" /> Escalate
                          </Button>
                        </div>
                      </div>
                    )}

                    {req.status === "approved" && (
                      <div className="mt-2 text-sm text-green-600">
                        Approved{req.decisionNotes ? `: ${req.decisionNotes}` : ""}
                      </div>
                    )}
                    {req.status === "rejected" && (
                      <div className="mt-2 text-sm text-red-600">
                        Rejected{req.rejectionReason ? `: ${req.rejectionReason}` : ""}
                      </div>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
          {(!requests || requests.length === 0) && (
            <div className="text-center py-12">
              <ClipboardCheck className="w-12 h-12 text-gray-300 mx-auto mb-3" />
              <p className="text-gray-400">No approval requests</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
