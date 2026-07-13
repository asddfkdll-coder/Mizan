// ============================================================
// Phase 5: Agents Management Page
// ============================================================

import { useState } from "react";
import { Link } from "react-router";
import { trpc } from "@/providers/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Bot, Play, Pause, RotateCcw, Power, Search, Plus, HeartPulse } from "lucide-react";

const statusColors: Record<string, string> = {
  idle: "bg-gray-100 text-gray-800",
  running: "bg-green-100 text-green-800",
  paused: "bg-yellow-100 text-yellow-800",
  error: "bg-red-100 text-red-800",
  terminated: "bg-gray-100 text-gray-500",
  recovering: "bg-blue-100 text-blue-800",
};

const agentTypes = [
  { value: "accounting", label: "Accounting" },
  { value: "workflow", label: "Workflow" },
  { value: "notification", label: "Notification" },
  { value: "approval", label: "Approval" },
  { value: "scheduler", label: "Scheduler" },
  { value: "monitor", label: "Monitor" },
  { value: "recovery", label: "Recovery" },
  { value: "custom", label: "Custom" },
];

export default function AgentsPage() {
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [typeFilter, setTypeFilter] = useState<string>("");
  const [search, setSearch] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [newAgent, setNewAgent] = useState({ name: "", description: "", agentType: "custom" as string });

  const utils = trpc.useUtils();
  const { data: agents, isLoading } = trpc.agent.list.useQuery(
    { status: statusFilter as "idle" | "running" | "paused" | "error" | "terminated" | "recovering" | undefined, agentType: typeFilter as "accounting" | "workflow" | "notification" | "approval" | "scheduler" | "monitor" | "recovery" | "custom" | undefined, search: search || undefined },
    { refetchInterval: 5000 }
  );

  const startMutation = trpc.agent.start.useMutation({ onSuccess: () => utils.agent.list.invalidate() });
  const pauseMutation = trpc.agent.pause.useMutation({ onSuccess: () => utils.agent.list.invalidate() });
  const resumeMutation = trpc.agent.resume.useMutation({ onSuccess: () => utils.agent.list.invalidate() });
  const terminateMutation = trpc.agent.terminate.useMutation({ onSuccess: () => utils.agent.list.invalidate() });
  const recoverMutation = trpc.agent.recover.useMutation({ onSuccess: () => utils.agent.list.invalidate() });
  const heartbeatMutation = trpc.agent.heartbeat.useMutation();
  const createMutation = trpc.agent.create.useMutation({ onSuccess: () => { utils.agent.list.invalidate(); setShowCreate(false); } });

  const handleHeartbeat = (id: number) => heartbeatMutation.mutate({ id });

  return (
    <div className="min-h-screen bg-gray-50" dir="rtl">
      <div className="bg-white border-b px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link to="/phase5">
              <Button variant="ghost" size="sm">Dashboard</Button>
            </Link>
            <h1 className="text-xl font-bold">AI Agents</h1>
          </div>
          <Button size="sm" onClick={() => setShowCreate(true)}>
            <Plus className="w-4 h-4 ml-2" /> Create Agent
          </Button>
        </div>
      </div>

      <div className="p-6 max-w-7xl mx-auto">
        {/* Filters */}
        <div className="flex flex-wrap gap-3 mb-6">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute right-3 top-2.5 w-4 h-4 text-gray-400" />
            <Input placeholder="Search agents..." value={search} onChange={(e) => setSearch(e.target.value)} className="pr-10" />
          </div>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-[150px]"><SelectValue placeholder="All Status" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="">All Status</SelectItem>
              <SelectItem value="idle">Idle</SelectItem>
              <SelectItem value="running">Running</SelectItem>
              <SelectItem value="paused">Paused</SelectItem>
              <SelectItem value="error">Error</SelectItem>
            </SelectContent>
          </Select>
          <Select value={typeFilter} onValueChange={setTypeFilter}>
            <SelectTrigger className="w-[150px]"><SelectValue placeholder="All Types" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="">All Types</SelectItem>
              {agentTypes.map((t) => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>

        {/* Agents List */}
        {isLoading ? (
          <div className="text-center py-12 text-gray-400">Loading agents...</div>
        ) : (
          <div className="grid gap-4">
            {agents?.map((agent) => (
              <Card key={agent.id}>
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <div className="bg-blue-100 p-3 rounded-lg">
                        <Bot className="w-5 h-5 text-blue-600" />
                      </div>
                      <div>
                        <h3 className="font-semibold">{agent.name}</h3>
                        <p className="text-sm text-gray-500">{agent.description || "No description"}</p>
                        <div className="flex gap-2 mt-1">
                          <Badge variant="outline" className="text-xs">{agent.agentType}</Badge>
                          <Badge className={`text-xs ${statusColors[agent.status] || ""}`}>{agent.status}</Badge>
                          <span className="text-xs text-gray-400">v{agent.version}</span>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="text-sm text-gray-500 mr-4 text-left">
                        <div>Tasks: {agent.currentTaskCount}/{agent.maxConcurrentTasks}</div>
                        <div>Executed: {agent.totalTasksExecuted}</div>
                      </div>
                      {agent.status === "idle" && (
                        <Button size="sm" variant="outline" onClick={() => startMutation.mutate({ id: agent.id })}><Play className="w-4 h-4" /></Button>
                      )}
                      {agent.status === "running" && (
                        <>
                          <Button size="sm" variant="outline" onClick={() => handleHeartbeat(agent.id)}><HeartPulse className="w-4 h-4" /></Button>
                          <Button size="sm" variant="outline" onClick={() => pauseMutation.mutate({ id: agent.id })}><Pause className="w-4 h-4" /></Button>
                        </>
                      )}
                      {agent.status === "paused" && (
                        <Button size="sm" variant="outline" onClick={() => resumeMutation.mutate({ id: agent.id })}><Play className="w-4 h-4" /></Button>
                      )}
                      {agent.status === "error" && (
                        <Button size="sm" variant="outline" onClick={() => recoverMutation.mutate({ id: agent.id })}><RotateCcw className="w-4 h-4" /></Button>
                      )}
                      {(agent.status === "idle" || agent.status === "error" || agent.status === "paused") && (
                        <Button size="sm" variant="outline" onClick={() => terminateMutation.mutate({ id: agent.id })}><Power className="w-4 h-4" /></Button>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
            {(!agents || agents.length === 0) && (
              <div className="text-center py-12 text-gray-400">No agents found</div>
            )}
          </div>
        )}
      </div>

      {/* Create Dialog */}
      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent>
          <DialogHeader><DialogTitle>Create New Agent</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <Input placeholder="Agent name" value={newAgent.name} onChange={(e) => setNewAgent({ ...newAgent, name: e.target.value })} />
            <Input placeholder="Description" value={newAgent.description} onChange={(e) => setNewAgent({ ...newAgent, description: e.target.value })} />
            <Select value={newAgent.agentType} onValueChange={(v) => setNewAgent({ ...newAgent, agentType: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {agentTypes.map((t) => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
              </SelectContent>
            </Select>
            <Button className="w-full" onClick={() => createMutation.mutate({
              name: newAgent.name, description: newAgent.description, agentType: newAgent.agentType as "accounting" | "workflow" | "notification" | "approval" | "scheduler" | "monitor" | "recovery" | "custom",
            })}>Create Agent</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
