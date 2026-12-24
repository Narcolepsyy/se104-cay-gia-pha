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
import { HeritageCard, PageHeader } from './components/ui/Primitives';
import { CloseButton, RetryButton, SecondaryButton } from './components/ui/actions';
import { UnsavedDialog } from './components/ui/Dialog';
import { HeritageSeal } from './components/ui/HeritageArt';
import { ToastContainer } from './components/ui/ToastContainer';
import type { ScreenId } from './types/models';

/** Nhập hồ sơ và sổ quỹ chỉ dành cho người quản lý cây. */
const TREE_WRITE_SCREENS: ScreenId[] = ['tiep-nhan', 'thanh-tich', 'ket-thuc', 'quy-dong-ho'];

/** Thay cho màn hình mà tài khoản hoặc cây đang chọn không dùng được. */
const NoAccessScreen: React.FC<{ message: string }> = ({ message }) => {
  const { db, activeScreen, navigate, canAccess } = useGenealogy();
  const title = db.chucNang.find((c) => c.maChucNang === activeScreen)?.tenChucNang;
  const home = db.chucNang.find(
    (c) => canAccess(c.maChucNang) && !TREE_WRITE_SCREENS.includes(c.maChucNang)
  );
  return (
    <>
      <PageHeader title={title ?? 'Không mở được màn hình'} />
      <HeritageCard title="Bạn chưa dùng được chức năng này">
        <p role="alert" className="text-sm leading-relaxed text-normal">
          {message}
        </p>
        {home && (
          <div className="mt-5 flex justify-end border-t border-line pt-4">
            <CloseButton
              title={`Đóng và về ${home.tenChucNang}`}
              onClick={() => navigate(home.maChucNang)}
            />
          </div>
        )}
      </HeritageCard>
    </>
  );
};

const AppWorkspace: React.FC = () => {
  const {
    currentUser,
    authLoading,
    activeScreen,
    activeTree,
    canAccess,
    dbLoaded,
    dbError,
    refreshDatabase,
    logout,
  } = useGenealogy();

  if (!currentUser && !authLoading) {
    return <LoginPage />;
  }

  if (!currentUser || !dbLoaded) {
    const failed = Boolean(currentUser && dbError);
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-page px-4 text-center text-strong">
        <HeritageSeal />
        <div className="text-base font-bold">
          {failed ? 'Chưa tải được dữ liệu gia phả' : 'Đang tải dữ liệu gia phả...'}
        </div>
        <div role={failed ? 'alert' : 'status'} className="text-sm text-muted">
          {failed ? dbError : 'Vui lòng chờ trong giây lát'}
        </div>
        {failed && (
          <div className="flex gap-2">
            <SecondaryButton onClick={logout}>Đăng xuất</SecondaryButton>
            <RetryButton onClick={() => void refreshDatabase()} />
          </div>
        )}
      </div>
    );
  }

  const renderScreen = () => {
    if (!canAccess(activeScreen)) {
      return (
        <NoAccessScreen message="Tài khoản của bạn không có quyền mở màn hình này. Hãy chọn chức năng khác ở mục lục hoặc đăng nhập bằng tài khoản quản lý." />
      );
    }

    if (TREE_WRITE_SCREENS.includes(activeScreen) && activeTree && !activeTree.thuocQuanLy) {
      return (
        <NoAccessScreen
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
    <UnsavedDialog />
    <ToastContainer />
  </GenealogyProvider>
);

export default App;
