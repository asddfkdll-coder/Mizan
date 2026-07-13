// ============================================================
// Phase 5: Rules Page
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
import { Gavel, Power, PowerOff, Copy, Plus, Shield } from "lucide-react";

const statusColors: Record<string, string> = {
  active: "bg-green-100 text-green-800",
  inactive: "bg-gray-100 text-gray-800",
  draft: "bg-blue-100 text-blue-800",
  deprecated: "bg-red-100 text-red-800",
};

export default function RulesPage() {
  const [typeFilter, setTypeFilter] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [newRule, setNewRule] = useState({ name: "", ruleType: "business" as string, conditionField: "", conditionValue: "" });

  const utils = trpc.useUtils();
  const { data: rulesList } = trpc.rules.list.useQuery(
    { type: typeFilter as any },
    { refetchInterval: 10000 }
  );
  const { data: stats } = trpc.rules.getStats.useQuery(undefined, { refetchInterval: 10000 });

  const activateMutation = trpc.rules.activate.useMutation({ onSuccess: () => utils.rules.list.invalidate() });
  const deactivateMutation = trpc.rules.deactivate.useMutation({ onSuccess: () => utils.rules.list.invalidate() });
  const deprecateMutation = trpc.rules.deprecate.useMutation({ onSuccess: () => utils.rules.list.invalidate() });
  const cloneMutation = trpc.rules.clone.useMutation({ onSuccess: () => utils.rules.list.invalidate() });
  const createMutation = trpc.rules.create.useMutation({ onSuccess: () => { utils.rules.list.invalidate(); setShowCreate(false); } });

  return (
    <div className="min-h-screen bg-gray-50" dir="rtl">
      <div className="bg-white border-b px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link to="/phase5"><Button variant="ghost" size="sm">Dashboard</Button></Link>
            <h1 className="text-xl font-bold">Rules Engine</h1>
          </div>
          <Button size="sm" onClick={() => setShowCreate(true)}><Plus className="w-4 h-4 ml-2" /> New Rule</Button>
        </div>
      </div>

      <div className="p-6 max-w-7xl mx-auto">
        {/* Stats */}
        {stats && (
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-6">
            <Card><CardContent className="p-3 text-center"><p className="text-2xl font-bold">{stats.total}</p><p className="text-xs text-gray-500">Total Rules</p></CardContent></Card>
            <Card><CardContent className="p-3 text-center"><p className="text-2xl font-bold text-green-600">{stats.active}</p><p className="text-xs text-gray-500">Active</p></CardContent></Card>
            <Card><CardContent className="p-3 text-center"><p className="text-2xl font-bold text-gray-600">{stats.inactive}</p><p className="text-xs text-gray-500">Inactive</p></CardContent></Card>
            <Card><CardContent className="p-3 text-center"><p className="text-2xl font-bold text-blue-600">{stats.totalExecutions?.toLocaleString()}</p><p className="text-xs text-gray-500">Executions</p></CardContent></Card>
            <Card><CardContent className="p-3 text-center"><p className="text-2xl font-bold text-red-600">{stats.totalViolations?.toLocaleString()}</p><p className="text-xs text-gray-500">Violations</p></CardContent></Card>
          </div>
        )}

        {/* Filters */}
        <div className="flex gap-3 mb-6">
          <Select value={typeFilter} onValueChange={setTypeFilter}>
            <SelectTrigger className="w-[180px]"><SelectValue placeholder="All Types" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="">All Types</SelectItem>
              <SelectItem value="business">Business</SelectItem>
              <SelectItem value="accounting">Accounting</SelectItem>
              <SelectItem value="validation">Validation</SelectItem>
              <SelectItem value="execution">Execution</SelectItem>
              <SelectItem value="scheduling">Scheduling</SelectItem>
              <SelectItem value="permission">Permission</SelectItem>
              <SelectItem value="custom">Custom</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Rules */}
        <div className="grid gap-3">
          {rulesList?.map((rule) => (
            <Card key={rule.id}>
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="bg-indigo-100 p-2 rounded-lg"><Gavel className="w-4 h-4 text-indigo-600" /></div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-semibold text-sm">{rule.name}</h3>
                        <Badge className={`text-xs ${statusColors[rule.status] || ""}`}>{rule.status}</Badge>
                        <Badge variant="outline" className="text-xs">{rule.ruleType}</Badge>
                        <span className="text-xs text-gray-400">Priority: {rule.priority}</span>
                      </div>
                      {rule.description && <p className="text-sm text-gray-500">{rule.description}</p>}
                      <div className="flex gap-3 mt-1 text-xs text-gray-400">
                        <span>Executions: {rule.executionCount}</span>
                        <span>Violations: {rule.violationCount}</span>
                        {rule.onViolation && <span>On Violation: {rule.onViolation}</span>}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    {rule.status === "inactive" && (
                      <Button size="sm" variant="outline" onClick={() => activateMutation.mutate({ id: rule.id })}><Power className="w-3 h-3" /></Button>
                    )}
                    {rule.status === "active" && (
                      <Button size="sm" variant="outline" onClick={() => deactivateMutation.mutate({ id: rule.id })}><PowerOff className="w-3 h-3" /></Button>
                    )}
                    {rule.status !== "deprecated" && (
                      <Button size="sm" variant="outline" onClick={() => deprecateMutation.mutate({ id: rule.id })}><Shield className="w-3 h-3" /></Button>
                    )}
                    <Button size="sm" variant="ghost" onClick={() => cloneMutation.mutate({ id: rule.id })}><Copy className="w-3 h-3" /></Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
          {(!rulesList || rulesList.length === 0) && <div className="text-center py-12 text-gray-400">No rules found</div>}
        </div>
      </div>

      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent>
          <DialogHeader><DialogTitle>Create Rule</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <Input placeholder="Rule name" value={newRule.name} onChange={(e) => setNewRule({ ...newRule, name: e.target.value })} />
            <Select value={newRule.ruleType} onValueChange={(v) => setNewRule({ ...newRule, ruleType: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="business">Business</SelectItem>
                <SelectItem value="accounting">Accounting</SelectItem>
                <SelectItem value="validation">Validation</SelectItem>
                <SelectItem value="execution">Execution</SelectItem>
                <SelectItem value="scheduling">Scheduling</SelectItem>
                <SelectItem value="permission">Permission</SelectItem>
                <SelectItem value="custom">Custom</SelectItem>
              </SelectContent>
            </Select>
            <Input placeholder="Condition field (e.g. amount)" value={newRule.conditionField} onChange={(e) => setNewRule({ ...newRule, conditionField: e.target.value })} />
            <Input placeholder="Condition value" value={newRule.conditionValue} onChange={(e) => setNewRule({ ...newRule, conditionValue: e.target.value })} />
            <Button className="w-full" onClick={() => createMutation.mutate({
              name: newRule.name,
              ruleType: newRule.ruleType as any,
              condition: [{ field: newRule.conditionField, operator: "eq", value: newRule.conditionValue }],
              action: [{ type: "log", params: {} }],
            })}>Create Rule</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
