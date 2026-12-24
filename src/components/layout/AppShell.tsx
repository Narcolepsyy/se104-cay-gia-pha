import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CalendarHeart,
  ChevronDown,
  GitBranch,
  GitCompareArrows,
  Keyboard,
  KeyRound,
  LogOut,
  Menu,
  Moon,
  Sun,
  Type,
  UserPlus,
  Volume2,
  VolumeX,
  Wallet,
} from 'lucide-react';
import { useFocusKeeper } from '../../hooks/useFocusKeeper';
import { topLayer, useFocusTrap } from '../../hooks/useFocusTrap';
import { useGenealogy } from '../../store/GenealogyContext';
import type { ScreenId } from '../../types/models';
import { todayIso } from '../../utils/format';
import { solarIsoToLunar } from '../../utils/lunar';
import { focusFirstField } from '../../utils/revealForm';
import { isTyping, SCREEN_KEYS, screenOfKey } from '../../utils/shortcuts';
import { CloseButton } from '../ui/actions';
import { HeritageSeal } from '../ui/HeritageArt';
import { FeedbackBanner } from '../ui/Primitives';
import { PasswordDialog } from './PasswordDialog';
import { Keys, ShortcutsDialog } from './ShortcutsDialog';

const MENU_GROUPS: Array<{
  key: 'tong-quan' | 'ho-so' | 'van-hoa-quy' | 'tra-cuu' | 'quan-tri';
  numeral: string;
  label: string;
}> = [
  { key: 'tong-quan', numeral: 'I', label: 'PHẢ HỆ & TỔNG QUAN' },
  { key: 'ho-so', numeral: 'II', label: 'HỒ SƠ NHÂN ĐINH' },
  { key: 'van-hoa-quy', numeral: 'III', label: 'VĂN HÓA & QUỸ HỌ' },
  { key: 'tra-cuu', numeral: 'IV', label: 'TRA CỨU & BÁO CÁO' },
  { key: 'quan-tri', numeral: 'V', label: 'QUẢN TRỊ HỆ THỐNG' },
];

const MOBILE_TABS: Array<{ id: ScreenId; label: string; icon: React.ReactNode }> = [
  { id: 'dashboard', label: 'Phả đồ', icon: <GitBranch className="h-4 w-4" /> },
  { id: 'tiep-nhan', label: 'Tiếp nhận', icon: <UserPlus className="h-4 w-4" /> },
  { id: 'su-kien', label: 'Lịch giỗ', icon: <CalendarHeart className="h-4 w-4" /> },
  { id: 'quy-dong-ho', label: 'Quỹ họ', icon: <Wallet className="h-4 w-4" /> },
  { id: 'xung-ho', label: 'Xưng hô', icon: <GitCompareArrows className="h-4 w-4" /> },
];

/** Nút tiện ích trên thanh đầu trang; màn hình hẹp chỉ còn biểu tượng. */
const HeaderButton: React.FC<
  React.ButtonHTMLAttributes<HTMLButtonElement> & { icon: React.ReactNode; labelClass: string }
> = ({ icon, labelClass, children, className = '', ...props }) => (
  <button
    {...props}
    type="button"
    className={`seal-press inline-flex min-h-8 items-center gap-1.5 rounded-[2px] border px-2 py-1 text-sm font-medium hover:border-action hover:text-action ${
      props['aria-pressed']
        ? 'border-action bg-action-soft text-action'
        : 'border-line bg-field text-normal'
    } ${className}`}
  >
    {icon}
    <span className={labelClass}>{children}</span>
  </button>
);

