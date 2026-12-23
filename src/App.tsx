import React from 'react';
import { GenealogyProvider, useGenealogy } from './store/GenealogyContext';
import { AppShell } from './components/layout/AppShell';
import { LoginPage } from './pages/LoginPage';
import { DashboardTreePage } from './pages/DashboardTreePage';
import { AdmitMemberPage } from './pages/AdmitMemberPage';
import { AchievementPage } from './pages/AchievementPage';
import { MemberSearchPage } from './pages/MemberSearchPage';
import { RecordDeathPage } from './pages/RecordDeathPage';
import { AnnualReportPage } from './pages/AnnualReportPage';
import { RulesSettingsPage } from './pages/RulesSettingsPage';
import { EventsAnniversaryPage } from './pages/EventsAnniversaryPage';
import { ClanFundPage } from './pages/ClanFundPage';
import { KinshipLookupPage } from './pages/KinshipLookupPage';
import { MultiTreePage } from './pages/MultiTreePage';
import { AccountsRbacPage } from './pages/AccountsRbacPage';
import { FeedbackBanner, HeritageSeal } from './components/ui/Primitives';
import { ToastContainer } from './components/ui/ToastContainer';

const AppWorkspace: React.FC = () => {
  const { currentUser, authLoading, activeScreen, canAccess, theme } = useGenealogy();

  if (authLoading && !currentUser) {
    const isLight = theme === 'light';
    return (
      <div
        className={`flex min-h-screen flex-col items-center justify-center gap-4 px-4 ${
          isLight ? 'bg-[#F4EEE1] text-[#1B1714]' : 'bg-[#121415] text-[#F5EFE2]'
        }`}
      >
        <HeritageSeal labelTop="GIA" labelBottom="PHẢ" size="md" solid />
        <div className="font-heritage text-base font-bold tracking-wide">
          Đang khôi phục phiên làm việc...
        </div>
        <div
          className={`font-mono text-[11px] uppercase tracking-[0.14em] ${
            isLight ? 'text-[#7A6C5C]' : 'text-[#A89B87]'
          }`}
        >
          Đồng bộ dữ liệu từ máy chủ CSDL
        </div>
      </div>
    );
  }

  if (!currentUser) {
    return <LoginPage />;
  }

  const renderScreen = () => {
    if (!canAccess(activeScreen)) {
      return (
        <FeedbackBanner
          type="error"
          message="Tài khoản hiện tại không có quyền truy cập chức năng này."
        />
      );
    }

    switch (activeScreen) {
      case 'dashboard':
        return <DashboardTreePage />;
      case 'tiep-nhan':
        return <AdmitMemberPage />;
      case 'thanh-tich':
        return <AchievementPage />;
      case 'tra-cuu':
        return <MemberSearchPage />;
      case 'ket-thuc':
        return <RecordDeathPage />;
      case 'bao-cao':
        return <AnnualReportPage />;
      case 'quy-dinh':
        return <RulesSettingsPage />;
      case 'su-kien':
        return <EventsAnniversaryPage />;
      case 'quy-dong-ho':
        return <ClanFundPage />;
      case 'xung-ho':
        return <KinshipLookupPage />;
      case 'da-pha-he':
        return <MultiTreePage />;
      case 'tai-khoan':
        return <AccountsRbacPage />;
      default:
        return <DashboardTreePage />;
    }
  };

  return <AppShell>{renderScreen()}</AppShell>;
};

export const App: React.FC = () => (
  <GenealogyProvider>
    <AppWorkspace />
    <ToastContainer />
  </GenealogyProvider>
);

export default App;
