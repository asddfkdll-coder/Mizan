import { Routes, Route } from "react-router";
import Login from "./pages/Login";
import NotFound from "./pages/NotFound";
import ChatPage from "./pages/ChatPage";
import AccountingEnginePage from "./pages/AccountingEnginePage";

// Phase 5: Autonomous AI Agent & Workflow Engine Pages
import Phase5Dashboard from "./pages/Phase5Dashboard";
import AgentsPage from "./pages/AgentsPage";
import WorkflowsPage from "./pages/WorkflowsPage";
import TasksPage from "./pages/TasksPage";
import SchedulerPage from "./pages/SchedulerPage";
import NotificationsPage from "./pages/NotificationsPage";
import ApprovalsPage from "./pages/ApprovalsPage";
import RulesPage from "./pages/RulesPage";
import MonitoringPage from "./pages/MonitoringPage";
import RecoveryPage from "./pages/RecoveryPage";

export default function App() {
  return (
    <Routes>
      {/* Phase 0-2 Routes */}
      <Route path="/" element={<ChatPage />} />
      <Route path="/accounting-engine" element={<AccountingEnginePage />} />

      {/* Phase 5: Autonomous AI Agent & Workflow Engine Routes */}
      <Route path="/phase5" element={<Phase5Dashboard />} />
      <Route path="/agents" element={<AgentsPage />} />
      <Route path="/workflows" element={<WorkflowsPage />} />
      <Route path="/tasks" element={<TasksPage />} />
      <Route path="/scheduler" element={<SchedulerPage />} />
      <Route path="/notifications" element={<NotificationsPage />} />
      <Route path="/approvals" element={<ApprovalsPage />} />
      <Route path="/rules" element={<RulesPage />} />
      <Route path="/monitoring" element={<MonitoringPage />} />
      <Route path="/recovery" element={<RecoveryPage />} />

      <Route path="/login" element={<Login />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
