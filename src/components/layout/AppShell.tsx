import React, { useEffect, useMemo, useState } from 'react';
import {
  CalendarHeart,
  ChevronDown,
  GitBranch,
  GitCompareArrows,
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
  X,
} from 'lucide-react';
import { useGenealogy } from '../../store/GenealogyContext';
import type { ScreenId } from '../../types/models';
import { todayIso } from '../../utils/format';
import { solarIsoToLunar } from '../../utils/lunar';
import { checkNewPassword, collectErrors, type FieldErrors } from '../../utils/validate';
import { Field, HeritageForm, RequiredNote } from '../ui/Field';
import {
  FeedbackBanner,
  HeritageSeal,
  ModalDialog,
  PrimaryButton,
  SecondaryButton,
} from '../ui/Primitives';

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

const MENU_HOTKEYS: Partial<Record<ScreenId, string>> = {
  dashboard: '1',
  'da-pha-he': '2',
  'tiep-nhan': '3',
  'thanh-tich': '4',
  'ket-thuc': '5',
  'su-kien': '6',
  'quy-dong-ho': '7',
  'tra-cuu': '8',
  'xung-ho': '9',
  'bao-cao': '0',
};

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
    changePassword,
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
  const [mobileOpen, setMobileOpen] = useState(false);
  const [pwdModalOpen, setPwdModalOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwdErrors, setPwdErrors] = useState<FieldErrors>({});
  const [pwdSubmitting, setPwdSubmitting] = useState(false);
  const [pwdFeedback, setPwdFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const handleChangePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pwdSubmitting) return;
    const problems = collectErrors({
      matKhauCu: currentPassword ? undefined : 'Vui lòng nhập mật khẩu hiện tại.',
      matKhauMoi: checkNewPassword(newPassword),
      xacNhan: newPassword === confirmPassword ? undefined : 'Mật khẩu nhập lại không khớp.',
    });
    setPwdErrors(problems);
    setPwdFeedback(null);
    if (Object.keys(problems).length > 0) return;
    setPwdSubmitting(true);
    try {
      const res = await changePassword(currentPassword, newPassword);
      setPwdErrors(res.fieldErrors ?? {});
      setPwdFeedback({ type: res.ok ? 'success' : 'error', message: res.message });
      if (res.ok) {
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
      }
    } finally {
      setPwdSubmitting(false);
    }
  };

  // Global keyboard shortcuts (Chương 7 - Slide 21 & 32): Alt+1..0 menu hotkeys + T Day/Night
  useEffect(() => {
    const activeFn = db.chucNang.find((c) => c.maChucNang === activeScreen);
    document.title = activeFn
      ? `${activeFn.tenManHinhTuongUng} — Gia Phả Việt`
      : 'Gia Phả Việt — Hệ Thống Quản Lý Cây Gia Phả Dòng Họ';
  }, [activeScreen, db.chucNang]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.altKey && !e.ctrlKey && !e.metaKey) {
        const entry = Object.entries(MENU_HOTKEYS).find(([, key]) => key === e.key);
        if (entry) {
          const targetScreen = entry[0] as ScreenId;
          if (canAccess(targetScreen)) {
            e.preventDefault();
            navigate(targetScreen);
          }
          return;
        }
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key.toLowerCase() === 't') {
        toggleTheme();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [toggleTheme, canAccess, navigate]);

  const roleObj = db.nhomNguoiDung.find((n) => n.maNhomQuyen === currentUser?.maNhomQuyen);
  const visibleMobileTabs = MOBILE_TABS.filter((t) => canAccess(t.id));

  const todayLunarShort = useMemo(() => {
    const l = solarIsoToLunar(todayIso());
    return l ? `${String(l.day).padStart(2, '0')}/${String(l.month).padStart(2, '0')} ÂL` : '';
  }, []);

  const renderSidebarContent = () => (
    <div
      className={`flex h-full flex-col justify-between transition-colors ${
        isLight ? 'bg-[#FAF6EC] text-[#1B1714]' : 'bg-[#13100E] text-[#F5EFE2]'
      }`}
    >
      <div className="flex-1 overflow-y-auto px-3 py-3">
        <div
          className={`flex items-center gap-3 border-b pb-3 ${
            isLight ? 'border-[#D9CBB0]' : 'border-[#C9A45C]/22'
          }`}
        >
          <HeritageSeal labelTop="GIA" labelBottom="PHẢ" size="sm" solid />
          <div className="min-w-0">
            <div
              className={`font-heritage text-[0.9rem] font-bold uppercase tracking-[0.06em] leading-tight whitespace-nowrap ${
                isLight ? 'text-[#1B1714]' : 'text-[#FCF7EA]'
              }`}
            >
              Thư Tàng Gia Phả
            </div>
            <div
              className={`mt-0.5 text-2xs uppercase tracking-[0.12em] whitespace-nowrap ${
                isLight ? 'text-[#245C52]' : 'text-[#D4B16A]'
              }`}
            >
              Hệ Thống Phả Hệ Việt
            </div>
          </div>
        </div>

        <nav className="mt-2 space-y-1.5">
          {MENU_GROUPS.map((group) => {
            const items = db.chucNang.filter(
              (cn) => cn.nhomMenu === group.key && canAccess(cn.maChucNang)
            );
            if (items.length === 0) return null;

            return (
              <div key={group.key}>
                <div
                  className={`mb-0.5 flex items-center gap-1.5 px-2 text-2xs font-semibold uppercase tracking-[0.12em] ${
                    isLight ? 'text-[#6A5E50]' : 'text-[#A89B87]'
                  }`}
                >
                  <span className={isLight ? 'text-[#7D5814]' : 'text-[#D4B16A]'}>
                    {group.numeral}.
                  </span>
                  <span>{group.label}</span>
                </div>
                <ul>
                  {items.map((item) => {
                    const isActive = activeScreen === item.maChucNang;
                    return (
                      <li key={item.maChucNang}>
                        <button
                          type="button"
                          onClick={() => {
                            navigate(item.maChucNang);
                            setMobileOpen(false);
                          }}
                          className={`group brush-link flex w-full items-center gap-2.5 rounded-[2px] py-[0.3rem] pl-2 pr-1 text-left text-[0.8rem] transition ${
                            isLight
                              ? isActive
                                ? 'border-l-2 border-[#9B1F24] bg-gradient-to-r from-[#9B1F24]/12 via-[#C9A45C]/10 to-transparent font-heritage font-bold text-[#9B1F24]'
                                : 'border-l-2 border-transparent text-[#54493E] hover:bg-[#F0E8D7] hover:text-[#1B1714]'
                              : isActive
                                ? 'border-l-2 border-[#E5C682] bg-gradient-to-r from-[#9B1F24]/40 via-[#C9A45C]/12 to-transparent font-heritage font-bold text-[#FFF4DC]'
                                : 'border-l-2 border-transparent text-[#BEB29F] hover:bg-[#1D1814] hover:text-[#FAF4E6]'
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 shrink-0 rotate-45 transition ${
                              isLight
                                ? isActive
                                  ? 'bg-[#9B1F24]'
                                  : 'bg-[#C4A56B] group-hover:bg-[#9B1F24]'
                                : isActive
                                  ? 'bg-[#E5C682] shadow-[0_0_6px_#E5C682]'
                                  : 'bg-[#6E5C42] group-hover:bg-[#D4B16A]'
                            }`}
                          />
                          <span className="flex-1 leading-snug">{item.tenChucNang}</span>
                          {MENU_HOTKEYS[item.maChucNang] && (
                            <kbd
                              className={`hidden shrink-0 rounded-[2px] border px-1 text-2xs xl:inline-block ${
                                isLight
                                  ? 'border-[#D9CBB0] bg-[#F5EFE2] text-[#6A5E50]'
                                  : 'border-[#C9A45C]/25 bg-[#0E0C0A] text-[#A89B87]'
                              }`}
                              title={`Phím tắt Alt+${MENU_HOTKEYS[item.maChucNang]}`}
                            >
                              Alt+{MENU_HOTKEYS[item.maChucNang]}
                            </kbd>
                          )}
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

      <div
        className={`border-t px-4 py-2.5 text-2xs ${
          isLight ? 'border-[#D9CBB0] bg-[#F2EADA]' : 'border-[#C9A45C]/20 bg-[#0E0C0A]'
        }`}
      >
        <div
          className={`font-heritage italic font-medium [overflow-wrap:anywhere] ${
            isLight ? 'text-[#1B1714]' : 'text-[#FAF4E6]'
          }`}
        >
          {currentUser?.hoTenHienThi || currentUser?.tenDangNhap}
        </div>
        <div className="mt-1 flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
          <div
            className={`flex min-w-0 items-center gap-1.5 text-2xs uppercase tracking-[0.1em] ${
              isLight ? 'text-[#245C52]' : 'text-[#7BD4C2]'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 shrink-0 rounded-full ${isLight ? 'bg-[#245C52]' : 'bg-[#52AC9C]'}`}
            />
            <span>{roleObj?.tenNhomQuyen ?? 'Người dùng'}</span>
          </div>
          {currentUser && currentUser.maNhomQuyen !== 'NQ_GUEST' && (
            <button
              type="button"
              onClick={() => {
                setPwdFeedback(null);
                setPwdErrors({});
                setCurrentPassword('');
                setNewPassword('');
                setConfirmPassword('');
                setPwdModalOpen(true);
              }}
              className={`shrink-0 inline-flex items-center gap-1 rounded-[2px] border px-1.5 py-0.5 text-2xs transition ${
                isLight
                  ? 'border-[#C9B38B] bg-[#FFFDF8] text-[#6B4B13] hover:border-[#9B1F24] hover:text-[#9B1F24]'
                  : 'border-[#C9A45C]/30 bg-[#1B1713] text-[#E5C682] hover:border-[#E5C682]'
              }`}
              title="Đổi mật khẩu tài khoản"
            >
              <KeyRound className="h-3 w-3" />
              <span>Đổi mật khẩu</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );

  const isTreeScreen = activeScreen === 'dashboard';

  return (
    <div
      className={`flex min-h-screen transition-colors ${
        isLight ? 'bg-[#F3EDE0] text-[#1B1714]' : 'bg-[#0E1112] text-[#F5EFE2]'
      }`}
    >
      {/* Desktop Navigation Rail */}
      <aside
        className={`no-print hidden w-[17rem] shrink-0 border-r lg:block sticky top-0 h-screen ${
          isLight ? 'border-[#D9CBB0]' : 'border-[#C9A45C]/22'
        }`}
      >
        {renderSidebarContent()}
      </aside>

      {/* Mobile / Tablet Drawer */}
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-[2px]"
            onClick={() => setMobileOpen(false)}
          />
          <div
            className={`relative z-10 h-full w-[275px] max-w-[85vw] border-r shadow-2xl ${
              isLight ? 'border-[#D5C4A6] bg-[#FAF6EC]' : 'border-[#C9A45C]/30 bg-[#13100E]'
            }`}
          >
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className={`absolute right-3 top-3 p-1.5 ${
                isLight
                  ? 'text-[#5A4E42] hover:text-[#9B1F24]'
                  : 'text-[#BFB3A0] hover:text-[#FAF4E6]'
              }`}
              aria-label="Đóng mục lục"
            >
              <X className="h-4 w-4" />
            </button>
            {renderSidebarContent()}
          </div>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Game-HUD Utility Bar */}
        <header
          className={`no-print sticky top-0 z-30 border-b backdrop-blur-md transition-colors ${
            isLight ? 'border-[#D9CBB0] bg-[#FAF6EC]/94' : 'border-[#C9A45C]/22 bg-[#14110F]/94'
          }`}
        >
          <div className="silk-border-strip h-[2px] w-full" />
          <div className="flex items-center justify-between gap-2 px-3 py-2 sm:px-6">
            <div className="flex items-center gap-2 sm:gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className={`shrink-0 rounded-[2px] border p-1.5 lg:hidden ${
                  isLight
                    ? 'border-[#C9B38B] bg-[#FFFDF8] text-[#1B1714]'
                    : 'border-[#C9A45C]/35 bg-[#1B1713] text-[#E8CF96]'
                }`}
                aria-label="Mở mục lục"
              >
                <Menu className="h-4 w-4" />
              </button>

              <div className="flex items-center gap-2 min-w-0">
                <span
                  className={`hidden text-2xs uppercase tracking-[0.16em] sm:inline ${
                    isLight ? 'text-[#6A5E50]' : 'text-[#A89B87]'
                  }`}
                >
                  Cuốn phả:
                </span>
                <div className="relative min-w-0 max-w-[175px] sm:max-w-none">
                  <select
                    aria-label="Chọn cây gia phả hiện hành"
                    value={activeTreeId}
                    onChange={(e) => setActiveTreeId(e.target.value)}
                    className={`w-full appearance-none truncate rounded-[2px] border py-1 pl-2.5 pr-7 font-heritage text-[0.835rem] font-semibold transition focus:outline-none sm:text-[0.87rem] ${
                      isLight
                        ? 'border-[#C9B38B] bg-[#FFFDF8] text-[#9B1F24] hover:border-[#9B1F24]'
                        : 'border-[#C9A45C]/40 bg-[#0D0B09] text-[#F2DA9F] hover:border-[#E5C682]'
                    }`}
                  >
                    {db.cayGiaPha.map((tree) => (
                      <option
                        key={tree.maCayGiaPha}
                        value={tree.maCayGiaPha}
                        className={
                          isLight ? 'bg-[#FFFDF8] text-[#1B1714]' : 'bg-[#161310] text-[#FAF4E6]'
                        }
                      >
                        {tree.tenCayGiaPha} ({tree.loaiCay})
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    className={`pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 ${
                      isLight ? 'text-[#9B1F24]' : 'text-[#D4B16A]'
                    }`}
                  />
                </div>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              {todayLunarShort && (
                <span
                  className={`hidden items-center gap-1.5 rounded-[2px] border px-2.5 py-1 text-2xs xl:inline-flex ${
                    isLight
                      ? 'border-[#D4C3A3] bg-[#FFFDF8] text-[#7D5814]'
                      : 'border-[#C9A45C]/25 bg-[#0E0C0A] text-[#E5C682]'
                  }`}
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-[#E5A93C]" />
                  <span>{todayLunarShort}</span>
                </span>
              )}

              {/* Day / Night Realm Switcher */}
              <button
                type="button"
                onClick={toggleTheme}
                title="Đổi giao diện sáng / tối (phím T)"
                aria-label={isLight ? 'Chuyển sang giao diện tối' : 'Chuyển sang giao diện sáng'}
                className={`seal-press inline-flex items-center gap-1.5 rounded-[2px] border px-2 py-1 text-xs font-medium transition sm:px-2.5 ${
                  isLight
                    ? 'border-[#C5AF86] bg-[#FFFDF8] text-[#735112] hover:border-[#9B1F24] hover:text-[#9B1F24]'
                    : 'border-[#C9A45C]/35 bg-[#1B1713] text-[#EED398] hover:border-[#E5C682] hover:text-[#FFF8EB]'
                }`}
              >
                {isLight ? (
                  <Sun className="h-3.5 w-3.5 text-[#B87C18]" />
                ) : (
                  <Moon className="h-3.5 w-3.5 text-[#E5C682]" />
                )}
                <span className="hidden md:inline">{isLight ? 'Nền sáng' : 'Nền tối'}</span>
              </button>

              {/* Classical Sound Toggle */}
              <button
                type="button"
                onClick={() => setSoundEnabled(!soundEnabled)}
                title={soundEnabled ? 'Tắt âm thanh cổ phong' : 'Bật âm thanh cổ phong'}
                aria-label={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
                className={`seal-press inline-flex items-center justify-center rounded-[2px] border p-1.5 transition ${
                  isLight
                    ? 'border-[#C9B38B] bg-[#FFFDF8] text-[#5C5043] hover:border-[#9B1F24] hover:text-[#9B1F24]'
                    : 'border-[#C9A45C]/30 bg-[#1B1713] text-[#D4C8B4] hover:border-[#E5C682] hover:text-[#FAF4E6]'
                }`}
              >
                {soundEnabled ? (
                  <Volume2 className="h-3.5 w-3.5" />
                ) : (
                  <VolumeX className="h-3.5 w-3.5 opacity-60" />
                )}
              </button>

              <button
                type="button"
                onClick={() => setLargeText(!largeText)}
                title="Chuyển đổi cỡ chữ lớn dễ đọc cho người lớn tuổi"
                className={`inline-flex items-center gap-1.5 rounded-[2px] border px-2 py-1 text-xs font-medium transition sm:px-2.5 ${
                  largeText
                    ? isLight
                      ? 'border-[#245C52] bg-[#E6F2EE] text-[#1D5248]'
                      : 'border-[#52AC9C] bg-[#142A26] text-[#7BD4C2]'
                    : isLight
                      ? 'border-[#C9B38B] bg-[#FFFDF8] text-[#54483C] hover:border-[#245C52] hover:text-[#245C52]'
                      : 'border-[#C9A45C]/30 bg-[#1B1713] text-[#D4C8B4] hover:border-[#E5C682] hover:text-[#FAF4E6]'
                }`}
              >
                <Type className="h-3.5 w-3.5" />
                <span className="hidden lg:inline">
                  {largeText ? 'Chữ lớn: Bật' : 'Cỡ chữ lớn'}
                </span>
              </button>

              <button
                type="button"
                onClick={logout}
                className={`inline-flex items-center gap-1.5 rounded-[2px] border px-2 py-1 text-xs font-medium transition sm:px-2.5 ${
                  isLight
                    ? 'border-[#DFB5B8] bg-[#FFFDF8] text-[#9B1F24] hover:bg-[#9B1F24] hover:text-white'
                    : 'border-[#B3232A]/55 bg-[#2A1214]/80 text-[#F4A6AA] hover:bg-[#9B1F24] hover:text-[#FFF8EB]'
                }`}
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Đăng xuất</span>
              </button>
            </div>
          </div>
        </header>

        {/* Vạch báo đang tải và băng lỗi kết nối */}
        {dbLoading && (
          <div role="status" className="no-print pointer-events-none sticky top-0 z-30 h-0">
            <span className="data-loading-bar" />
            <span className="sr-only">Đang tải dữ liệu</span>
          </div>
        )}
        {!dbLoading && dbError && (
          <div
            role="alert"
            className={`no-print flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2 text-xs sm:px-6 ${
              isLight
                ? 'border-[#DFB5B8] bg-[#FDF1F1] text-[#7D171C]'
                : 'border-[#E05259]/45 bg-[#3D1416]/90 text-[#FFE8E9]'
            }`}
          >
            <span className="min-w-0 flex-1">{dbError}</span>
            <button
              type="button"
              onClick={() => void refreshDatabase()}
              className={`shrink-0 rounded-[2px] border px-2.5 py-1 text-2xs font-semibold uppercase tracking-[0.08em] transition ${
                isLight
                  ? 'border-[#9B1F24] bg-[#FFFDF8] text-[#9B1F24] hover:bg-[#9B1F24] hover:text-white'
                  : 'border-[#E5C682]/60 bg-[#1B1713] text-[#F5DC9F] hover:bg-[#9B1F24] hover:text-white'
              }`}
            >
              Tải lại
            </button>
          </div>
        )}

        {/* Main Workspace */}
        {isTreeScreen ? (
          <main
            key={activeScreen}
            className="animate-unfurl flex-1 flex flex-col min-w-0 pb-16 lg:pb-0"
          >
            {children}
          </main>
        ) : (
          <main
            key={activeScreen}
            className="animate-unfurl xuan-paper flex-1 px-4 py-5 pb-20 sm:px-8 sm:py-6 lg:pb-8"
          >
            <div className="mx-auto max-w-[1280px]">{children}</div>
          </main>
        )}

        {/* Responsive Mobile / Tablet Bottom Tab Bar (< lg) */}
        <nav
          aria-label="Điều hướng nhanh di động"
          className={`no-print fixed bottom-0 left-0 right-0 z-40 border-t backdrop-blur-md lg:hidden ${
            isLight ? 'border-[#D5C4A6] bg-[#FAF6EC]/96' : 'border-[#C9A45C]/25 bg-[#13100E]/96'
          }`}
        >
          <div className="silk-border-strip h-[2px] w-full" />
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
                  className={`flex flex-col items-center justify-center gap-0.5 py-2 text-2xs font-medium transition ${
                    isLight
                      ? active
                        ? 'border-t-2 border-[#9B1F24] bg-[#EFE7D7] font-bold text-[#9B1F24]'
                        : 'border-t-2 border-transparent text-[#5E5144]'
                      : active
                        ? 'border-t-2 border-[#E5C682] bg-[#9B1F24]/25 font-bold text-[#F8E2B0]'
                        : 'border-t-2 border-transparent text-[#A89B87]'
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
              className={`flex flex-col items-center justify-center gap-0.5 border-t-2 border-transparent py-2 text-2xs font-medium ${
                isLight ? 'text-[#5E5144]' : 'text-[#A89B87]'
              }`}
            >
              <Menu className="h-4 w-4" />
              <span>Mục lục</span>
            </button>
          </div>
        </nav>
      </div>

      <ModalDialog
        open={pwdModalOpen}
        onClose={() => setPwdModalOpen(false)}
        title="Đổi Mật Khẩu Tài Khoản"
        subtitle={`Tài khoản đang đăng nhập: ${currentUser?.tenDangNhap ?? ''}`}
        maxWidthClass="max-w-md"
      >
        {pwdFeedback && (
          <FeedbackBanner
            type={pwdFeedback.type}
            message={pwdFeedback.message}
            onClose={() => setPwdFeedback(null)}
          />
        )}
        <HeritageForm
          errors={pwdErrors}
          onSubmit={handleChangePasswordSubmit}
          className="space-y-4"
        >
          <Field label="Mật khẩu hiện tại" required error={pwdErrors.matKhauCu}>
            <input
              type="password"
              maxLength={72}
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="heritage-input"
            />
          </Field>
          <Field label="Mật khẩu mới" required error={pwdErrors.matKhauMoi} hint="Ít nhất 6 ký tự.">
            <input
              type="password"
              maxLength={72}
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="heritage-input"
            />
          </Field>
          <Field label="Nhập lại mật khẩu mới" required error={pwdErrors.xacNhan}>
            <input
              type="password"
              maxLength={72}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="heritage-input"
            />
          </Field>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#C9A45C]/20 pt-4">
            <RequiredNote />
            <div className="flex gap-2">
              <SecondaryButton type="button" onClick={() => setPwdModalOpen(false)}>
                Đóng
              </SecondaryButton>
              <PrimaryButton
                type="submit"
                saving={pwdSubmitting}
                icon={<KeyRound className="h-4 w-4" />}
              >
                Đổi mật khẩu
              </PrimaryButton>
            </div>
          </div>
        </HeritageForm>
      </ModalDialog>
    </div>
  );
};
