import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import AppLayout from "./components/AppLayout.js";
import AuthPage from "./pages/AuthPage.js";
import FoyerCreate from "./pages/FoyerCreate.js";
import FoyerSwitcher from "./pages/FoyerSwitcher.js";
import MembersList from "./pages/MembersList.js";
import TransactionsList from "./pages/TransactionsList.js";
import RecurringRulesList from "./pages/RecurringRulesList.js";
import SavingsGoalsList from "./pages/SavingsGoalsList.js";
import Dashboard from "./pages/Dashboard.js";
import ActivityPage from "./pages/ActivityPage.js";
import BudgetsPage from "./pages/BudgetsPage.js";
import ProjectionsPage from "./pages/ProjectionsPage.js";
import AnalysesPage from "./pages/AnalysesPage.js";
import SettingsPage from "./pages/SettingsPage.js";
import ImportData from "./pages/ImportData.js";
import AcceptInvitation from "./pages/AcceptInvitation.js";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/auth" element={<AuthPage />} />
        <Route path="/invitations/:token" element={<AcceptInvitation />} />
        <Route element={<AppLayout />}>
          <Route path="/" element={<FoyerSwitcher key="home" openSingle />} />
          <Route path="/foyers" element={<FoyerSwitcher key="list" />} />
          <Route path="/foyers/new" element={<FoyerCreate />} />
        </Route>
        <Route path="/foyers/:foyerId" element={<AppLayout />}>
          <Route index element={<Navigate to="dashboard" replace />} />
          <Route path="dashboard" element={<Dashboard />} />
          <Route path="transactions" element={<TransactionsList key="all" />} />
          <Route path="incomes" element={<TransactionsList key="income" only="income" />} />
          <Route path="expenses" element={<TransactionsList key="expense" only="expense" />} />
          <Route path="recurring-rules" element={<RecurringRulesList />} />
          <Route path="budgets" element={<BudgetsPage />} />
          <Route path="projections" element={<ProjectionsPage />} />
          <Route path="analyses" element={<AnalysesPage />} />
          <Route path="savings-goals" element={<SavingsGoalsList />} />
          <Route path="import" element={<ImportData />} />
          <Route path="members" element={<MembersList />} />
          <Route path="activity" element={<ActivityPage />} />
          <Route path="settings" element={<SettingsPage />} />
        </Route>
        {/* Removed routes (old /signup, /forgot-password, /reset-password links) land here: the
            home page asks to sign in when needed. */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
