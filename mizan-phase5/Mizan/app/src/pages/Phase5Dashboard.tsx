// ============================================================
// Phase 5: Main Dashboard
// ============================================================

import { Link } from "react-router";
import { trpc } from "@/providers/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Bot, Workflow, ListTodo, CalendarDays, Bell, ClipboardCheck,
  Gavel, Activity, ShieldCheck, RefreshCw, Radio, Settings
} from "lucide-react";

const modules = [
  { name: "AI Agents", icon: Bot, path: "/agents", color: "bg-blue-500", desc: "Manage autonomous agents", count: 0 },
  { name: "Workflows", icon: Workflow, path: "/workflows", color: "bg-purple-500", desc: "Design & execute workflows", count: 0 },
  { name: "Tasks", icon: ListTodo, path: "/tasks", color: "bg-green-500", desc: "Monitor task queue", count: 0 },
  { name: "Scheduler", icon: CalendarDays, path: "/scheduler", color: "bg-orange-500", desc: "Manage schedules", count: 0 },
  { name: "Notifications", icon: Bell, path: "/notifications", color: "bg-yellow-500", desc: "Notification center", count: 0 },
  { name: "Approvals", icon: ClipboardCheck, path: "/approvals", color: "bg-pink-500", desc: "Approval requests", count: 0 },
  { name: "Rules", icon: Gavel, path: "/rules", color: "bg-indigo-500", desc: "Business rules engine", count: 0 },
  { name: "Monitoring", icon: Activity, path: "/monitoring", color: "bg-red-500", desc: "System health & metrics", count: 0 },
  { name: "Recovery", icon: ShieldCheck, path: "/recovery", color: "bg-teal-500", desc: "Recovery & snapshots", count: 0 },
];

export default function Phase5Dashboard() {
  const { data: agentStats } = trpc.agent.getStats.useQuery();
  const { data: taskStats } = trpc.task.getStats.useQuery();
  const { data: wfStats } = trpc.workflow.getStats.useQuery();
  const { data: approvalStats } = trpc.approval.getStats.useQuery();
  const { data: health } = trpc.monitoring.getHealth.useQuery();
  const { data: unreadCount } = trpc.notification.unreadCount.useQuery();

  // Update counts
  const modulesWithCounts = modules.map((m) => {
    let count = 0;
    if (m.name === "AI Agents" && agentStats) count = agentStats.running || 0;
    if (m.name === "Workflows" && wfStats) count = wfStats.runningInstances || 0;
    if (m.name === "Tasks" && taskStats) count = taskStats.byStatus?.running || 0;
    if (m.name === "Approvals" && approvalStats) count = approvalStats.pending || 0;
    if (m.name === "Notifications" && unreadCount) count = unreadCount.count || 0;
    return { ...m, count };
  });

  return (
    <div className="min-h-screen bg-gray-50" dir="rtl">
      {/* Header */}
      <div className="bg-white border-b px-6 py-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">محرك الوكلاء وسير العمل</h1>
            <p className="text-sm text-gray-500 mt-1">Phase 5: Autonomous AI Agent & Workflow Engine</p>
          </div>
          <div className="flex items-center gap-3">
            <Badge variant={health?.healthy ? "default" : "destructive"} className="flex items-center gap-1">
              <Radio className="w-3 h-3" />
              {health?.healthy ? "System Healthy" : "Issues Detected"}
            </Badge>
            <Link to="/">
              <Button variant="outline" size="sm">Chat</Button>
            </Link>
          </div>
        </div>
      </div>

      <div className="p-6 max-w-7xl mx-auto">
        {/* Status Overview */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-500">Agents Running</p>
                  <p className="text-3xl font-bold text-blue-600">{agentStats?.running || 0}</p>
                </div>
                <Bot className="w-8 h-8 text-blue-500" />
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-500">Active Workflows</p>
                  <p className="text-3xl font-bold text-purple-600">{wfStats?.runningInstances || 0}</p>
                </div>
                <Workflow className="w-8 h-8 text-purple-500" />
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-500">Running Tasks</p>
                  <p className="text-3xl font-bold text-green-600">{taskStats?.byStatus?.running || 0}</p>
                </div>
                <ListTodo className="w-8 h-8 text-green-500" />
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-500">Pending Approvals</p>
                  <p className="text-3xl font-bold text-pink-600">{approvalStats?.pending || 0}</p>
                </div>
                <ClipboardCheck className="w-8 h-8 text-pink-500" />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Module Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {modulesWithCounts.map((module) => {
            const Icon = module.icon;
            return (
              <Link key={module.path} to={module.path}>
                <Card className="hover:shadow-lg transition-shadow cursor-pointer group">
                  <CardContent className="p-5">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-3">
                        <div className={`${module.color} p-3 rounded-lg`}>
                          <Icon className="w-5 h-5 text-white" />
                        </div>
                        <div>
                          <h3 className="font-semibold text-gray-900 group-hover:text-blue-600 transition-colors">
                            {module.name}
                          </h3>
                          <p className="text-sm text-gray-500">{module.desc}</p>
                        </div>
                      </div>
                      {module.count > 0 && (
                        <Badge variant="secondary" className="text-xs">
                          {module.count}
                        </Badge>
                      )}
                    </div>
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>

        {/* Quick Actions */}
        <div className="mt-8">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Quick Actions</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-3">
              <Link to="/agents">
                <Button variant="outline" size="sm" className="flex items-center gap-2">
                  <Bot className="w-4 h-4" /> Create Agent
                </Button>
              </Link>
              <Link to="/workflows">
                <Button variant="outline" size="sm" className="flex items-center gap-2">
                  <Workflow className="w-4 h-4" /> New Workflow
                </Button>
              </Link>
              <Link to="/tasks">
                <Button variant="outline" size="sm" className="flex items-center gap-2">
                  <ListTodo className="w-4 h-4" /> Create Task
                </Button>
              </Link>
              <Link to="/scheduler">
                <Button variant="outline" size="sm" className="flex items-center gap-2">
                  <CalendarDays className="w-4 h-4" /> Schedule Job
                </Button>
              </Link>
              <Link to="/monitoring">
                <Button variant="outline" size="sm" className="flex items-center gap-2">
                  <Activity className="w-4 h-4" /> View Health
                </Button>
              </Link>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
