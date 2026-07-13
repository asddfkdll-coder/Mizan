// ============================================================
// Phase 5: Monitoring & Health Dashboard Page
// ============================================================

import { useState } from "react";
import { Link } from "react-router";
import { trpc } from "@/providers/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Activity, Bot, ListTodo, Workflow, CheckCircle, XCircle, AlertTriangle, Radio, Clock, Server, Database, Layers } from "lucide-react";

export default function MonitoringPage() {
  const [activeTab, setActiveTab] = useState<"overview" | "agents" | "tasks" | "events">("overview");

  const { data: dashboard } = trpc.monitoring.getDashboard.useQuery(undefined, { refetchInterval: 5000 });
  const { data: health } = trpc.monitoring.getHealth.useQuery(undefined, { refetchInterval: 5000 });
  const { data: agentStats } = trpc.monitoring.getAgentStats.useQuery(undefined, { refetchInterval: 10000 });
  const { data: wfStats } = trpc.monitoring.getWorkflowStats.useQuery(undefined, { refetchInterval: 10000 });
  const { data: queueStatus } = trpc.monitoring.getQueueStatus.useQuery(undefined, { refetchInterval: 5000 });
  const { data: eventLog } = trpc.monitoring.getEventLog.useQuery({ limit: 20 }, { refetchInterval: 5000 });
  const { data: runningAgents } = trpc.monitoring.getRunningAgents.useQuery(undefined, { refetchInterval: 5000 });
  const { data: runningTasks } = trpc.monitoring.getRunningTasks.useQuery(undefined, { refetchInterval: 5000 });

  const summary = dashboard?.summary;
  const services = health?.services || [];

  return (
    <div className="min-h-screen bg-gray-50" dir="rtl">
      <div className="bg-white border-b px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link to="/phase5"><Button variant="ghost" size="sm">Dashboard</Button></Link>
            <h1 className="text-xl font-bold">System Monitor</h1>
            {health && (
              <Badge variant={health.healthy ? "default" : "destructive"} className="flex items-center gap-1">
                <Radio className="w-3 h-3" /> {health.healthy ? "Healthy" : "Issues"}
              </Badge>
            )}
          </div>
          <div className="flex gap-2">
            {(["overview", "agents", "tasks", "events"] as const).map((tab) => (
              <Button key={tab} size="sm" variant={activeTab === tab ? "default" : "outline"} onClick={() => setActiveTab(tab)}>
                {tab.charAt(0).toUpperCase() + tab.slice(1)}
              </Button>
            ))}
          </div>
        </div>
      </div>

      <div className="p-6 max-w-7xl mx-auto">
        {activeTab === "overview" && (
          <>
            {/* Services Health */}
            <Card className="mb-6">
              <CardHeader><CardTitle className="text-lg flex items-center gap-2"><Server className="w-5 h-5" /> Services Health</CardTitle></CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  {services.map((svc) => (
                    <div key={svc.name} className={`p-3 rounded-lg border ${svc.status === "healthy" ? "border-green-200 bg-green-50" : svc.status === "degraded" ? "border-yellow-200 bg-yellow-50" : "border-red-200 bg-red-50"}`}>
                      <div className="flex items-center gap-2">
                        {svc.status === "healthy" ? <CheckCircle className="w-4 h-4 text-green-600" /> : svc.status === "degraded" ? <AlertTriangle className="w-4 h-4 text-yellow-600" /> : <XCircle className="w-4 h-4 text-red-600" />}
                        <span className="font-medium text-sm capitalize">{svc.name}</span>
                      </div>
                      {svc.message && <p className="text-xs text-gray-500 mt-1">{svc.message}</p>}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Key Metrics */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
              <Card>
                <CardContent className="pt-6">
                  <div className="flex items-center justify-between">
                    <div><p className="text-sm text-gray-500">Running Agents</p><p className="text-2xl font-bold">{dashboard?.stats?.agents?.running || 0}</p></div>
                    <Bot className="w-8 h-8 text-blue-500" />
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="pt-6">
                  <div className="flex items-center justify-between">
                    <div><p className="text-sm text-gray-500">Running Tasks</p><p className="text-2xl font-bold">{dashboard?.stats?.tasks?.running || 0}</p></div>
                    <ListTodo className="w-8 h-8 text-green-500" />
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="pt-6">
                  <div className="flex items-center justify-between">
                    <div><p className="text-sm text-gray-500">Active Workflows</p><p className="text-2xl font-bold">{dashboard?.stats?.workflows?.running || 0}</p></div>
                    <Workflow className="w-8 h-8 text-purple-500" />
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="pt-6">
                  <div className="flex items-center justify-between">
                    <div><p className="text-sm text-gray-500">Queue Depth</p><p className="text-2xl font-bold">{queueStatus?.queued || 0}</p></div>
                    <Layers className="w-8 h-8 text-orange-500" />
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Queue Detail */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
              <Card>
                <CardHeader><CardTitle className="text-sm">Queue Status</CardTitle></CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    <div className="flex justify-between"><span className="text-sm text-gray-500">Queued</span><span className="font-semibold">{queueStatus?.queued || 0}</span></div>
                    <div className="flex justify-between"><span className="text-sm text-gray-500">Running</span><span className="font-semibold">{queueStatus?.running || 0}</span></div>
                    <div className="flex justify-between"><span className="text-sm text-gray-500">Failed</span><span className="font-semibold text-red-600">{queueStatus?.failed || 0}</span></div>
                    <div className="flex justify-between"><span className="text-sm text-gray-500">Completed</span><span className="font-semibold text-green-600">{queueStatus?.completed || 0}</span></div>
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardHeader><CardTitle className="text-sm">Workflow Statistics</CardTitle></CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    <div className="flex justify-between"><span className="text-sm text-gray-500">Total Instances</span><span className="font-semibold">{wfStats?.totalInstances || 0}</span></div>
                    <div className="flex justify-between"><span className="text-sm text-gray-500">Avg Duration</span><span className="font-semibold">{wfStats?.avgDuration || 0}ms</span></div>
                    <div className="flex justify-between"><span className="text-sm text-gray-500">Success Rate</span><span className="font-semibold text-green-600">{wfStats?.successRate || 0}%</span></div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </>
        )}

        {activeTab === "agents" && (
          <div className="space-y-3">
            {agentStats?.topAgents?.map((agent) => (
              <Card key={agent.name}>
                <CardContent className="p-4 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Bot className="w-5 h-5 text-blue-500" />
                    <div>
                      <h3 className="font-semibold text-sm">{agent.name}</h3>
                      <div className="flex gap-3 text-xs text-gray-400">
                        <span>Executed: {agent.tasksExecuted}</span>
                        <span className="text-red-500">Failed: {agent.tasksFailed}</span>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
            {runningAgents && runningAgents.length > 0 && (
              <Card>
                <CardHeader><CardTitle className="text-sm">Currently Running ({runningAgents.length})</CardTitle></CardHeader>
                <CardContent>
                  <div className="space-y-1">
                    {runningAgents.map((a) => (
                      <div key={a.id} className="flex justify-between text-sm">
                        <span>{a.name}</span>
                        <span className="text-gray-400">Tasks: {a.currentTaskCount}/{a.maxConcurrentTasks}</span>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        )}

        {activeTab === "tasks" && (
          <div className="space-y-3">
            {runningTasks && runningTasks.length > 0 ? (
              runningTasks.map((task) => (
                <Card key={task.id}>
                  <CardContent className="p-4 flex items-center justify-between">
                    <div>
                      <h3 className="font-semibold text-sm">{task.title}</h3>
                      <div className="flex gap-2 mt-1">
                        <Badge variant="outline" className="text-xs">{task.taskType}</Badge>
                        <Badge variant="outline" className="text-xs">{task.priority}</Badge>
                        {task.progress && <span className="text-xs text-gray-400">{task.progress}%</span>}
                      </div>
                    </div>
                    <ListTodo className="w-5 h-5 text-green-500" />
                  </CardContent>
                </Card>
              ))
            ) : <div className="text-center py-12 text-gray-400">No running tasks</div>}
          </div>
        )}

        {activeTab === "events" && (
          <div className="space-y-2">
            {eventLog?.map((event) => (
              <Card key={event.id} className={`border-r-4 ${event.severity === "error" ? "border-r-red-400" : event.severity === "warning" ? "border-r-yellow-400" : "border-r-gray-300"}`}>
                <CardContent className="p-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Activity className="w-4 h-4 text-gray-400" />
                      <span className="font-medium text-sm">{event.eventName}</span>
                      <Badge variant="outline" className="text-xs">{event.eventType}</Badge>
                      <Badge className="text-xs" variant={event.severity === "error" ? "destructive" : "secondary"}>{event.severity}</Badge>
                    </div>
                    <span className="text-xs text-gray-400">{new Date(event.createdAt).toLocaleString("ar-SA")}</span>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
