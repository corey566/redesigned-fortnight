import { LoaderCircle } from 'lucide-react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from '@/lib/auth';
import { AppShell } from './shell';
import { AuthPage } from '@/pages/auth-page';
import { OnboardingPage } from '@/pages/onboarding-page';
import { DashboardPage } from '@/pages/dashboard-page';
import { MainSitePage } from '@/pages/main-site-page';
import { CompetitorsPage } from '@/pages/competitors-page';
import { OpportunitiesPage } from '@/pages/opportunities-page';
import { ContentPage } from '@/pages/content-page';
import { NicheSitesPage } from '@/pages/niche-sites-page';
import { ResearchPage } from '@/pages/research-page';
import { AutomationsPage } from '@/pages/automations-page';
import { InfrastructurePage } from '@/pages/infrastructure-page';
import { AnalyticsPage } from '@/pages/analytics-page';
import { IntegrationsPage } from '@/pages/integrations-page';
import { SettingsPage } from '@/pages/settings-page';
import { HelpPage } from '@/pages/help-page';
import { SystemHealthPage } from '@/pages/system-health-page';
import { AgentPage } from '@/pages/agent-page';

function Protected({ children }: { children: React.ReactNode }) {
  const { ready, authenticated } = useAuth();
  if (!ready) return <div className="app-loading"><LoaderCircle className="spin" size={26} /><span>Starting SearchWeave OS…</span></div>;
  if (!authenticated) return <Navigate to="/login" replace />;
  return children;
}

function LoginRoute() {
  const { ready } = useAuth();
  if (!ready) return <div className="app-loading"><LoaderCircle className="spin" size={26} /><span>Checking installation…</span></div>;
  return <AuthPage />;
}

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginRoute />} />
        <Route path="/onboarding" element={<Protected><OnboardingPage /></Protected>} />
        <Route element={<Protected><AppShell /></Protected>}>
          <Route index element={<DashboardPage />} />
          <Route path="main-site" element={<MainSitePage />} />
          <Route path="competitors" element={<CompetitorsPage />} />
          <Route path="opportunities" element={<OpportunitiesPage />} />
          <Route path="content" element={<ContentPage />} />
          <Route path="niche-sites" element={<NicheSitesPage />} />
          <Route path="research" element={<ResearchPage />} />
          <Route path="automations" element={<AutomationsPage />} />
          <Route path="infrastructure" element={<InfrastructurePage />} />
          <Route path="analytics" element={<AnalyticsPage />} />
          <Route path="integrations" element={<IntegrationsPage />} />
          <Route path="agent" element={<AgentPage />} />
          <Route path="system-health" element={<SystemHealthPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="help" element={<HelpPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
