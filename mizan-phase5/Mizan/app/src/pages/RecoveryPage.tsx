// ============================================================
// Phase 5: Recovery Page
// ============================================================

import { useState } from "react";
import { Link } from "react-router";
import { trpc } from "@/providers/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ShieldCheck, RotateCcw, Play, Pause, Database, Activity, CheckCircle, XCircle, Clock } from "lucide-react";

const statusColors: Record<string, string> = {
  detected: "bg-yellow-100 text-yellow-800",
  in_progress: "bg-blue-100 text-blue-800",
  recovered: "bg-green-100 text-green-800",
  failed: "bg-red-100 text-red-800",
  rollback_initiated: "bg-orange-100 text-orange-800",
  rollback_complete: "bg-gray-100 text-gray-800",
};

export default function RecoveryPage() {
  const [autoRecovery, setAutoRecovery] = useState(false);

  const utils = trpc.useUtils();
  const { data: recoveryList } = trpc.recovery.listRecoveryLogs.useQuery({}, { refetchInterval: 10000 });
  const { data: stats } = trpc.recovery.getStats.useQuery(undefined, { refetchInterval: 10000 });

  const recoverMutation = trpc.recovery.recover.useMutation({ onSuccess: () => { utils.recovery.listRecoveryLogs.invalidate(); utils.recovery.getStats.invalidate(); } });
  const rollbackMutation = trpc.recovery.rollback.useMutation({ onSuccess: () => { utils.recovery.listRecoveryLogs.invalidate(); utils.recovery.getStats.invalidate(); } });
  const startAutoMutation = trpc.recovery.startAutoRecovery.useMutation({ onSuccess: () => setAutoRecovery(true) });
  const stopAutoMutation = trpc.recovery.stopAutoRecovery.useMutation({ onSuccess: () => setAutoRecovery(false) });

  return (
    <div className="min-h-screen bg-gray-50" dir="rtl">
      <div className="bg-white border-b px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link to="/phase5"><Button variant="ghost" size="sm">Dashboard</Button></Link>
            <h1 className="text-xl font-bold">Recovery Engine</h1>
          </div>
          <div className="flex gap-2">
            {autoRecovery ? (
              <Button size="sm" variant="destructive" onClick={() => stopAutoMutation.mutate({})}>
                <Pause className="w-4 h-4 ml-1" /> Stop Auto Recovery
              </Button>
            ) : (
              <Button size="sm" variant="outline" onClick={() => startAutoMutation.mutate({})}>
                <Play className="w-4 h-4 ml-1" /> Start Auto Recovery
              </Button>
            )}
          </div>
        </div>
      </div>

      <div className="p-6 max-w-7xl mx-auto">
        {/* Stats */}
        {stats && (
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-6">
            <Card><CardContent className="p-3 text-center"><p className="text-2xl font-bold">{stats.total}</p><p className="text-xs text-gray-500">Total</p></CardContent></Card>
            <Card><CardContent className="p-3 text-center"><p className="text-2xl font-bold text-green-600">{stats.recovered}</p><p className="text-xs text-gray-500">Recovered</p></CardContent></Card>
            <Card><CardContent className="p-3 text-center"><p className="text-2xl font-bold text-red-600">{stats.failed}</p><p className="text-xs text-gray-500">Failed</p></CardContent></Card>
            <Card><CardContent className="p-3 text-center"><p className="text-2xl font-bold text-blue-600">{stats.inProgress}</p><p className="text-xs text-gray-500">In Progress</p></CardContent></Card>
            <Card><CardContent className="p-3 text-center"><p className="text-2xl font-bold">{stats.successRate}%</p><p className="text-xs text-gray-500">Success Rate</p></CardContent></Card>
          </div>
        )}

        {/* Recovery Logs */}
        <Card>
          <CardHeader><CardTitle className="text-lg flex items-center gap-2"><ShieldCheck className="w-5 h-5" /> Recovery Logs</CardTitle></CardHeader>
          <CardContent>
            <div className="space-y-3">
              {recoveryList?.map((log) => (
                <div key={log.id} className="flex items-center justify-between p-3 border rounded-lg hover:bg-gray-50">
                  <div className="flex items-center gap-3">
                    {log.status === "recovered" ? <CheckCircle className="w-5 h-5 text-green-500" /> :
                     log.status === "failed" ? <XCircle className="w-5 h-5 text-red-500" /> :
                     log.status === "in_progress" ? <RotateCcw className="w-5 h-5 text-blue-500 animate-spin" /> :
                     <Clock className="w-5 h-5 text-yellow-500" />}
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-sm capitalize">{log.recoveryType}</span>
                        <Badge className={`text-xs ${statusColors[log.status] || ""}`}>{log.status}</Badge>
                        <Badge variant="outline" className="text-xs">{log.entityType}</Badge>
                      </div>
                      <p className="text-xs text-gray-500 mt-0.5">{log.failureReason}</p>
                      <div className="flex gap-2 text-xs text-gray-400 mt-1">
                        <span>Entity: #{log.entityId}</span>
                        {log.durationMs && <span>Duration: {log.durationMs}ms</span>}
                        {log.autoRetryCount ? <span>Retries: {log.autoRetryCount}</span> : null}
                      </div>
                    </div>
                  </div>
                  <div className="flex gap-1">
                    {log.status === "detected" && (
                      <Button size="sm" variant="outline" onClick={() => recoverMutation.mutate({ recoveryLogId: log.id })}><RotateCcw className="w-3 h-3" /></Button>
                    )}
                    {(log.status === "failed" || log.status === "in_progress") && (
                      <Button size="sm" variant="outline" onClick={() => rollbackMutation.mutate({ recoveryLogId: log.id })}><Database className="w-3 h-3" /></Button>
                    )}
                  </div>
                </div>
              ))}
              {(!recoveryList || recoveryList.length === 0) && (
                <div className="text-center py-12">
                  <ShieldCheck className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                  <p className="text-gray-400">No recovery logs</p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Quick Actions */}
        <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card>
            <CardHeader><CardTitle className="text-sm">Recover Failed Workflows</CardTitle></CardHeader>
            <CardContent>
              <Button size="sm" variant="outline" className="w-full" onClick={() => {}}>
                <Activity className="w-4 h-4 ml-1" /> Scan & Recover
              </Button>
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle className="text-sm">Recover Errored Agents</CardTitle></CardHeader>
            <CardContent>
              <Button size="sm" variant="outline" className="w-full" onClick={() => {}}>
                <RotateCcw className="w-4 h-4 ml-1" /> Recover All
              </Button>
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle className="text-sm">Safe Resume All</CardTitle></CardHeader>
            <CardContent>
              <Button size="sm" variant="outline" className="w-full" onClick={() => {}}>
                <Play className="w-4 h-4 ml-1" /> Resume All
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
