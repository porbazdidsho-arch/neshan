import React from 'react';
import { AppShell } from './components/AppShell';
import { NeshanProvider, useNeshan } from './context/NeshanContext';
import { DashboardPage } from './pages/DashboardPage';
import { DomainsPage } from './pages/DomainsPage';
import { EducationPage } from './pages/EducationPage';
import { EvaluationPage } from './pages/EvaluationPage';
import { IdentityVaultPage } from './pages/IdentityVaultPage';
import { ProgramsPage } from './pages/ProgramsPage';
import { ReferrersPage } from './pages/ReferrersPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';
import { TalentsPage } from './pages/TalentsPage';
import { UsersAccessPage } from './pages/UsersAccessPage';

const WorkspaceRouter: React.FC = () => {
  const { activeMenu } = useNeshan();

  switch (activeMenu) {
    case 'dashboard':
      return <DashboardPage />;
    case 'referrers':
      return <ReferrersPage />;
    case 'talents':
      return <TalentsPage />;
    case 'evaluation':
      return <EvaluationPage />;
    case 'programs':
      return <ProgramsPage />;
    case 'education':
      return <EducationPage />;
    case 'domains':
      return <DomainsPage />;
    case 'reports':
      return <ReportsPage />;
    case 'identity':
      return <IdentityVaultPage />;
    case 'users':
      return <UsersAccessPage />;
    case 'settings':
      return <SettingsPage />;
    default:
      return <DashboardPage />;
  }
};

export default function App() {
  return (
    <NeshanProvider>
      <AppShell>
        <WorkspaceRouter />
      </AppShell>
    </NeshanProvider>
  );
}
