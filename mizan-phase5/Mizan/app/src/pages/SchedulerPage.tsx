// ============================================================
// Phase 5: Scheduler Page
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
import { CalendarDays, Play, Pause, Clock, Zap, Plus, Sun, Moon } from "lucide-react";

const statusColors: Record<string, string> = {
  active: "bg-green-100 text-green-800",
  paused: "bg-yellow-100 text-yellow-800",
  expired: "bg-gray-100 text-gray-500",
  error: "bg-red-100 text-red-800",
};

const scheduleTypeIcons: Record<string, typeof Sun> = {
  daily: Sun,
  weekly: CalendarDays,
  monthly: CalendarDays,
  cron: Clock,
  interval: Zap,
  one_time: Clock,
};

export default function SchedulerPage() {
  const [showCreate, setShowCreate] = useState(false);
  const [newSchedule, setNewSchedule] = useState({ name: "", scheduleType: "daily" as string, cronExpression: "" });

  const utils = trpc.useUtils();
  const { data: scheduleList } = trpc.schedule.list.useQuery({}, { refetchInterval: 10000 });
  const { data: upcoming } = trpc.schedule.upcoming.useQuery({ limit: 5 });

  const pauseMutation = trpc.schedule.pause.useMutation({ onSuccess: () => utils.schedule.list.invalidate() });
  const resumeMutation = trpc.schedule.resume.useMutation({ onSuccess: () => utils.schedule.list.invalidate() });
  const executeMutation = trpc.schedule.executeNow.useMutation({ onSuccess: () => utils.schedule.list.invalidate() });
  const createMutation = trpc.schedule.create.useMutation({ onSuccess: () => { utils.schedule.list.invalidate(); setShowCreate(false); } });

  return (
    <div className="min-h-screen bg-gray-50" dir="rtl">
      <div className="bg-white border-b px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link to="/phase5"><Button variant="ghost" size="sm">Dashboard</Button></Link>
            <h1 className="text-xl font-bold">Scheduler</h1>
          </div>
          <Button size="sm" onClick={() => setShowCreate(true)}><Plus className="w-4 h-4 ml-2" /> New Schedule</Button>
        </div>
      </div>

      <div className="p-6 max-w-7xl mx-auto">
        {/* Upcoming */}
        <Card className="mb-6">
          <CardHeader><CardTitle className="text-lg flex items-center gap-2"><Clock className="w-5 h-5" /> Upcoming Executions</CardTitle></CardHeader>
          <CardContent>
            {upcoming && upcoming.length > 0 ? (
              <div className="space-y-2">
                {upcoming.map((s) => (
                  <div key={s.id} className="flex items-center justify-between py-2 border-b last:border-0">
                    <div className="flex items-center gap-3">
                      <CalendarDays className="w-4 h-4 text-orange-500" />
                      <span className="font-medium text-sm">{s.name}</span>
                      <Badge variant="outline" className="text-xs">{s.scheduleType}</Badge>
                    </div>
                    <span className="text-sm text-gray-500">
                      {s.nextExecutionAt ? new Date(s.nextExecutionAt).toLocaleString("ar-SA") : "N/A"}
                    </span>
                  </div>
                ))}
              </div>
            ) : <p className="text-gray-400 text-sm">No upcoming executions</p>}
          </CardContent>
        </Card>

        {/* Schedules */}
        <div className="grid gap-3">
          {scheduleList?.map((s) => {
            const Icon = scheduleTypeIcons[s.scheduleType] || CalendarDays;
            return (
              <Card key={s.id}>
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="bg-orange-100 p-2 rounded-lg"><Icon className="w-4 h-4 text-orange-600" /></div>
                      <div>
                        <h3 className="font-semibold text-sm">{s.name}</h3>
                        <div className="flex gap-2 mt-1">
                          <Badge className={`text-xs ${statusColors[s.status] || ""}`}>{s.status}</Badge>
                          <Badge variant="outline" className="text-xs">{s.scheduleType}</Badge>
                          {s.cronExpression && <Badge variant="outline" className="text-xs font-mono">{s.cronExpression}</Badge>}
                          {s.businessHoursOnly && <Badge variant="outline" className="text-xs">Business Hours</Badge>}
                          {s.skipHolidays && <Badge variant="outline" className="text-xs">Skip Holidays</Badge>}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {s.status === "active" && (
                        <>
                          <Button size="sm" variant="outline" onClick={() => executeMutation.mutate({ id: s.id })}><Zap className="w-3 h-3" /></Button>
                          <Button size="sm" variant="outline" onClick={() => pauseMutation.mutate({ id: s.id })}><Pause className="w-3 h-3" /></Button>
                        </>
                      )}
                      {s.status === "paused" && (
                        <Button size="sm" variant="outline" onClick={() => resumeMutation.mutate({ id: s.id })}><Play className="w-3 h-3" /></Button>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
          {(!scheduleList || scheduleList.length === 0) && <div className="text-center py-12 text-gray-400">No schedules found</div>}
        </div>
      </div>

      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent>
          <DialogHeader><DialogTitle>New Schedule</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <Input placeholder="Schedule name" value={newSchedule.name} onChange={(e) => setNewSchedule({ ...newSchedule, name: e.target.value })} />
            <Select value={newSchedule.scheduleType} onValueChange={(v) => setNewSchedule({ ...newSchedule, scheduleType: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="daily">Daily</SelectItem>
                <SelectItem value="weekly">Weekly</SelectItem>
                <SelectItem value="monthly">Monthly</SelectItem>
                <SelectItem value="cron">Cron Expression</SelectItem>
                <SelectItem value="interval">Interval</SelectItem>
                <SelectItem value="one_time">One Time</SelectItem>
              </SelectContent>
            </Select>
            {newSchedule.scheduleType === "cron" && (
              <Input placeholder="Cron expression (e.g. 0 9 * * 1)" value={newSchedule.cronExpression} onChange={(e) => setNewSchedule({ ...newSchedule, cronExpression: e.target.value })} />
            )}
            <Button className="w-full" onClick={() => createMutation.mutate({
              name: newSchedule.name, scheduleType: newSchedule.scheduleType as any,
              cronExpression: newSchedule.cronExpression || undefined,
            })}>Create Schedule</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