/** Mục lục trượt ra trên điện thoại và máy tính bảng */
const MobileMenu: React.FC<{ onClose: () => void; children: React.ReactNode }> = ({
  onClose,
  children,
}) => {
  const panel = useRef<HTMLDivElement>(null);
  useFocusTrap(panel, onClose);
  return (
    <div
      ref={panel}
      role="dialog"
      aria-modal="true"
      aria-label="Mục lục"
      className="no-print fixed inset-0 z-50 flex lg:hidden"
    >
      <div className="fixed inset-0 bg-black/60" onClick={onClose} />
      <div className="relative z-10 flex h-full w-[18.5rem] max-w-[88vw] flex-col border-r border-line bg-panel">
        <div className="flex justify-end px-3 pt-3">
          <CloseButton onClick={onClose} />
        </div>
        <div className="min-h-0 flex-1">{children}</div>
      </div>
    </div>
  );
};

const FIELD_SEARCH = 'input[type="search"], input[data-search]';

/** Form đang nhập: form chứa con trỏ, hoặc form đầu tiên của hộp thoại đang mở, của màn hình. */
function currentForm(): HTMLFormElement | null {
  const layer = topLayer();
  return (
    document.activeElement?.closest('form') ??
    (layer ?? document.querySelector('main'))?.querySelector('form') ??
    null
  );
}

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    db,
    currentUser,
    activeTreeId,
    setActiveTreeId,
    activeScreen,
    navigate,
    canAccess,
    logout,
    dbLoading,
    dbError,
    refreshDatabase,
    largeText,
    setLargeText,
    theme,
    toggleTheme,
    soundEnabled,
    setSoundEnabled,
  } = useGenealogy();

  const isLight = theme === 'light';
  const isTreeScreen = activeScreen === 'dashboard';
  const [mobileOpen, setMobileOpen] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const main = useRef<HTMLElement>(null);

  useEffect(() => {
    const activeFn = db.chucNang.find((c) => c.maChucNang === activeScreen);
    document.title = activeFn
      ? `${activeFn.tenManHinhTuongUng} — Gia Phả Việt`
      : 'Gia Phả Việt — Hệ Thống Quản Lý Cây Gia Phả Dòng Họ';
  }, [activeScreen, db.chucNang]);

  // Vào màn hình nhập liệu, tra cứu thì con trỏ nằm sẵn ở ô đầu tiên
  useEffect(() => {
    if (isTreeScreen || topLayer() || main.current?.contains(document.activeElement)) return;
    focusFirstField(main.current);
  }, [activeScreen, isTreeScreen]);
  useFocusKeeper(main, activeScreen);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F1') {
        e.preventDefault();
        if (!topLayer()) setShortcutsOpen(true);
        return;
      }
      if ((e.ctrlKey || e.metaKey) && !e.altKey && e.code === 'KeyS') {
        e.preventDefault();
        currentForm()?.requestSubmit();
        return;
      }
      if (topLayer()) return;
      if (e.altKey && !e.ctrlKey && !e.metaKey) {
        const screen = screenOfKey(e);
        if (screen && canAccess(screen)) {
          e.preventDefault();
          navigate(screen);
        } else if (e.code === 'KeyT') {
          e.preventDefault();
          toggleTheme();
        }
        return;
      }
      if (e.key === '/' && !isTyping(e)) {
        const search = main.current?.querySelector<HTMLInputElement>(FIELD_SEARCH);
        if (!search) return;
        e.preventDefault();
        search.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [toggleTheme, canAccess, navigate]);

  const roleObj = db.nhomNguoiDung.find((n) => n.maNhomQuyen === currentUser?.maNhomQuyen);
  const visibleMobileTabs = MOBILE_TABS.filter((t) => canAccess(t.id));

  const todayLunarShort = useMemo(() => {
    const l = solarIsoToLunar(todayIso());
    return l ? `${String(l.day).padStart(2, '0')}/${String(l.month).padStart(2, '0')} âm lịch` : '';
  }, []);

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col justify-between bg-panel text-strong">
      <div className="flex-1 overflow-y-auto px-3 py-2.5">
        <div className="flex items-center gap-3 border-b border-line pb-2.5">
          <HeritageSeal size="sm" />
          <div className="min-w-0">
            <div className="text-base font-bold leading-tight">Thư Tàng Gia Phả</div>
            <div className="text-xs text-muted">Quản lý cây gia phả dòng họ</div>
          </div>
        </div>

        <nav aria-label="Mục lục" className="mt-2 space-y-1.5">
          {MENU_GROUPS.map((group) => {
            const items = db.chucNang.filter(
              (cn) => cn.nhomMenu === group.key && canAccess(cn.maChucNang)
            );
            if (items.length === 0) return null;

            return (
              <div key={group.key}>
                <div className="flex items-center gap-1.5 px-2 text-xs font-semibold tracking-[0.06em] text-muted">
                  <span>{group.numeral}.</span>
                  <span>{group.label}</span>
                </div>
                <ul>
                  {items.map((item) => {
                    const isActive = activeScreen === item.maChucNang;
                    return (
                      <li key={item.maChucNang}>
                        <button
                          type="button"
                          aria-current={isActive ? 'page' : undefined}
                          onClick={() => {
                            navigate(item.maChucNang);
                            setMobileOpen(false);
                          }}
                          className={`flex w-full items-center gap-2 rounded-[2px] border-l-[3px] py-1 pl-2 pr-1 text-left text-sm ${
                            isActive
                              ? 'border-action bg-action-soft font-bold text-action'
                              : 'border-transparent text-normal hover:bg-raised hover:text-strong'
                          }`}
                        >
                          <span className="flex-1 leading-snug">{item.tenChucNang}</span>
                          <Keys
                            keys={['Alt', SCREEN_KEYS[item.maChucNang]]}
                            className="hidden !gap-0.5 lg:inline-flex [&>kbd]:min-w-5 [&>kbd]:border-line [&>kbd]:px-1 [&>kbd]:py-0 [&>kbd]:font-normal"
                          />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-line bg-raised px-4 py-2 text-sm">
        <div className="font-semibold leading-snug [overflow-wrap:anywhere]">
          {currentUser?.hoTenHienThi || currentUser?.tenDangNhap}
        </div>
        <div className="mt-0.5 flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
          <span className="text-xs text-muted">{roleObj?.tenNhomQuyen ?? 'Người dùng'}</span>
          {currentUser && currentUser.maNhomQuyen !== 'NQ_GUEST' && (
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                setPasswordOpen(true);
              }}
              className="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-action underline-offset-4 hover:underline"
            >
              <KeyRound className="h-3.5 w-3.5" />
              Đổi mật khẩu
            </button>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-page text-strong">
      <aside className="no-print sticky top-0 hidden h-screen w-[17.5rem] shrink-0 border-r border-line lg:block">
        {renderSidebarContent()}
      </aside>

      {mobileOpen && (
        <MobileMenu onClose={() => setMobileOpen(false)}>{renderSidebarContent()}</MobileMenu>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print sticky top-0 z-30 border-b border-line bg-panel">
          <div className="silk-border-strip h-[2px] w-full" />
          <div className="flex items-center justify-between gap-2 px-3 py-2 sm:px-6">
            <div className="flex min-w-0 items-center gap-2 sm:gap-3">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="shrink-0 rounded-[2px] border border-line-strong bg-field p-1.5 lg:hidden"
                aria-label="Mở mục lục"
              >
                <Menu className="h-4 w-4" />
              </button>

              <label className="flex min-w-0 items-center gap-2 text-sm text-muted">
                <span className="hidden whitespace-nowrap sm:inline">Cây gia phả:</span>
                <span className="relative min-w-0">
                  <select
                    aria-label="Chọn cây gia phả đang xem"
                    value={activeTreeId}
                    onChange={(e) => setActiveTreeId(e.target.value)}
                    className="heritage-input !min-h-8 appearance-none truncate !py-1 !pr-7 font-semibold"
                  >
                    {db.cayGiaPha.map((tree) => (
                      <option key={tree.maCayGiaPha} value={tree.maCayGiaPha}>
                        {tree.tenCayGiaPha} ({tree.loaiCay})
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-4 w-4 -translate-y-1/2" />
                </span>
              </label>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              {todayLunarShort && (
                <span className="mr-1 hidden whitespace-nowrap text-sm text-muted xl:inline">
                  Hôm nay {todayLunarShort}
                </span>
              )}
              <HeaderButton
                onClick={toggleTheme}
                title="Đổi nền sáng, nền tối (Alt+T)"
                aria-label={isLight ? 'Chuyển sang nền tối' : 'Chuyển sang nền sáng'}
                icon={isLight ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
                labelClass="hidden xl:inline"
              >
                {isLight ? 'Nền tối' : 'Nền sáng'}
              </HeaderButton>
              <HeaderButton
                onClick={() => setSoundEnabled(!soundEnabled)}
                title={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
                aria-label={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
                icon={
                  soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />
                }
                labelClass="hidden"
              />
              <HeaderButton
                onClick={() => setLargeText(!largeText)}
                aria-pressed={largeText}
                aria-label="Cỡ chữ lớn"
                title="Phóng to mọi chữ cho dễ đọc"
                icon={<Type className="h-4 w-4" />}
                labelClass="hidden lg:inline"
              >
                Chữ lớn
              </HeaderButton>
              <HeaderButton
                onClick={() => setShortcutsOpen(true)}
                title="Xem danh sách phím tắt (F1)"
                aria-label="Phím tắt"
                className="hidden sm:inline-flex"
                icon={<Keyboard className="h-4 w-4" />}
                labelClass="hidden lg:inline"
              >
                Phím tắt
              </HeaderButton>
              <HeaderButton
                onClick={logout}
                aria-label="Đăng xuất"
                icon={<LogOut className="h-4 w-4" />}
                labelClass="hidden sm:inline"
              >
                Đăng xuất
              </HeaderButton>
            </div>
          </div>
        </header>

        {dbLoading && (
          <div role="status" className="no-print pointer-events-none sticky top-0 z-30 h-0">
            <span className="data-loading-bar" />
            <span className="sr-only">Đang tải dữ liệu</span>
          </div>
        )}
        {!dbLoading && dbError && (
          <div className="px-4 pt-4 sm:px-8 [&>div]:mb-0">
            <FeedbackBanner type="error" message={dbError} onRetry={() => void refreshDatabase()} />
          </div>
        )}

        <main
          ref={main}
          key={activeScreen}
          className={
            isTreeScreen
              ? 'animate-unfurl flex min-w-0 flex-1 flex-col pb-16 lg:pb-0'
              : 'animate-unfurl xuan-paper flex-1 px-4 py-5 pb-20 sm:px-8 lg:pb-8'
          }
        >
          {isTreeScreen ? children : <div className="mx-auto max-w-[1280px]">{children}</div>}
        </main>

        <nav
          aria-label="Điều hướng nhanh"
          className="no-print fixed bottom-0 left-0 right-0 z-40 border-t border-line bg-panel lg:hidden"
        >
          <div
            className="grid"
            style={{
              gridTemplateColumns: `repeat(${visibleMobileTabs.length + 1}, minmax(0, 1fr))`,
            }}
          >
            {visibleMobileTabs.map((tab) => {
              const active = activeScreen === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => navigate(tab.id)}
                  className={`flex flex-col items-center justify-center gap-0.5 border-t-2 py-2 text-xs font-medium ${
                    active
                      ? 'border-action bg-action-soft font-bold text-action'
                      : 'border-transparent text-normal'
                  }`}
                >
                  {tab.icon}
                  <span className="max-w-full text-center leading-tight">{tab.label}</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="flex flex-col items-center justify-center gap-0.5 border-t-2 border-transparent py-2 text-xs font-medium text-normal"
            >
              <Menu className="h-4 w-4" />
              <span>Mục lục</span>
            </button>
          </div>
        </nav>
      </div>

      <PasswordDialog open={passwordOpen} onClose={() => setPasswordOpen(false)} />
      <ShortcutsDialog open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
    </div>
  );
};
