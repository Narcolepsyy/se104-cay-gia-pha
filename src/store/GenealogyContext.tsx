import React, { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { paintCarvedFrames } from '../utils/carvedFrames';
import type {
  ActionResult,
  CayGiaPha,
  GenealogyDatabase,
  GhiNhanThanhTich,
  KetThuc,
  PhieuChiQuy,
  PhieuThuQuy,
  QuickLinkPrefill,
  ScreenId,
  SuKien,
  TaiKhoan,
  ThanhVien,
} from '../types/models';
import {
  playRealmShift,
  playSealStamp,
  playWarningThud,
  playWoodClick,
  setGameSoundEnabled,
} from '../utils/gameAudio';
import {
  changePasswordApi,
  getMeApi,
  loginApi,
  loginGuestApi,
  type ApiAccount,
} from '../services/authApi';
import {
  clearAuthToken,
  getAuthToken,
  registerUnauthorizedHandler,
  setAuthToken,
} from '../services/apiClient';
import { fetchBootstrapApi } from '../services/bootstrapApi';
import { readEntryState, rememberScroll, restoreScroll, scrollToTop } from '../utils/historyState';
import { pathOfScreen, screenOfPath } from '../utils/screens';
import { guardUnsaved, hasUnsaved } from '../utils/unsaved';

const LEGACY_DB_KEY = 'giaphaviet_db_v2';
const THEME_STORAGE_KEY = 'giaphaviet_theme_v2';
const LARGE_TEXT_STORAGE_KEY = 'giaphaviet_large_text';
const SOUND_STORAGE_KEY = 'giaphaviet_sound_v1';
const ACTIVE_TREE_KEY = 'giaphaviet_active_tree_v1';
/** Thứ tự của mục trong lịch sử trình duyệt, để biết người dùng đang lùi hay tiến mấy bước. */
const DEPTH_KEY = 'depth';

export type ThemeMode = 'dark' | 'light';

export type CatalogKey =
  | 'loaiQuanHe'
  | 'queQuan'
  | 'ngheNghiep'
  | 'loaiThanhTich'
  | 'nguyenNhanMat'
  | 'diaDiemMaiTang'
  | 'mocTuoiMungTho'
  | 'loaiThuChi';

interface GenealogyContextValue {
  db: GenealogyDatabase;
  dbLoading: boolean;
  dbLoaded: boolean;
  dbError: string | null;
  refreshDatabase: () => Promise<void>;
  currentUser: TaiKhoan | null;
  authLoading: boolean;
  /** Lý do phiên trước kết thúc, hiện ở trang đăng nhập. */
  sessionNotice: string | null;
  authPermissions: ScreenId[] | null;
  activeTreeId: string;
  activeTree: CayGiaPha | undefined;
  activeScreen: ScreenId;
  prefill: QuickLinkPrefill | null;
  largeText: boolean;
  setLargeText: (v: boolean) => void;
  theme: ThemeMode;
  setTheme: (mode: ThemeMode) => void;
  toggleTheme: () => void;
  soundEnabled: boolean;
  setSoundEnabled: (v: boolean) => void;
  setActiveTreeId: (id: string) => void;
  navigate: (screen: ScreenId, prefill?: QuickLinkPrefill) => void;
  clearPrefill: () => void;

  // Auth & RBAC
  login: (username: string, password: string, remember?: boolean) => Promise<ActionResult<TaiKhoan>>;
  loginAsGuest: () => Promise<ActionResult<TaiKhoan>>;
  logout: () => void;
  changePassword: (currentPassword: string, newPassword: string) => Promise<ActionResult>;
  syncRolePermissions: (maNhomQuyen: string, permissions: ScreenId[]) => void;
  canAccess: (screen: ScreenId) => boolean;
  /** Có được ghi dữ liệu ở màn hình này không (với cây đang chọn). */
  canWrite: (screen: ScreenId) => boolean;

  // Derived active-tree views
  treeMembers: ThanhVien[];
  treeAchievements: GhiNhanThanhTich[];
  treeDeaths: KetThuc[];
  treeEvents: SuKien[];
  treeReceipts: PhieuThuQuy[];
  treeExpenses: PhieuChiQuy[];
  fundSummary: { totalIn: number; totalOut: number; balance: number };
  soNgayNhacGio: number;
  dinhMucPhungVieng: number;

  // Cập nhật bộ nhớ sau khi máy chủ đã lưu thành công
  upsertMemberLocal: (member: ThanhVien) => void;
  removeMemberLocal: (maThanhVien: string) => void;
  replaceTreeMembersLocal: (treeId: string, members: ThanhVien[]) => void;
  upsertAchievementLocal: (achievement: GhiNhanThanhTich) => void;
  removeAchievementLocal: (maGhiNhan: string) => void;
  replaceSettingsLocal: (settings: Partial<Pick<GenealogyDatabase, 'loaiQuanHe' | 'queQuan' | 'ngheNghiep' | 'loaiThanhTich' | 'nguyenNhanMat' | 'diaDiemMaiTang' | 'mocTuoiMungTho' | 'loaiThuChi' | 'thamSo'>>) => void;
  replaceTreeFundLocal: (treeId: string, receipts: PhieuThuQuy[], expenses: PhieuChiQuy[]) => void;
  /** Ghi, sửa (record) hoặc xóa (null) hồ sơ kết thúc của một người, kèm lễ giỗ của người đó. */
  replaceDeathLocal: (member: ThanhVien, record: { death: KetThuc; event: SuKien } | null) => void;
}

const GenealogyContext = createContext<GenealogyContextValue | null>(null);

const EMPTY_DB: GenealogyDatabase = {
  cayGiaPha: [],
  thanhVien: [],
  loaiQuanHe: [],
  queQuan: [],
  ngheNghiep: [],
  ghiNhanThanhTich: [],
  loaiThanhTich: [],
  ketThuc: [],
  nguyenNhanMat: [],
  diaDiemMaiTang: [],
  baoCaoTangGiam: [],
  baoCaoThanhTich: [],
  suKien: [],
  mocTuoiMungTho: [],
  phieuThuQuy: [],
  phieuChiQuy: [],
  loaiThuChi: [],
  taiKhoan: [],
  nhomNguoiDung: [],
  chucNang: [],
  phanQuyen: [],
  thamSo: [],
  quyTacXungHo: [],
};

/** Chức năng chỉ dùng để nhập liệu: nhóm Thành viên được cấp là được ghi (khớp quy tắc của máy chủ). */
const INPUT_SCREENS: ScreenId[] = ['tiep-nhan', 'thanh-tich', 'ket-thuc', 'quy-dinh', 'tai-khoan'];
const TREE_SCREENS: ScreenId[] = ['tiep-nhan', 'thanh-tich', 'ket-thuc', 'su-kien', 'quy-dong-ho'];

function toSafeUser(account: ApiAccount): TaiKhoan {
  return {
    tenDangNhap: account.tenDangNhap,
    matKhauHash: '',
    maThanhVien: account.maThanhVien ?? null,
    maNhomQuyen: account.maNhomQuyen,
    ngayTao: account.ngayTao,
    trangThai: account.trangThai,
    hoTenHienThi: account.hoTenHienThi,
  };
}

export const GenealogyProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [db, setDb] = useState<GenealogyDatabase>(EMPTY_DB);
  const [dbLoaded, setDbLoaded] = useState<boolean>(false);
  const sessionRef = useRef(0);
  const [currentUser, setCurrentUser] = useState<TaiKhoan | null>(() => {
    try {
      if (!getAuthToken()) return null;
      const savedUser = sessionStorage.getItem('qlcgp_session_user');
      if (savedUser) {
        const parsed = JSON.parse(savedUser) as TaiKhoan;
        return { ...parsed, matKhauHash: '' };
      }
    } catch {
      // ignore
    }
    return null;
  });
  const [sessionNotice, setSessionNotice] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(() => Boolean(getAuthToken()));
  const [authPermissions, setAuthPermissions] = useState<ScreenId[] | null>(() => {
    try {
      if (!getAuthToken()) return null;
      const savedPerms = sessionStorage.getItem('qlcgp_session_perms');
      if (savedPerms) return JSON.parse(savedPerms) as ScreenId[];
    } catch {
      // ignore
    }
    return null;
  });
  const [dbLoading, setDbLoading] = useState<boolean>(false);
  const [dbError, setDbError] = useState<string | null>(null);
  const [activeTreeId, setActiveTreeId] = useState<string>(() => {
    try {
      return localStorage.getItem(ACTIVE_TREE_KEY) ?? 'CGP01';
    } catch {
      return 'CGP01';
    }
  });
  const [activeScreen, setActiveScreen] = useState<ScreenId>(
    () => screenOfPath(window.location.pathname) ?? 'dashboard'
  );
  const [prefill, setPrefill] = useState<QuickLinkPrefill | null>(null);
  const [largeText, setLargeText] = useState<boolean>(() => {
    try {
      return localStorage.getItem(LARGE_TEXT_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [theme, setThemeState] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === 'light' || saved === 'dark') return saved;
    } catch {
      // ignore
    }
    return 'light';
  });
  const [soundEnabled, setSoundEnabledState] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(SOUND_STORAGE_KEY);
      if (saved === 'false') return false;
    } catch {
      // ignore
    }
    return true;
  });

  // Bản trước lưu toàn bộ dữ liệu gia phả trong trình duyệt, kể cả sau khi đăng xuất
  useEffect(() => {
    try {
      localStorage.removeItem(LEGACY_DB_KEY);
    } catch {
      // ignore
    }
  }, []);

  const depthRef = useRef(readEntryState<number>(DEPTH_KEY) ?? 0);

  // Mỗi màn hình có địa chỉ riêng nên tải lại trang và nút Quay lại, Tiến tới đều đúng chỗ
  useEffect(() => {
    if (!screenOfPath(window.location.pathname)) {
      window.history.replaceState(null, '', pathOfScreen('dashboard'));
    }
    // Trình duyệt tự cuộn trước khi màn hình cũ kịp vẽ lại, nên ứng dụng tự lo vị trí cuộn
    window.history.scrollRestoration = 'manual';
    let stopRestoring: (() => void) | undefined;
    let returning = false;
    const onPopState = () => {
      if (returning) {
        returning = false;
        return;
      }
      const depth = readEntryState<number>(DEPTH_KEY) ?? 0;
      const steps = depthRef.current - depth;
      if (steps !== 0 && hasUnsaved()) {
        // Trình duyệt đã đổi địa chỉ rồi mới báo, nên quay về mục cũ trong lúc hỏi lại
        returning = true;
        window.history.go(steps);
        guardUnsaved(() => window.history.go(-steps));
        return;
      }
      depthRef.current = depth;
      stopRestoring?.();
      flushSync(() => {
        setPrefill(null);
        setActiveScreen(screenOfPath(window.location.pathname) ?? 'dashboard');
      });
      stopRestoring = restoreScroll();
    };
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (hasUnsaved()) event.preventDefault();
    };
    window.addEventListener('popstate', onPopState);
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => {
      stopRestoring?.();
      window.removeEventListener('popstate', onPopState);
      window.removeEventListener('beforeunload', onBeforeUnload);
    };
  }, []);

  const openScreen = (screen: ScreenId) => {
    if (screenOfPath(window.location.pathname) !== screen) {
      rememberScroll();
      depthRef.current += 1;
      window.history.pushState({ [DEPTH_KEY]: depthRef.current }, '', pathOfScreen(screen));
    }
    setActiveScreen(screen);
    scrollToTop();
  };

  useEffect(() => {
    document.documentElement.classList.toggle('text-elderly', largeText);
    try {
      localStorage.setItem(LARGE_TEXT_STORAGE_KEY, String(largeText));
    } catch {
      // ignore
    }
  }, [largeText]);

  // Trước khi trình duyệt vẽ, để không thấy khung chưa có viền
  useLayoutEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    paintCarvedFrames();
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore
    }
  }, [theme]);

  useEffect(() => {
    setGameSoundEnabled(soundEnabled);
    try {
      localStorage.setItem(SOUND_STORAGE_KEY, String(soundEnabled));
    } catch {
      // ignore
    }
  }, [soundEnabled]);

  const setTheme = (mode: ThemeMode) => {
    setThemeState(mode);
    playRealmShift(mode === 'light');
  };

  const toggleTheme = () => {
    setThemeState((prev) => {
      const next: ThemeMode = prev === 'dark' ? 'light' : 'dark';
      playRealmShift(next === 'light');
      return next;
    });
  };

  const setSoundEnabled = (v: boolean) => {
    setSoundEnabledState(v);
    setGameSoundEnabled(v);
    if (v) playWoodClick();
  };

  const activeTree = useMemo(
    () => db.cayGiaPha.find((c) => c.maCayGiaPha === activeTreeId) ?? db.cayGiaPha[0],
    [db.cayGiaPha, activeTreeId]
  );

  const resolvedTreeId = activeTree?.maCayGiaPha ?? activeTreeId;
  useEffect(() => {
    try { localStorage.setItem(ACTIVE_TREE_KEY, resolvedTreeId); } catch { /* ignore */ }
  }, [resolvedTreeId]);

  const selectTree = (id: string) =>
    guardUnsaved(() => {
      setActiveTreeId(id);
      setPrefill(null); // bỏ dữ liệu điền sẵn của cây cũ
    });

  const refreshDatabase = useCallback(async () => {
    if (!getAuthToken()) return;
    setDbLoading(true);
    setDbError(null);
    const session = sessionRef.current;
    const res = await fetchBootstrapApi();
    if (session !== sessionRef.current) return; // đã đăng xuất hoặc đổi tài khoản
    if (res.aborted) {
      setDbLoading(false);
      return;
    }
    if (res.ok && res.data?.database) {
      const nextDb = res.data.database;
      setDb(nextDb);
      setDbLoaded(true);
      setActiveTreeId((prev) =>
        nextDb.cayGiaPha.some((c) => c.maCayGiaPha === prev)
          ? prev
          : (nextDb.cayGiaPha[0]?.maCayGiaPha ?? prev)
      );
      setDbError(null);
    } else {
      setDbError(res.message);
    }
    setDbLoading(false);
  }, []);

  const endSession = (notice: string | null) => {
    clearAuthToken();
    setSessionNotice(notice);
    sessionRef.current += 1;
    setDb(EMPTY_DB);
    setDbLoaded(false);
    setCurrentUser(null);
    setAuthPermissions(null);
    setAuthLoading(false);
    setDbLoading(false);
    setDbError(null);
    try {
      sessionStorage.removeItem('qlcgp_session_user');
      sessionStorage.removeItem('qlcgp_session_perms');
    } catch {
      // ignore
    }
    setPrefill(null);
  };

  const logout = () =>
    guardUnsaved(() => {
      endSession(null);
      openScreen('dashboard');
    });

  const syncRolePermissions = (maNhomQuyen: string, permissions: ScreenId[]) => {
    setDb((prev) => ({
      ...prev,
      phanQuyen: [
        ...prev.phanQuyen.filter((p) => p.maNhomQuyen !== maNhomQuyen),
        ...permissions.map((maChucNang) => ({ maNhomQuyen, maChucNang })),
      ],
    }));
    if (currentUser?.maNhomQuyen === maNhomQuyen) {
      setAuthPermissions(permissions);
      try {
        sessionStorage.setItem('qlcgp_session_perms', JSON.stringify(permissions));
      } catch {
        // ignore
      }
    }
  };

  useEffect(() => {
    registerUnauthorizedHandler(() => {
      endSession('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.');
    });
    return () => registerUnauthorizedHandler(null);
  }, []);

  useEffect(() => {
    const token = getAuthToken();
    if (!token) {
      setAuthLoading(false);
      return;
    }
    let cancelled = false;
    (async () => {
      const res = await getMeApi();
      if (cancelled) return;
      if (res.ok && res.data) {
        const safeUser = toSafeUser(res.data.account);
        setCurrentUser(safeUser);
        setAuthPermissions(res.data.permissions);
        try {
          sessionStorage.setItem('qlcgp_session_user', JSON.stringify(safeUser));
          sessionStorage.setItem('qlcgp_session_perms', JSON.stringify(res.data.permissions));
        } catch {
          // ignore
        }
        setDb((prev) => ({
          ...prev,
          phanQuyen: [
            ...prev.phanQuyen.filter((p) => p.maNhomQuyen !== safeUser.maNhomQuyen),
            ...res.data!.permissions.map((maChucNang) => ({
              maNhomQuyen: safeUser.maNhomQuyen,
              maChucNang,
            })),
          ],
        }));
        void refreshDatabase();
      } else if (res.status === 403) {
        endSession(res.message);
      }
      setAuthLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [refreshDatabase]);

  const canAccess = (screen: ScreenId): boolean => {
    if (!currentUser) return false;
    if (authPermissions !== null) {
      return authPermissions.includes(screen);
    }
    return db.phanQuyen.some(
      (p) => p.maNhomQuyen === currentUser.maNhomQuyen && p.maChucNang === screen
    );
  };

  const canWrite = (screen: ScreenId): boolean => {
    if (!currentUser || !canAccess(screen) || currentUser.maNhomQuyen === 'NQ_GUEST') return false;
    if (currentUser.maNhomQuyen === 'NQ_MEMBER' && !INPUT_SCREENS.includes(screen)) return false;
    return !TREE_SCREENS.includes(screen) || Boolean(activeTree?.thuocQuanLy);
  };

  const navigate = (screen: ScreenId, nextPrefill?: QuickLinkPrefill) => {
    if (!canAccess(screen)) return;
    playWoodClick();
    if (screen === activeScreen && !nextPrefill) {
      scrollToTop();
      return;
    }
    guardUnsaved(() => {
      setPrefill(nextPrefill ?? null);
      openScreen(screen);
    });
  };

  const clearPrefill = () => setPrefill(null);

  const applyAuthenticatedSession = (
    token: string,
    account: ApiAccount,
    permissions: ScreenId[],
    remember: boolean
  ): TaiKhoan => {
    const safeUser = toSafeUser(account);
    sessionRef.current += 1;
    setDb(EMPTY_DB);
    setDbLoaded(false);
    setAuthToken(token, remember);
    setCurrentUser(safeUser);
    setAuthPermissions(permissions);
    setAuthLoading(false);
    try {
      sessionStorage.setItem('qlcgp_session_user', JSON.stringify(safeUser));
      sessionStorage.setItem('qlcgp_session_perms', JSON.stringify(permissions));
    } catch {
      // ignore
    }
    setDb((prev) => ({
      ...prev,
      phanQuyen: [
        ...prev.phanQuyen.filter((p) => p.maNhomQuyen !== safeUser.maNhomQuyen),
        ...permissions.map((maChucNang) => ({
          maNhomQuyen: safeUser.maNhomQuyen,
          maChucNang,
        })),
      ],
    }));
    setSessionNotice(null);
    void refreshDatabase();
    return safeUser;
  };

  const login = async (
    username: string,
    password: string,
    remember = true
  ): Promise<ActionResult<TaiKhoan>> => {
    const res = await loginApi(username.trim(), password);
    if (!res.ok || !res.data) {
      playWarningThud();
      return { ok: false, message: res.message || 'Đăng nhập thất bại.' };
    }
    playSealStamp();
    const safeUser = applyAuthenticatedSession(
      res.data.token,
      res.data.account,
      res.data.permissions,
      remember
    );
    return { ok: true, message: res.message, data: safeUser };
  };

  const loginAsGuest = async (): Promise<ActionResult<TaiKhoan>> => {
    const res = await loginGuestApi();
    if (!res.ok || !res.data) {
      playWarningThud();
      return { ok: false, message: res.message || 'Không thể truy cập chế độ Khách.' };
    }
    playSealStamp();
    const safeUser = applyAuthenticatedSession(
      res.data.token,
      res.data.account,
      res.data.permissions,
      false
    );
    return { ok: true, message: res.message, data: safeUser };
  };

  const changePassword = async (
    currentPassword: string,
    newPassword: string
  ): Promise<ActionResult> => {
    const res = await changePasswordApi(currentPassword, newPassword);
    if (res.ok) {
      playSealStamp();
    } else {
      playWarningThud();
    }
    return { ok: res.ok, message: res.message, fieldErrors: res.fieldErrors };
  };

  // Filtered views for active tree
  const treeMembers = useMemo(
    () => db.thanhVien.filter((m) => m.maCayGiaPha === resolvedTreeId),
    [db.thanhVien, resolvedTreeId]
  );

  const treeMemberIds = useMemo(() => new Set(treeMembers.map((m) => m.maThanhVien)), [treeMembers]);

  const treeAchievements = useMemo(
    () => db.ghiNhanThanhTich.filter((a) => treeMemberIds.has(a.maThanhVien)),
    [db.ghiNhanThanhTich, treeMemberIds]
  );

  const treeDeaths = useMemo(
    () => db.ketThuc.filter((k) => treeMemberIds.has(k.maThanhVien)),
    [db.ketThuc, treeMemberIds]
  );

  const treeEvents = useMemo(
    () => db.suKien.filter((e) => e.maCayGiaPha === resolvedTreeId),
    [db.suKien, resolvedTreeId]
  );

  const treeReceipts = useMemo(
    () => db.phieuThuQuy.filter((r) => r.maCayGiaPha === resolvedTreeId),
    [db.phieuThuQuy, resolvedTreeId]
  );

  const treeExpenses = useMemo(
    () => db.phieuChiQuy.filter((e) => e.maCayGiaPha === resolvedTreeId),
    [db.phieuChiQuy, resolvedTreeId]
  );

  const fundSummary = useMemo(() => {
    const totalIn = treeReceipts.reduce((acc, r) => acc + r.soTienThu, 0);
    const totalOut = treeExpenses.reduce((acc, e) => acc + e.soTienChi, 0);
    return { totalIn, totalOut, balance: totalIn - totalOut };
  }, [treeReceipts, treeExpenses]);

  const soNgayNhacGio = useMemo(
    () => db.thamSo.find((t) => t.tenThamSo === 'SoNgayNhacGioTruoc')?.giaTri ?? 7,
    [db.thamSo]
  );

  const dinhMucPhungVieng = useMemo(
    () => db.thamSo.find((t) => t.tenThamSo === 'DinhMucPhungVieng')?.giaTri ?? 2000000,
    [db.thamSo]
  );

  const upsertMemberLocal = (member: ThanhVien) => {
    setDb((prev) => {
      const exists = prev.thanhVien.some((m) => m.maThanhVien === member.maThanhVien);
      return {
        ...prev,
        thanhVien: exists
          ? prev.thanhVien.map((m) => (m.maThanhVien === member.maThanhVien ? member : m))
          : [...prev.thanhVien, member],
      };
    });
  };

  const removeMemberLocal = (maThanhVien: string) => {
    setDb((prev) => ({
      ...prev,
      thanhVien: prev.thanhVien.filter((m) => m.maThanhVien !== maThanhVien),
      taiKhoan: prev.taiKhoan.map((t) =>
        t.maThanhVien === maThanhVien ? { ...t, maThanhVien: null } : t
      ),
    }));
  };

  const replaceTreeMembersLocal = (treeId: string, members: ThanhVien[]) => {
    setDb((prev) => ({
      ...prev,
      thanhVien: [
        ...prev.thanhVien.filter((m) => m.maCayGiaPha !== treeId),
        ...members,
      ],
    }));
  };

  const removeAchievementLocal = (maGhiNhan: string) =>
    setDb((prev) => ({
      ...prev,
      ghiNhanThanhTich: prev.ghiNhanThanhTich.filter((a) => a.maGhiNhan !== maGhiNhan),
    }));

  const upsertAchievementLocal = (achievement: GhiNhanThanhTich) =>
    setDb((prev) => ({
      ...prev,
      ghiNhanThanhTich: [
        achievement,
        ...prev.ghiNhanThanhTich.filter((a) => a.maGhiNhan !== achievement.maGhiNhan),
      ],
    }));

  const replaceSettingsLocal: GenealogyContextValue['replaceSettingsLocal'] = settings => setDb(prev => ({ ...prev, ...settings }));
  const replaceTreeFundLocal: GenealogyContextValue['replaceTreeFundLocal'] = (treeId, receipts, expenses) => setDb(prev => ({ ...prev, phieuThuQuy: [...prev.phieuThuQuy.filter(r => r.maCayGiaPha !== treeId), ...receipts], phieuChiQuy: [...prev.phieuChiQuy.filter(r => r.maCayGiaPha !== treeId), ...expenses] }));

  const replaceDeathLocal: GenealogyContextValue['replaceDeathLocal'] = (member, record) => {
    const { maThanhVien } = member;
    setDb((prev) => ({
      ...prev,
      thanhVien: prev.thanhVien.map((m) => (m.maThanhVien === maThanhVien ? member : m)),
      ketThuc: [
        ...prev.ketThuc.filter((k) => k.maThanhVien !== maThanhVien),
        ...(record ? [record.death] : []),
      ],
      suKien: [
        ...prev.suKien.filter((e) => e.loaiSuKien !== 'Giỗ' || e.maNhanVatChinh !== maThanhVien),
        ...(record ? [record.event] : []),
      ],
    }));
  };

  const value: GenealogyContextValue = {
    db,
    dbLoading,
    dbLoaded,
    dbError,
    refreshDatabase,
    currentUser,
    authLoading,
    sessionNotice,
    authPermissions,
    activeTreeId: resolvedTreeId,
    activeTree,
    activeScreen,
    prefill,
    largeText,
    setLargeText,
    theme,
    setTheme,
    toggleTheme,
    soundEnabled,
    setSoundEnabled,
    setActiveTreeId: selectTree,
    navigate,
    clearPrefill,
    login,
    loginAsGuest,
    logout,
    changePassword,
    syncRolePermissions,
    canAccess,
    canWrite,
    treeMembers,
    treeAchievements,
    treeDeaths,
    treeEvents,
    treeReceipts,
    treeExpenses,
    fundSummary,
    soNgayNhacGio,
    dinhMucPhungVieng,
    upsertMemberLocal,
    removeMemberLocal,
    replaceTreeMembersLocal,
    upsertAchievementLocal,
    removeAchievementLocal,
    replaceSettingsLocal,
    replaceTreeFundLocal,
    replaceDeathLocal,
  };

  return <GenealogyContext.Provider value={value}>{children}</GenealogyContext.Provider>;
};

export function useGenealogy() {
  const ctx = useContext(GenealogyContext);
  if (!ctx) throw new Error('useGenealogy must be used within GenealogyProvider');
  return ctx;
}
