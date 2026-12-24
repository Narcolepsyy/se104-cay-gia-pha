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
import { FeedbackBanner, HeritageSeal, PrimaryButton, SecondaryButton } from './components/ui/Primitives';
import type { ScreenId } from './types/models';
import { ToastContainer } from './components/ui/ToastContainer';

/** Nhập hồ sơ và sổ quỹ chỉ dành cho người quản lý cây. */
const TREE_WRITE_SCREENS: ScreenId[] = ['tiep-nhan', 'thanh-tich', 'ket-thuc', 'quy-dong-ho'];

const AppWorkspace: React.FC = () => {
  const {
    currentUser,
    authLoading,
    activeScreen,
    activeTree,
    canAccess,
    theme,
    dbLoaded,
    dbError,
    refreshDatabase,
    logout,
  } = useGenealogy();
  const isLight = theme === 'light';

  if (!currentUser && !authLoading) {
    return <LoginPage />;
  }

  if (!currentUser || !dbLoaded) {
    const failed = Boolean(currentUser && dbError);
    return (
      <div
        className={`flex min-h-screen flex-col items-center justify-center gap-4 px-4 ${
          isLight ? 'bg-[#F4EEE1] text-[#1B1714]' : 'bg-[#121415] text-[#F5EFE2]'
        }`}
      >
        <HeritageSeal labelTop="GIA" labelBottom="PHẢ" size="md" solid />
        <div className="font-heritage text-base font-bold tracking-wide">
          {failed ? 'Chưa tải được dữ liệu gia phả' : 'Đang tải dữ liệu gia phả...'}
        </div>
        <div
          className={`text-2xs uppercase tracking-[0.14em] ${
            isLight ? 'text-[#6A5E50]' : 'text-[#A89B87]'
          }`}
        >
          {failed ? dbError : 'Vui lòng chờ trong giây lát'}
        </div>
        {failed && (
          <div className="flex gap-2">
            <PrimaryButton type="button" onClick={() => void refreshDatabase()}>
              Thử lại
            </PrimaryButton>
            <SecondaryButton type="button" onClick={logout}>
              Đăng xuất
            </SecondaryButton>
          </div>
        )}
      </div>
    );
  }

  const renderScreen = () => {
    if (!canAccess(activeScreen)) {
      return (
        <FeedbackBanner
          type="error"
          message="Tài khoản của bạn không có quyền mở màn hình này. Hãy chọn chức năng khác ở mục lục hoặc đăng nhập bằng tài khoản quản lý."
        />
      );
    }

    if (TREE_WRITE_SCREENS.includes(activeScreen) && activeTree && !activeTree.thuocQuanLy) {
      return (
        <FeedbackBanner
          type="error"
          message={`Bạn chỉ được xem phả đồ của "${activeTree.tenCayGiaPha}". Hãy chọn cây do bạn quản lý để dùng chức năng này.`}
        />
      );
    }

    switch (activeScreen) {
      case 'dashboard':
        return <DashboardTreePage />;
      case 'tiep-nhan':
        return <AdmitMemberPage />;
      case 'thanh-tich':
        return <AchievementPage key={activeTree?.maCayGiaPha} />;
      case 'tra-cuu':
        return <MemberSearchPage />;
      case 'ket-thuc':
        return <RecordDeathPage key={activeTree?.maCayGiaPha} />;
      case 'bao-cao':
        return <AnnualReportPage />;
      case 'quy-dinh':
        return <RulesSettingsPage />;
      case 'su-kien':
        return <EventsAnniversaryPage />;
      case 'quy-dong-ho':
        return <ClanFundPage key={activeTree?.maCayGiaPha} />;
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
