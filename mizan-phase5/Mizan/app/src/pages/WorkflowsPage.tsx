// ============================================================
// Phase 5: Workflows Page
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
import { Workflow, Play, Pause, Square, GitBranch, Plus, Search, ChevronRight } from "lucide-react";

const statusColors: Record<string, string> = {
  draft: "bg-gray-100 text-gray-800",
  active: "bg-green-100 text-green-800",
  paused: "bg-yellow-100 text-yellow-800",
  deprecated: "bg-red-100 text-red-800",
  archived: "bg-gray-100 text-gray-500",
};

const wfTemplates = [
  { name: "accounting_review", label: "Accounting Review" },
  { name: "daily_reconciliation", label: "Daily Reconciliation" },
  { name: "expense_processing", label: "Expense Processing" },
];

export default function WorkflowsPage() {
  const [statusFilter, setStatusFilter] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [showInstances, setShowInstances] = useState<number | null>(null);
  const [newWf, setNewWf] = useState({ name: "", description: "", template: "" });

  const utils = trpc.useUtils();
  const { data: workflows } = trpc.workflow.list.useQuery(
    { status: statusFilter as "draft" | "active" | "paused" | "deprecated" | "archived" | undefined },
    { refetchInterval: 10000 }
  );

  const createMutation = trpc.workflow.create.useMutation({ onSuccess: () => { utils.workflow.list.invalidate(); setShowCreate(false); } });
  const activateMutation = trpc.workflow.activate.useMutation({ onSuccess: () => utils.workflow.list.invalidate() });
  const deprecateMutation = trpc.workflow.deprecate.useMutation({ onSuccess: () => utils.workflow.list.invalidate() });
  const startMutation = trpc.workflow.start.useMutation();

  const { data: instances } = trpc.workflow.listInstances.useQuery(
    { workflowId: showInstances || undefined },
    { enabled: !!showInstances, refetchInterval: 5000 }
  );

  return (
    <div className="min-h-screen bg-gray-50" dir="rtl">
      <div className="bg-white border-b px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link to="/phase5"><Button variant="ghost" size="sm">Dashboard</Button></Link>
            <h1 className="text-xl font-bold">Workflows</h1>
          </div>
          <Button size="sm" onClick={() => setShowCreate(true)}><Plus className="w-4 h-4 ml-2" /> Create Workflow</Button>
        </div>
      </div>

      <div className="p-6 max-w-7xl mx-auto">
        <div className="flex gap-3 mb-6">
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-[150px]"><SelectValue placeholder="All Status" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="">All</SelectItem>
              <SelectItem value="draft">Draft</SelectItem>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="paused">Paused</SelectItem>
              <SelectItem value="deprecated">Deprecated</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="grid gap-4">
          {workflows?.map((wf) => (
            <Card key={wf.id}>
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className="bg-purple-100 p-3 rounded-lg"><Workflow className="w-5 h-5 text-purple-600" /></div>
                    <div>
                      <h3 className="font-semibold">{wf.name}</h3>
                      <p className="text-sm text-gray-500">{wf.description || "No description"}</p>
                      <div className="flex gap-2 mt-1">
                        <Badge className={`text-xs ${statusColors[wf.status] || ""}`}>{wf.status}</Badge>
                        <Badge variant="outline" className="text-xs">{wf.triggerType}</Badge>
                        <Badge variant="outline" className="text-xs">v{wf.version}</Badge>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {wf.status === "draft" && (
                      <Button size="sm" variant="outline" onClick={() => activateMutation.mutate({ id: wf.id })}><Play className="w-4 h-4" /></Button>
                    )}
                    {wf.status === "active" && (
                      <>
                        <Button size="sm" variant="outline" onClick={() => startMutation.mutate({ workflowId: wf.id })}><GitBranch className="w-4 h-4" /></Button>
                        <Button size="sm" variant="outline" onClick={() => deprecateMutation.mutate({ id: wf.id })}><Pause className="w-4 h-4" /></Button>
                      </>
                    )}
                    <Button size="sm" variant="ghost" onClick={() => setShowInstances(showInstances === wf.id ? null : wf.id)}>
                      <ChevronRight className={`w-4 h-4 transition-transform ${showInstances === wf.id ? "rotate-90" : ""}`} />
                    </Button>
                  </div>
                </div>
                {showInstances === wf.id && instances && (
                  <div className="mt-4 pl-12 border-r-2 border-gray-200 pr-4">
                    <h4 className="text-sm font-semibold mb-2">Instances</h4>
                    {instances.length === 0 ? <p className="text-sm text-gray-400">No instances</p> :
                      instances.map((inst) => (
                        <div key={inst.id} className="flex justify-between items-center py-2 border-b">
                          <div className="flex gap-2">
                            <Badge variant="outline" className="text-xs">{inst.status}</Badge>
                            <span className="text-sm text-gray-500">Step {inst.currentStepIndex}/{inst.totalSteps}</span>
                          </div>
                          <span className="text-xs text-gray-400">{new Date(inst.createdAt).toLocaleDateString("ar-SA")}</span>
                        </div>
                      ))}
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
          {(!workflows || workflows.length === 0) && <div className="text-center py-12 text-gray-400">No workflows found</div>}
        </div>
      </div>

      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent>
          <DialogHeader><DialogTitle>Create Workflow</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <Input placeholder="Workflow name" value={newWf.name} onChange={(e) => setNewWf({ ...newWf, name: e.target.value })} />
            <Input placeholder="Description" value={newWf.description} onChange={(e) => setNewWf({ ...newWf, description: e.target.value })} />
            <Select value={newWf.template} onValueChange={(v) => setNewWf({ ...newWf, template: v })}>
              <SelectTrigger><SelectValue placeholder="Select template (optional)" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="">Blank</SelectItem>
                {wfTemplates.map((t) => <SelectItem key={t.name} value={t.name}>{t.label}</SelectItem>)}
              </SelectContent>
            </Select>
            <Button className="w-full" onClick={() => {
              if (newWf.template) {
                trpc.workflow.createFromTemplate.useMutation().mutate({ templateName: newWf.template, overrides: { name: newWf.name } });
              } else {
                createMutation.mutate({
                  name: newWf.name, description: newWf.description,
                  definition: { steps: [{ id: "start", name: "Start", type: "task", config: {} }], startStepId: "start" },
                });
              }
            }}>Create</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
