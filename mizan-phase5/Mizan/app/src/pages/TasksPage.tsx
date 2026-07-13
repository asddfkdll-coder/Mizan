// ============================================================
// Phase 5: Tasks Page
// ============================================================

import { useState } from "react";
import { Link } from "react-router";
import { trpc } from "@/providers/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ListTodo, Play, CheckCircle, XCircle, RotateCcw, Clock, Plus, AlertTriangle } from "lucide-react";

const statusColors: Record<string, string> = {
  pending: "bg-gray-100 text-gray-800",
  queued: "bg-blue-100 text-blue-800",
  assigned: "bg-indigo-100 text-indigo-800",
  running: "bg-green-100 text-green-800",
  paused: "bg-yellow-100 text-yellow-800",
  completed: "bg-emerald-100 text-emerald-800",
  failed: "bg-red-100 text-red-800",
  cancelled: "bg-gray-100 text-gray-500",
  timed_out: "bg-orange-100 text-orange-800",
  retrying: "bg-blue-100 text-blue-600",
};

const priorityIcons: Record<string, string> = {
  critical: "🔴",
  high: "🟠",
  normal: "🟡",
  low: "🟢",
};

export default function TasksPage() {
  const [statusFilter, setStatusFilter] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [newTask, setNewTask] = useState({ title: "", description: "", taskType: "custom" as string, priority: "normal" as string });

  const utils = trpc.useUtils();
  const { data: taskList } = trpc.task.list.useQuery(
    { status: statusFilter as any, priority: priorityFilter as any },
    { refetchInterval: 5000 }
  );
  const { data: stats } = trpc.task.getStats.useQuery(undefined, { refetchInterval: 10000 });

  const createMutation = trpc.task.create.useMutation({ onSuccess: () => { utils.task.list.invalidate(); utils.task.getStats.invalidate(); setShowCreate(false); } });
  const startMutation = trpc.task.start.useMutation({ onSuccess: () => utils.task.list.invalidate() });
  const completeMutation = trpc.task.complete.useMutation({ onSuccess: () => utils.task.list.invalidate() });
  const cancelMutation = trpc.task.cancel.useMutation({ onSuccess: () => utils.task.list.invalidate() });
  const updateProgressMutation = trpc.task.updateProgress.useMutation();

  return (
    <div className="min-h-screen bg-gray-50" dir="rtl">
      <div className="bg-white border-b px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link to="/phase5"><Button variant="ghost" size="sm">Dashboard</Button></Link>
            <h1 className="text-xl font-bold">Task Manager</h1>
          </div>
          <Button size="sm" onClick={() => setShowCreate(true)}><Plus className="w-4 h-4 ml-2" /> Create Task</Button>
        </div>
      </div>

      <div className="p-6 max-w-7xl mx-auto">
        {/* Stats */}
        {stats && (
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-6">
            {Object.entries(stats.byStatus || {}).map(([status, count]) => (
              <Card key={status}>
                <CardContent className="p-3 text-center">
                  <p className="text-2xl font-bold">{count as number}</p>
                  <p className="text-xs text-gray-500 capitalize">{status}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {/* Filters */}
        <div className="flex gap-3 mb-6">
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-[150px]"><SelectValue placeholder="All Status" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="">All</SelectItem>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="queued">Queued</SelectItem>
              <SelectItem value="running">Running</SelectItem>
              <SelectItem value="completed">Completed</SelectItem>
              <SelectItem value="failed">Failed</SelectItem>
            </SelectContent>
          </Select>
          <Select value={priorityFilter} onValueChange={setPriorityFilter}>
            <SelectTrigger className="w-[150px]"><SelectValue placeholder="All Priorities" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="">All</SelectItem>
              <SelectItem value="critical">Critical</SelectItem>
              <SelectItem value="high">High</SelectItem>
              <SelectItem value="normal">Normal</SelectItem>
              <SelectItem value="low">Low</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Tasks List */}
        <div className="grid gap-3">
          {taskList?.map((task) => (
            <Card key={task.id}>
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="bg-green-100 p-2 rounded-lg"><ListTodo className="w-4 h-4 text-green-600" /></div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs">{priorityIcons[task.priority] || "⚪"}</span>
                        <h3 className="font-semibold text-sm">{task.title}</h3>
                      </div>
                      <div className="flex gap-2 mt-1">
                        <Badge className={`text-xs ${statusColors[task.status] || ""}`}>{task.status}</Badge>
                        <Badge variant="outline" className="text-xs">{task.taskType}</Badge>
                        {task.progress && Number(task.progress) > 0 && task.status === "running" && (
                          <div className="flex items-center gap-1">
                            <div className="w-16 h-2 bg-gray-200 rounded-full overflow-hidden">
                              <div className="h-full bg-green-500 transition-all" style={{ width: `${task.progress}%` }} />
                            </div>
                            <span className="text-xs text-gray-500">{task.progress}%</span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {task.status === "queued" && (
                      <Button size="sm" variant="outline" onClick={() => startMutation.mutate({ taskId: task.id })}><Play className="w-3 h-3" /></Button>
                    )}
                    {task.status === "running" && (
                      <Button size="sm" variant="outline" onClick={() => completeMutation.mutate({ taskId: task.id })}><CheckCircle className="w-3 h-3" /></Button>
                    )}
                    {!["completed", "cancelled", "failed"].includes(task.status) && (
                      <Button size="sm" variant="outline" onClick={() => cancelMutation.mutate({ taskId: task.id })}><XCircle className="w-3 h-3" /></Button>
                    )}
                    {task.dueDate && new Date(task.dueDate) < new Date() && !["completed", "cancelled"].includes(task.status) && (
                      <AlertTriangle className="w-4 h-4 text-orange-500" />
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
          {(!taskList || taskList.length === 0) && <div className="text-center py-12 text-gray-400">No tasks found</div>}
        </div>
      </div>

      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent>
          <DialogHeader><DialogTitle>Create Task</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <Input placeholder="Task title" value={newTask.title} onChange={(e) => setNewTask({ ...newTask, title: e.target.value })} />
            <Input placeholder="Description" value={newTask.description} onChange={(e) => setNewTask({ ...newTask, description: e.target.value })} />
            <Select value={newTask.taskType} onValueChange={(v) => setNewTask({ ...newTask, taskType: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="accounting_operation">Accounting Operation</SelectItem>
                <SelectItem value="workflow_step">Workflow Step</SelectItem>
                <SelectItem value="notification">Notification</SelectItem>
                <SelectItem value="approval">Approval</SelectItem>
                <SelectItem value="data_sync">Data Sync</SelectItem>
                <SelectItem value="report_generation">Report Generation</SelectItem>
                <SelectItem value="backup">Backup</SelectItem>
                <SelectItem value="cleanup">Cleanup</SelectItem>
                <SelectItem value="custom">Custom</SelectItem>
              </SelectContent>
            </Select>
            <Select value={newTask.priority} onValueChange={(v) => setNewTask({ ...newTask, priority: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="critical">Critical</SelectItem>
                <SelectItem value="high">High</SelectItem>
                <SelectItem value="normal">Normal</SelectItem>
                <SelectItem value="low">Low</SelectItem>
              </SelectContent>
            </Select>
            <Button className="w-full" onClick={() => createMutation.mutate({ title: newTask.title, description: newTask.description, taskType: newTask.taskType as any, priority: newTask.priority as any })}>Create Task</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
