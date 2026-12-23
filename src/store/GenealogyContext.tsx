import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { createSeedDatabase } from '../data/seedData';
import type {
  ActionResult,
  CayGiaPha,
  GenealogyDatabase,
  GhiNhanThanhTich,
  KetThuc,
  LoaiCayType,
  PhanLoaiThuChi,
  PhieuChiQuy,
  PhieuThuQuy,
  QuickLinkPrefill,
  ScreenId,
  SuKien,
  TaiKhoan,
  ThanhVien,
} from '../types/models';
import { nextCode, todayIso } from '../utils/format';
import { solarDateForLunarInYear, solarIsoToLunar } from '../utils/lunar';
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

const STORAGE_KEY = 'giaphaviet_db_v2';
const THEME_STORAGE_KEY = 'giaphaviet_theme_v2';
const SOUND_STORAGE_KEY = 'giaphaviet_sound_v1';
const ACTIVE_TREE_KEY = 'giaphaviet_active_tree_v1';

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
  dbError: string | null;
  refreshDatabase: () => Promise<void>;
  currentUser: TaiKhoan | null;
  authLoading: boolean;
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
  isAdmin: boolean;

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

  // Domain Operations (QĐ1–QĐ11)
  admitMember: (input: {
    maCayGiaPha: string;
    maThanhVienCu: string | null;
    maLoaiQuanHe: string | null;
    maChaMeConLai: string | null;
    ngayPhatSinh: string;
    hoTen: string;
    gioiTinh: 'Nam' | 'Nữ';
    ngayGioSinh: string;
    maQueQuan: string;
    maNgheNghiep: string;
    diaChi: string;
  }) => ActionResult<ThanhVien>;

  upsertMemberLocal: (member: ThanhVien) => void;
  removeMemberLocal: (maThanhVien: string) => void;
  replaceTreeMembersLocal: (treeId: string, members: ThanhVien[]) => void;
  replaceTreeAchievementsLocal: (treeId: string, members: ThanhVien[], achievements: GhiNhanThanhTich[], types: GenealogyDatabase['loaiThanhTich']) => void;
  replaceSettingsLocal: (settings: Pick<GenealogyDatabase, 'loaiQuanHe' | 'queQuan' | 'ngheNghiep' | 'loaiThanhTich' | 'nguyenNhanMat' | 'diaDiemMaiTang' | 'mocTuoiMungTho' | 'loaiThuChi' | 'thamSo'>) => void;
  replaceTreeFundLocal: (treeId: string, receipts: PhieuThuQuy[], expenses: PhieuChiQuy[]) => void;

  addAchievement: (input: {
    maThanhVien: string;
    maLoaiThanhTich: string;
    ngayPhatSinh: string;
    noiDungThanhTich: string;
  }) => ActionResult<GhiNhanThanhTich>;
  deleteAchievement: (maGhiNhan: string) => ActionResult;

  recordDeath: (input: {
    maThanhVien: string;
    ngayGioMat: string;
    maNguyenNhan: string;
    maDiaDiem: string;
    maNguoiChuTri?: string;
    diaDiemCung?: string;
  }) => ActionResult<{ ketThuc: KetThuc; suKien: SuKien }>;

  // Events (BM7, QĐ7)
  addEvent: (input: Omit<SuKien, 'maSuKien'>) => ActionResult<SuKien>;
  updateEventHost: (maSuKien: string, maNguoiChuTri: string, diaDiem: string, ghiChu: string) => ActionResult;
  deleteEvent: (maSuKien: string) => ActionResult;
  scanLongevityEvents: (year: number) => ActionResult<number>;

  // Fund (BM8.1, BM8.2, QĐ8)
  addReceipt: (input: {
    maThanhVienDong: string;
    maLoaiThuChi: string;
    ngayThu: string;
    soTienThu: number;
    maThuQuy: string;
    ghiChu: string;
  }) => ActionResult<PhieuThuQuy>;
  addExpense: (input: {
    maThanhVienNhan: string;
    maLoaiThuChi: string;
    ngayChi: string;
    soTienChi: number;
    maThuQuy: string;
    ghiChu: string;
  }) => ActionResult<PhieuChiQuy>;

  // Dynamic Rules (QĐ6)
  upsertCatalogItem: (catalog: CatalogKey, item: Record<string, unknown>) => ActionResult;
  deleteCatalogItem: (catalog: CatalogKey, id: string) => ActionResult;
  updateThamSo: (tenThamSo: 'SoNgayNhacGioTruoc' | 'DinhMucPhungVieng', giaTri: number) => ActionResult;

  // Multi-tree (BM10)
  saveTree: (input: {
    maCayGiaPha?: string;
    tenCayGiaPha: string;
    loaiCay: LoaiCayType;
    moTaLoiBat: string;
  }) => ActionResult<CayGiaPha>;

  deleteTree: (maCayGiaPha: string) => ActionResult;
  exportTreeJson: (maCayGiaPha: string) => string;
  // Accounts & RBAC (BM11, QĐ11)
  saveAccount: (input: {
    tenDangNhap: string;
    matKhauHash: string;
    maThanhVien: string | null;
    maNhomQuyen: string;
    trangThai: 'Kích hoạt' | 'Khóa';
    hoTenHienThi?: string;
    isEdit?: boolean;
  }) => ActionResult<TaiKhoan>;
  togglePermission: (maNhomQuyen: string, maChucNang: ScreenId) => ActionResult;
  exportBackupJson: () => string;
  importBackupJson: (jsonText: string) => ActionResult;
  resetDemoData: () => void;
}

const GenealogyContext = createContext<GenealogyContextValue | null>(null);

function loadInitialDb(): GenealogyDatabase {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as GenealogyDatabase;
      if (parsed && Array.isArray(parsed.cayGiaPha) && Array.isArray(parsed.thanhVien)) {
        return parsed;
      }
    }
  } catch {
    // Fallback to seed
  }
  return createSeedDatabase();
}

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
  const [db, setDb] = useState<GenealogyDatabase>(loadInitialDb);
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
  const [activeScreen, setActiveScreen] = useState<ScreenId>('dashboard');
  const [prefill, setPrefill] = useState<QuickLinkPrefill | null>(null);
  const [largeText, setLargeText] = useState<boolean>(false);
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

  useEffect(() => {
    try {
      const sanitized: GenealogyDatabase = {
        ...db,
        taiKhoan: db.taiKhoan.map((t) => ({ ...t, matKhauHash: '' })),
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(sanitized));
    } catch {
      // ignore quota errors
    }
  }, [db]);

  useEffect(() => {
    document.documentElement.classList.toggle('text-elderly', largeText);
  }, [largeText]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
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

  const selectTree = (id: string) => {
    setActiveTreeId(id);
    setPrefill(null);   // bỏ dữ liệu điền sẵn của cây cũ
  };

  const refreshDatabase = useCallback(async () => {
    if (!getAuthToken()) return;
    setDbLoading(true);
    setDbError(null);
    const res = await fetchBootstrapApi();
    if (res.aborted) {
      setDbLoading(false);
      return;
    }
    if (res.ok && res.data?.database) {
      const nextDb = res.data.database;
      setDb(nextDb);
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

  const logout = () => {
    clearAuthToken();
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
    setActiveScreen('dashboard');
    setPrefill(null);
  };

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
      logout();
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
      } else if (res.status === 401 || res.status === 403) {
        logout();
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

  const isAdmin = currentUser?.maNhomQuyen === 'NQ_ADMIN';

  const navigate = (screen: ScreenId, nextPrefill?: QuickLinkPrefill) => {
    if (!canAccess(screen)) return;
    playWoodClick();
    setPrefill(nextPrefill ?? null);
    setActiveScreen(screen);
  };

  const clearPrefill = () => setPrefill(null);

  const applyAuthenticatedSession = (
    token: string,
    account: ApiAccount,
    permissions: ScreenId[],
    remember: boolean
  ): TaiKhoan => {
    const safeUser = toSafeUser(account);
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
    setActiveScreen(permissions.includes('dashboard') ? 'dashboard' : (permissions[0] ?? 'dashboard'));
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
    return { ok: res.ok, message: res.message };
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

  // Tiếp nhận thành viên mới
  const admitMember: GenealogyContextValue['admitMember'] = (input) => {
    if (!input.hoTen.trim()) {
      return { ok: false, message: 'Vui lòng nhập Họ và tên thành viên.' };
    }
    const treeExists = db.cayGiaPha.some((c) => c.maCayGiaPha === input.maCayGiaPha);
    if (!treeExists) {
      return { ok: false, message: 'Cây gia phả được chọn không tồn tại.' };
    }
    const now = new Date();
    const dob = new Date(input.ngayGioSinh);
    const eventDate = new Date(input.ngayPhatSinh);
    if (Number.isNaN(dob.getTime()) || dob > now) {
      return { ok: false, message: 'Ngày giờ sinh không hợp lệ hoặc lớn hơn thời điểm hiện tại.' };
    }
    if (Number.isNaN(eventDate.getTime()) || eventDate > now) {
      return { ok: false, message: 'Ngày phát sinh quan hệ không được lớn hơn ngày hiện tại.' };
    }

    const membersInSelectedTree = db.thanhVien.filter((m) => m.maCayGiaPha === input.maCayGiaPha);
    let doi = 1;
    let maCha: string | null = null;
    let maMe: string | null = null;

    if (membersInSelectedTree.length > 0) {
      if (!input.maThanhVienCu || !input.maLoaiQuanHe) {
        return {
          ok: false,
          message: 'Cây gia phả đã có Thủy tổ. Vui lòng chọn Thành viên cũ và Loại quan hệ.',
        };
      }
      const oldMember = membersInSelectedTree.find((m) => m.maThanhVien === input.maThanhVienCu);
      if (!oldMember) {
        return { ok: false, message: 'Thành viên cũ phải thuộc cùng cây gia phả đang chọn.' };
      }

      const relObj = db.loaiQuanHe.find((r) => r.maLoaiQuanHe === input.maLoaiQuanHe);
      const isChild =
        input.maLoaiQuanHe === 'LQH01' || relObj?.tenLoaiQuanHe.toLowerCase().includes('con');

      if (isChild) {
        const oldDob = new Date(oldMember.ngayGioSinh);
        if (dob <= oldDob) {
          return {
            ok: false,
            message: `Ngày sinh không hợp lệ: Ngày sinh của con phải lớn hơn ngày sinh của ${oldMember.hoTen}.`,
          };
        }
        doi = oldMember.doi + 1;
        if (oldMember.gioiTinh === 'Nam') {
          maCha = oldMember.maThanhVien;
          maMe = input.maChaMeConLai || null;
        } else {
          maMe = oldMember.maThanhVien;
          maCha = input.maChaMeConLai || null;
        }
        if (input.maChaMeConLai) {
          const otherP = membersInSelectedTree.find((m) => m.maThanhVien === input.maChaMeConLai);
          if (otherP && dob <= new Date(otherP.ngayGioSinh)) {
            return {
              ok: false,
              message: `Ngày sinh không hợp lệ: Ngày sinh của con phải lớn hơn ngày sinh của ${otherP.hoTen}.`,
            };
          }
        }
      } else {
        if (eventDate < dob || eventDate < new Date(oldMember.ngayGioSinh)) {
          return {
            ok: false,
            message: 'Ngày kết hôn phải lớn hơn ngày sinh của cả hai vợ chồng.',
          };
        }
        doi = oldMember.doi;
      }
    }

    const newMember: ThanhVien = {
      maThanhVien: nextCode(
        'TV',
        db.thanhVien.map((m) => m.maThanhVien)
      ),
      maCayGiaPha: input.maCayGiaPha,
      maThanhVienCu: membersInSelectedTree.length === 0 ? null : input.maThanhVienCu,
      maLoaiQuanHe: membersInSelectedTree.length === 0 ? null : input.maLoaiQuanHe,
      maCha,
      maMe,
      ngayPhatSinh: input.ngayPhatSinh,
      hoTen: input.hoTen.trim(),
      gioiTinh: input.gioiTinh,
      ngayGioSinh: input.ngayGioSinh,
      maQueQuan: input.maQueQuan,
      maNgheNghiep: input.maNgheNghiep,
      diaChi: input.diaChi.trim(),
      doi,
      trangThai: 'Còn sống',
    };

    setDb((prev) => ({ ...prev, thanhVien: [...prev.thanhVien, newMember] }));
    return {
      ok: true,
      message: `Đã tiếp nhận ${newMember.hoTen} (${newMember.maThanhVien} – Đời ${newMember.doi}) vào phả hệ.`,
      data: newMember,
    };
  };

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
  const replaceTreeAchievementsLocal: GenealogyContextValue['replaceTreeAchievementsLocal'] = (treeId, members, achievements, types) => setDb((prev) => { const ids = new Set([...prev.thanhVien.filter((m) => m.maCayGiaPha === treeId), ...members].map((m) => m.maThanhVien)); return { ...prev, thanhVien: [...prev.thanhVien.filter((m) => m.maCayGiaPha !== treeId), ...members], ghiNhanThanhTich: [...prev.ghiNhanThanhTich.filter((a) => !ids.has(a.maThanhVien)), ...achievements], loaiThanhTich: types }; });
  const replaceSettingsLocal: GenealogyContextValue['replaceSettingsLocal'] = settings => setDb(prev => ({ ...prev, ...settings }));
  const replaceTreeFundLocal: GenealogyContextValue['replaceTreeFundLocal'] = (treeId, receipts, expenses) => setDb(prev => ({ ...prev, phieuThuQuy: [...prev.phieuThuQuy.filter(r => r.maCayGiaPha !== treeId), ...receipts], phieuChiQuy: [...prev.phieuChiQuy.filter(r => r.maCayGiaPha !== treeId), ...expenses] }));

  // Ghi nhận thành tích
  const addAchievement: GenealogyContextValue['addAchievement'] = (input) => {
    const member = db.thanhVien.find((m) => m.maThanhVien === input.maThanhVien);
    if (!member) return { ok: false, message: 'Không tìm thấy thành viên.' };
    const dateVal = new Date(input.ngayPhatSinh);
    const dob = new Date(member.ngayGioSinh.slice(0, 10));
    const now = new Date();
    if (Number.isNaN(dateVal.getTime()) || dateVal < dob || dateVal > now) {
      return {
        ok: false,
        message: 'Ngày phát sinh thành tích phải từ ngày sinh của thành viên đến ngày hiện tại.',
      };
    }
    const item: GhiNhanThanhTich = {
      maGhiNhan: nextCode(
        'TT',
        db.ghiNhanThanhTich.map((g) => g.maGhiNhan)
      ),
      maThanhVien: input.maThanhVien,
      maLoaiThanhTich: input.maLoaiThanhTich,
      ngayPhatSinh: input.ngayPhatSinh,
      noiDungThanhTich: input.noiDungThanhTich.trim(),
    };
    setDb((prev) => ({ ...prev, ghiNhanThanhTich: [item, ...prev.ghiNhanThanhTich] }));
    return { ok: true, message: `Đã ghi nhận thành tích ${item.maGhiNhan} cho ${member.hoTen}.`, data: item };
  };

  const deleteAchievement = (maGhiNhan: string): ActionResult => {
    setDb((prev) => ({
      ...prev,
      ghiNhanThanhTich: prev.ghiNhanThanhTich.filter((g) => g.maGhiNhan !== maGhiNhan),
    }));
    return { ok: true, message: `Đã xóa bản ghi thành tích ${maGhiNhan}.` };
  };

  // Ghi nhận kết thúc (qua đời) và khởi tạo lịch giỗ
  const recordDeath: GenealogyContextValue['recordDeath'] = (input) => {
    const member = db.thanhVien.find((m) => m.maThanhVien === input.maThanhVien);
    if (!member) return { ok: false, message: 'Không tìm thấy thành viên.' };
    if (member.trangThai === 'Đã mất' || db.ketThuc.some((k) => k.maThanhVien === member.maThanhVien)) {
      return { ok: false, message: 'Thành viên này đã có hồ sơ ghi nhận kết thúc trước đó.' };
    }
    const deathDt = new Date(input.ngayGioMat);
    const dob = new Date(member.ngayGioSinh);
    const now = new Date();
    if (Number.isNaN(deathDt.getTime()) || deathDt < dob || deathDt > now) {
      return {
        ok: false,
        message: 'Ngày giờ mất phải lớn hơn hoặc bằng ngày giờ sinh và không vượt quá thời điểm hiện tại.',
      };
    }

    const lunar = solarIsoToLunar(input.ngayGioMat);
    const lunarDay = lunar?.day ?? 1;
    const lunarMonth = lunar?.month ?? 1;
    const currentYear = new Date().getFullYear();

    const newKetThuc: KetThuc = {
      maKetThuc: nextCode(
        'KT',
        db.ketThuc.map((k) => k.maKetThuc)
      ),
      maThanhVien: member.maThanhVien,
      ngayGioMat: input.ngayGioMat,
      maNguyenNhan: input.maNguyenNhan,
      maDiaDiem: input.maDiaDiem,
    };

    const livingInTree = db.thanhVien.filter(
      (m) => m.maCayGiaPha === member.maCayGiaPha && m.trangThai === 'Còn sống' && m.maThanhVien !== member.maThanhVien
    );
    const defaultHost = input.maNguoiChuTri || livingInTree[0]?.maThanhVien || member.maThanhVien;

    const newGioEvent: SuKien = {
      maSuKien: nextCode(
        'SK',
        db.suKien.map((s) => s.maSuKien)
      ),
      maCayGiaPha: member.maCayGiaPha,
      maNhanVatChinh: member.maThanhVien,
      maNguoiChuTri: defaultHost,
      maKetThuc: newKetThuc.maKetThuc,
      maMocTuoi: null,
      tenSuKien: `Lễ giỗ ${member.hoTen}`,
      loaiSuKien: 'Giỗ',
      ngayDienRa: solarDateForLunarInYear(lunarDay, lunarMonth, currentYear),
      ngayAmLich: lunarDay,
      thangAmLich: lunarMonth,
      diaDiem: input.diaDiemCung?.trim() || 'Từ đường dòng họ',
      ghiChu: `Tạo tự động từ hồ sơ kết thúc ${newKetThuc.maKetThuc} (Ngày giỗ ${lunarDay}/${lunarMonth} ÂL)`,
    };

    setDb((prev) => ({
      ...prev,
      ketThuc: [newKetThuc, ...prev.ketThuc],
      thanhVien: prev.thanhVien.map((m) =>
        m.maThanhVien === member.maThanhVien ? { ...m, trangThai: 'Đã mất' } : m
      ),
      suKien: [newGioEvent, ...prev.suKien],
    }));

    return {
      ok: true,
      message: `Đã lưu kết thúc ${newKetThuc.maKetThuc}, cập nhật trạng thái "Đã mất" và tự động khởi tạo lịch giỗ ${lunarDay}/${lunarMonth} ÂL.`,
      data: { ketThuc: newKetThuc, suKien: newGioEvent },
    };
  };

  // Sự kiện & Mừng thọ
  const addEvent: GenealogyContextValue['addEvent'] = (input) => {
    if (!input.tenSuKien.trim()) return { ok: false, message: 'Vui lòng nhập tên sự kiện.' };
    const mainM = db.thanhVien.find((m) => m.maThanhVien === input.maNhanVatChinh);
    const hostM = db.thanhVien.find((m) => m.maThanhVien === input.maNguoiChuTri);
    if (!mainM || !hostM || mainM.maCayGiaPha !== input.maCayGiaPha || hostM.maCayGiaPha !== input.maCayGiaPha) {
      return {
        ok: false,
        message: 'Nhân vật chính và Người chủ trì phải thuộc cùng một cây gia phả.',
      };
    }
    const lunar = solarIsoToLunar(input.ngayDienRa);
    const newEv: SuKien = {
      ...input,
      maSuKien: nextCode(
        'SK',
        db.suKien.map((s) => s.maSuKien)
      ),
      ngayAmLich: input.ngayAmLich ?? lunar?.day ?? null,
      thangAmLich: input.thangAmLich ?? lunar?.month ?? null,
    };
    setDb((prev) => ({ ...prev, suKien: [newEv, ...prev.suKien] }));
    return { ok: true, message: `Đã thêm sự kiện "${newEv.tenSuKien}" vào lịch dòng họ.`, data: newEv };
  };

  const updateEventHost: GenealogyContextValue['updateEventHost'] = (
    maSuKien,
    maNguoiChuTri,
    diaDiem,
    ghiChu
  ) => {
    setDb((prev) => ({
      ...prev,
      suKien: prev.suKien.map((s) =>
        s.maSuKien === maSuKien ? { ...s, maNguoiChuTri, diaDiem, ghiChu } : s
      ),
    }));
    return { ok: true, message: 'Đã cập nhật phân công người chủ trì và địa điểm tổ chức.' };
  };

  const deleteEvent = (maSuKien: string): ActionResult => {
    const ev = db.suKien.find((s) => s.maSuKien === maSuKien);
    if (ev?.maKetThuc) {
      return {
        ok: false,
        message: 'Sự kiện Giỗ gắn liền với hồ sơ kết thúc không thể xóa trực tiếp; bạn chỉ có thể cập nhật người chủ trì.',
      };
    }
    setDb((prev) => ({ ...prev, suKien: prev.suKien.filter((s) => s.maSuKien !== maSuKien) }));
    return { ok: true, message: 'Đã xóa sự kiện khỏi lịch dòng họ.' };
  };

  const scanLongevityEvents = (year: number): ActionResult<number> => {
    const living = treeMembers.filter((m) => m.trangThai === 'Còn sống');
    const milestones = db.mocTuoiMungTho;
    const defaultHost = living[0]?.maThanhVien ?? '';
    const existingKeys = new Set(
      db.suKien
        .filter((s) => s.maCayGiaPha === resolvedTreeId && s.loaiSuKien === 'Mừng thọ')
        .map((s) => `${s.maNhanVatChinh}_${s.maMocTuoi}_${s.ngayDienRa.slice(0, 4)}`)
    );

    const newEvents: SuKien[] = [];
    const existingIds = db.suKien.map((s) => s.maSuKien);

    for (const m of living) {
      const birthYear = Number(m.ngayGioSinh.slice(0, 4));
      const age = year - birthYear;
      const hit = milestones.find((mt) => mt.tuoiMungTho === age);
      if (!hit) continue;
      const key = `${m.maThanhVien}_${hit.maMocTuoi}_${year}`;
      if (existingKeys.has(key)) continue;

      const childHost =
        living.find((c) => c.maCha === m.maThanhVien || c.maMe === m.maThanhVien)?.maThanhVien ||
        defaultHost;
      const mung4TetSolar = solarDateForLunarInYear(4, 1, year);
      const id = nextCode('SK', [...existingIds, ...newEvents.map((e) => e.maSuKien)]);

      newEvents.push({
        maSuKien: id,
        maCayGiaPha: resolvedTreeId,
        maNhanVatChinh: m.maThanhVien,
        maNguoiChuTri: childHost,
        maKetThuc: null,
        maMocTuoi: hit.maMocTuoi,
        tenSuKien: `Lễ Mừng ${hit.danhHieuMungTho} (${age} tuổi) – ${m.hoTen}`,
        loaiSuKien: 'Mừng thọ',
        ngayDienRa: mung4TetSolar,
        ngayAmLich: 4,
        thangAmLich: 1,
        diaDiem: 'Từ đường dòng họ',
        ghiChu: `Tự động rà soát đầu xuân năm ${year} theo mốc ${age} tuổi`,
      });
    }

    if (newEvents.length === 0) {
      return {
        ok: true,
        message: `Đã rà soát năm ${year}: tất cả các cụ chạm mốc tuổi mừng thọ đều đã có trong danh sách.`,
        data: 0,
      };
    }

    setDb((prev) => ({ ...prev, suKien: [...newEvents, ...prev.suKien] }));
    return {
      ok: true,
      message: `Đã phát hiện và khởi tạo tự động ${newEvents.length} sự kiện Mừng thọ cho năm ${year}.`,
      data: newEvents.length,
    };
  };

  // Thu chi quỹ dòng họ
  const addReceipt: GenealogyContextValue['addReceipt'] = (input) => {
    if (input.soTienThu <= 0) {
      return { ok: false, message: 'Số tiền thu phải lớn hơn 0 VND.' };
    }
    if (input.ngayThu > todayIso()) {
      return { ok: false, message: 'Ngày lập phiếu thu không được lớn hơn ngày hiện tại.' };
    }
    const item: PhieuThuQuy = {
      maPhieuThu: nextCode(
        'PT',
        db.phieuThuQuy.map((p) => p.maPhieuThu)
      ),
      maCayGiaPha: resolvedTreeId,
      ...input,
    };
    setDb((prev) => ({ ...prev, phieuThuQuy: [item, ...prev.phieuThuQuy] }));
    return { ok: true, message: `Đã lập Phiếu thu ${item.maPhieuThu} thành công.`, data: item };
  };

  const addExpense: GenealogyContextValue['addExpense'] = (input) => {
    if (input.soTienChi <= 0) {
      return { ok: false, message: 'Số tiền chi phải lớn hơn 0 VND.' };
    }
    if (input.ngayChi > todayIso()) {
      return { ok: false, message: 'Ngày lập phiếu chi không được lớn hơn ngày hiện tại.' };
    }
    if (input.soTienChi > fundSummary.balance) {
      return {
        ok: false,
        message: `Không thể xuất chi: Số tiền chi (${new Intl.NumberFormat('vi-VN').format(
          input.soTienChi
        )} ₫) vượt quá số dư quỹ hiện tại (${new Intl.NumberFormat('vi-VN').format(
          fundSummary.balance
        )} ₫).`,
      };
    }
    const item: PhieuChiQuy = {
      maPhieuChi: nextCode(
        'PC',
        db.phieuChiQuy.map((p) => p.maPhieuChi)
      ),
      maCayGiaPha: resolvedTreeId,
      ...input,
    };
    setDb((prev) => ({ ...prev, phieuChiQuy: [item, ...prev.phieuChiQuy] }));
    return { ok: true, message: `Đã lập Phiếu chi ${item.maPhieuChi} và khấu trừ tồn quỹ.`, data: item };
  };

  // YC6: Thay đổi quy định (QĐ6)
  const upsertCatalogItem: GenealogyContextValue['upsertCatalogItem'] = (catalog, item) => {
    const idMap: Record<CatalogKey, { pk: string; prefix: string; nameField: string }> = {
      loaiQuanHe: { pk: 'maLoaiQuanHe', prefix: 'LQH', nameField: 'tenLoaiQuanHe' },
      queQuan: { pk: 'maQueQuan', prefix: 'QQ', nameField: 'tenQueQuan' },
      ngheNghiep: { pk: 'maNgheNghiep', prefix: 'NN', nameField: 'tenNgheNghiep' },
      loaiThanhTich: { pk: 'maLoaiThanhTich', prefix: 'LTT', nameField: 'tenLoaiThanhTich' },
      nguyenNhanMat: { pk: 'maNguyenNhan', prefix: 'NNM', nameField: 'tenNguyenNhan' },
      diaDiemMaiTang: { pk: 'maDiaDiem', prefix: 'DD', nameField: 'tenDiaDiem' },
      mocTuoiMungTho: { pk: 'maMocTuoi', prefix: 'MT', nameField: 'danhHieuMungTho' },
      loaiThuChi: { pk: 'maLoaiThuChi', prefix: 'LTC', nameField: 'tenLoaiThuChi' },
    };

    const meta = idMap[catalog];
    const nameVal = String(item[meta.nameField] ?? '').trim();
    if (!nameVal) return { ok: false, message: 'Tên giá trị danh mục không được để trống.' };

    const list = db[catalog] as unknown as Record<string, unknown>[];
    const incomingId = String(item[meta.pk] ?? '').trim();
    const isEdit = incomingId && list.some((row) => row[meta.pk] === incomingId);

    // Uniqueness check
    const duplicate = list.some(
      (row) =>
        String(row[meta.nameField]).toLowerCase() === nameVal.toLowerCase() &&
        row[meta.pk] !== incomingId
    );
    if (duplicate) {
      return { ok: false, message: `Giá trị "${nameVal}" đã tồn tại trong danh mục.` };
    }

    if (catalog === 'mocTuoiMungTho') {
      const age = Number(item.tuoiMungTho);
      if (!age || age <= 0) return { ok: false, message: 'Mốc tuổi mừng thọ phải là số nguyên dương.' };
      const dupAge = db.mocTuoiMungTho.some(
        (m) => m.tuoiMungTho === age && m.maMocTuoi !== incomingId
      );
      if (dupAge) return { ok: false, message: `Mốc tuổi ${age} đã tồn tại.` };
    }

    const finalId = isEdit
      ? incomingId
      : incomingId || nextCode(meta.prefix, list.map((r) => String(r[meta.pk])), 2);

    const nextRow: Record<string, unknown> = {
      ...item,
      [meta.pk]: finalId,
      [meta.nameField]: nameVal,
    };

    if (catalog === 'loaiThuChi') {
      nextRow.phanLoai = (item.phanLoai as PhanLoaiThuChi) || 'Thu';
    }

    setDb((prev) => {
      const currentList = prev[catalog] as unknown as Record<string, unknown>[];
      const updated = isEdit
        ? currentList.map((r) => (r[meta.pk] === finalId ? nextRow : r))
        : [...currentList, nextRow];
      return { ...prev, [catalog]: updated };
    });

    return {
      ok: true,
      message: isEdit
        ? `Đã cập nhật mục "${nameVal}" (${finalId}) và áp dụng ngay trên toàn hệ thống.`
        : `Đã thêm mới "${nameVal}" (${finalId}) vào danh mục.`,
    };
  };

  const deleteCatalogItem: GenealogyContextValue['deleteCatalogItem'] = (catalog, id) => {
    let inUse = false;
    if (catalog === 'loaiQuanHe') inUse = db.thanhVien.some((m) => m.maLoaiQuanHe === id);
    if (catalog === 'queQuan') inUse = db.thanhVien.some((m) => m.maQueQuan === id);
    if (catalog === 'ngheNghiep') inUse = db.thanhVien.some((m) => m.maNgheNghiep === id);
    if (catalog === 'loaiThanhTich') inUse = db.ghiNhanThanhTich.some((g) => g.maLoaiThanhTich === id);
    if (catalog === 'nguyenNhanMat') inUse = db.ketThuc.some((k) => k.maNguyenNhan === id);
    if (catalog === 'diaDiemMaiTang') inUse = db.ketThuc.some((k) => k.maDiaDiem === id);
    if (catalog === 'mocTuoiMungTho') inUse = db.suKien.some((s) => s.maMocTuoi === id);
    if (catalog === 'loaiThuChi')
      inUse =
        db.phieuThuQuy.some((p) => p.maLoaiThuChi === id) ||
        db.phieuChiQuy.some((p) => p.maLoaiThuChi === id);

    if (inUse) {
      return {
        ok: false,
        message:
          'Không thể xóa mục danh mục đang được sử dụng trong hồ sơ hiện hành. Bạn vẫn có thể chỉnh sửa tên hiển thị.',
      };
    }

    const pkField: Record<CatalogKey, string> = {
      loaiQuanHe: 'maLoaiQuanHe',
      queQuan: 'maQueQuan',
      ngheNghiep: 'maNgheNghiep',
      loaiThanhTich: 'maLoaiThanhTich',
      nguyenNhanMat: 'maNguyenNhan',
      diaDiemMaiTang: 'maDiaDiem',
      mocTuoiMungTho: 'maMocTuoi',
      loaiThuChi: 'maLoaiThuChi',
    };

    setDb((prev) => ({
      ...prev,
      [catalog]: (prev[catalog] as unknown as Record<string, unknown>[]).filter(
        (r) => r[pkField[catalog]] !== id
      ),
    }));
    return { ok: true, message: `Đã xóa mục ${id} khỏi danh mục.` };
  };

  const updateThamSo: GenealogyContextValue['updateThamSo'] = (tenThamSo, giaTri) => {
    if (Number.isNaN(giaTri) || giaTri < 0) {
      return { ok: false, message: 'Giá trị tham số không hợp lệ.' };
    }
    if (tenThamSo === 'SoNgayNhacGioTruoc' && (giaTri < 1 || giaTri > 90)) {
      return { ok: false, message: 'Số ngày nhắc giỗ trước phải nằm trong khoảng 1 đến 90 ngày.' };
    }
    setDb((prev) => ({
      ...prev,
      thamSo: prev.thamSo.map((t) => (t.tenThamSo === tenThamSo ? { ...t, giaTri } : t)),
    }));
    return { ok: true, message: 'Đã cập nhật tham số hệ thống thành công.' };
  };

  // YC10: Quản lý đa phả hệ (BM10)
  const saveTree: GenealogyContextValue['saveTree'] = (input) => {
    if (!input.tenCayGiaPha.trim()) {
      return { ok: false, message: 'Tên cây gia phả không được để trống.' };
    }
    if (input.maCayGiaPha) {
      const existing = db.cayGiaPha.find((c) => c.maCayGiaPha === input.maCayGiaPha);
      if (existing) {
        const updated: CayGiaPha = {
          ...existing,
          tenCayGiaPha: input.tenCayGiaPha.trim(),
          loaiCay: input.loaiCay,
          moTaLoiBat: input.moTaLoiBat.trim(),
        };
        setDb((prev) => ({
          ...prev,
          cayGiaPha: prev.cayGiaPha.map((c) => (c.maCayGiaPha === updated.maCayGiaPha ? updated : c)),
        }));
        return { ok: true, message: `Đã cập nhật thông tin phả hệ "${updated.tenCayGiaPha}".`, data: updated };
      }
    }
    const created: CayGiaPha = {
      maCayGiaPha: nextCode(
        'CGP',
        db.cayGiaPha.map((c) => c.maCayGiaPha),
        2
      ),
      tenCayGiaPha: input.tenCayGiaPha.trim(),
      loaiCay: input.loaiCay,
      nguoiTao: currentUser?.tenDangNhap ?? 'admin',
      ngayTao: todayIso(),
      moTaLoiBat: input.moTaLoiBat.trim(),
    };
    setDb((prev) => ({ ...prev, cayGiaPha: [...prev.cayGiaPha, created] }));
    return { ok: true, message: `Đã khởi tạo cây gia phả "${created.tenCayGiaPha}" (${created.maCayGiaPha}).`, data: created };
  };

  const deleteTree: GenealogyContextValue['deleteTree'] = (maCayGiaPha) => {
    const tree = db.cayGiaPha.find((c) => c.maCayGiaPha === maCayGiaPha);
    if (!tree) return { ok: false, message: 'Cây gia phả không tồn tại.' };
    if (db.cayGiaPha.length <= 1) {
      return { ok: false, message: 'Không thể xóa cây gia phả duy nhất của hệ thống.' };
    }
    const memberIds = new Set(
      db.thanhVien.filter((m) => m.maCayGiaPha === maCayGiaPha).map((m) => m.maThanhVien)
    );
    setDb((prev) => ({
      ...prev,
      cayGiaPha: prev.cayGiaPha.filter((c) => c.maCayGiaPha !== maCayGiaPha),
      thanhVien: prev.thanhVien.filter((m) => m.maCayGiaPha !== maCayGiaPha),
      ghiNhanThanhTich: prev.ghiNhanThanhTich.filter((g) => !memberIds.has(g.maThanhVien)),
      ketThuc: prev.ketThuc.filter((k) => !memberIds.has(k.maThanhVien)),
      suKien: prev.suKien.filter((s) => s.maCayGiaPha !== maCayGiaPha),
      phieuThuQuy: prev.phieuThuQuy.filter((p) => p.maCayGiaPha !== maCayGiaPha),
      phieuChiQuy: prev.phieuChiQuy.filter((p) => p.maCayGiaPha !== maCayGiaPha),
      baoCaoTangGiam: prev.baoCaoTangGiam.filter((b) => b.maCayGiaPha !== maCayGiaPha),
      baoCaoThanhTich: prev.baoCaoThanhTich.filter((b) => b.maCayGiaPha !== maCayGiaPha),
      taiKhoan: prev.taiKhoan.map((t) =>
        t.maThanhVien && memberIds.has(t.maThanhVien) ? { ...t, maThanhVien: null } : t
      ),
    }));
    return {
      ok: true,
      message: `Đã xóa cây gia phả "${tree.tenCayGiaPha}" (${maCayGiaPha}) cùng ${memberIds.size} thành viên.`,
    };
  };

  const exportTreeJson = (maCayGiaPha: string): string => {
    const memberIds = new Set(
      db.thanhVien.filter((m) => m.maCayGiaPha === maCayGiaPha).map((m) => m.maThanhVien)
    );
    return JSON.stringify(
      {
        schemaVersion: 'giaphaviet-tree-v1',
        exportedAt: new Date().toISOString(),
        cayGiaPha: db.cayGiaPha.find((c) => c.maCayGiaPha === maCayGiaPha) ?? null,
        thanhVien: db.thanhVien.filter((m) => m.maCayGiaPha === maCayGiaPha),
        ghiNhanThanhTich: db.ghiNhanThanhTich.filter((g) => memberIds.has(g.maThanhVien)),
        ketThuc: db.ketThuc.filter((k) => memberIds.has(k.maThanhVien)),
        suKien: db.suKien.filter((s) => s.maCayGiaPha === maCayGiaPha),
        phieuThuQuy: db.phieuThuQuy.filter((p) => p.maCayGiaPha === maCayGiaPha),
        phieuChiQuy: db.phieuChiQuy.filter((p) => p.maCayGiaPha === maCayGiaPha),
        baoCaoTangGiam: db.baoCaoTangGiam.filter((b) => b.maCayGiaPha === maCayGiaPha),
        baoCaoThanhTich: db.baoCaoThanhTich.filter((b) => b.maCayGiaPha === maCayGiaPha),
      },
      null,
      2
    );
  };

  // YC11: Tài khoản & Phân quyền (BM11, QĐ11)
  const saveAccount: GenealogyContextValue['saveAccount'] = (input) => {
    const cleanUser = input.tenDangNhap.trim();
    if (!cleanUser || /\s/.test(cleanUser)) {
      return { ok: false, message: 'Tên đăng nhập không được để trống và không chứa khoảng trắng.' };
    }
    const exists = db.taiKhoan.find((t) => t.tenDangNhap === cleanUser);
    if (!input.isEdit && exists) {
      return { ok: false, message: `Tên đăng nhập "${cleanUser}" đã tồn tại.` };
    }
    if (!input.isEdit && input.matKhauHash.length < 6) {
      return { ok: false, message: 'Mật khẩu khởi tạo phải có tối thiểu 6 ký tự.' };
    }
    // UNIQUE check on MaThanhVien (QĐ11)
    if (input.maThanhVien) {
      const conflict = db.taiKhoan.find(
        (t) => t.maThanhVien === input.maThanhVien && t.tenDangNhap !== cleanUser
      );
      if (conflict) {
        return {
          ok: false,
          message: `Thành viên ${input.maThanhVien} đã được liên kết với tài khoản "${conflict.tenDangNhap}". Mỗi thành viên chỉ gắn tối đa 1 tài khoản.`,
        };
      }
    }

    const memberName = input.maThanhVien
      ? db.thanhVien.find((m) => m.maThanhVien === input.maThanhVien)?.hoTen
      : undefined;

    const record: TaiKhoan = {
      tenDangNhap: cleanUser,
      matKhauHash: input.matKhauHash || exists?.matKhauHash || '123456',
      maThanhVien: input.maThanhVien,
      maNhomQuyen: input.maNhomQuyen,
      ngayTao: exists?.ngayTao ?? todayIso(),
      trangThai: input.trangThai,
      hoTenHienThi: input.hoTenHienThi?.trim() || memberName || cleanUser,
    };

    setDb((prev) => ({
      ...prev,
      taiKhoan: input.isEdit
        ? prev.taiKhoan.map((t) => (t.tenDangNhap === cleanUser ? record : t))
        : [record, ...prev.taiKhoan],
    }));
    return {
      ok: true,
      message: input.isEdit ? `Đã cập nhật tài khoản "${cleanUser}".` : `Đã tạo tài khoản "${cleanUser}".`,
      data: record,
    };
  };

  const togglePermission = (maNhomQuyen: string, maChucNang: ScreenId): ActionResult => {
    if (maNhomQuyen === 'NQ_ADMIN' && (maChucNang === 'tai-khoan' || maChucNang === 'dashboard')) {
      return {
        ok: false,
        message: 'Không thể thu hồi quyền truy cập Phả đồ hoặc Quản lý phân quyền của Quản trị hệ thống.',
      };
    }
    setDb((prev) => {
      const has = prev.phanQuyen.some(
        (p) => p.maNhomQuyen === maNhomQuyen && p.maChucNang === maChucNang
      );
      return {
        ...prev,
        phanQuyen: has
          ? prev.phanQuyen.filter(
              (p) => !(p.maNhomQuyen === maNhomQuyen && p.maChucNang === maChucNang)
            )
          : [...prev.phanQuyen, { maNhomQuyen, maChucNang }],
      };
    });
    return { ok: true, message: 'Đã cập nhật ma trận phân quyền thành công.' };
  };

  const exportBackupJson = (): string => {
    return JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        schemaVersion: 'giaphaviet-v1',
        database: db,
      },
      null,
      2
    );
  };

  const importBackupJson = (jsonText: string): ActionResult => {
    try {
      const parsed = JSON.parse(jsonText);
      const nextDb: GenealogyDatabase = parsed.database ?? parsed;
      if (!Array.isArray(nextDb.cayGiaPha) || !Array.isArray(nextDb.thanhVien)) {
        return { ok: false, message: 'Tệp sao lưu không đúng định dạng dữ liệu Gia Phả Việt.' };
      }
      setDb(nextDb);
      if (nextDb.cayGiaPha[0]) setActiveTreeId(nextDb.cayGiaPha[0].maCayGiaPha);
      return { ok: true, message: 'Đã phục hồi toàn vẹn dữ liệu gia phả từ tệp sao lưu.' };
    } catch {
      return { ok: false, message: 'Không thể đọc tệp JSON sao lưu. Vui lòng kiểm tra lại.' };
    }
  };

  const resetDemoData = () => {
    const fresh = createSeedDatabase();
    setDb(fresh);
    setActiveTreeId('CGP01');
  };

  const value: GenealogyContextValue = {
    db,
    dbLoading,
    dbError,
    refreshDatabase,
    currentUser,
    authLoading,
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
    isAdmin,
    treeMembers,
    treeAchievements,
    treeDeaths,
    treeEvents,
    treeReceipts,
    treeExpenses,
    fundSummary,
    soNgayNhacGio,
    dinhMucPhungVieng,
    admitMember,
    upsertMemberLocal,
    removeMemberLocal,
    replaceTreeMembersLocal,
    replaceTreeAchievementsLocal,
    replaceSettingsLocal,
    replaceTreeFundLocal,
    addAchievement,
    deleteAchievement,
    recordDeath,
    addEvent,
    updateEventHost,
    deleteEvent,
    scanLongevityEvents,
    addReceipt,
    addExpense,
    upsertCatalogItem,
    deleteCatalogItem,
    updateThamSo,
    saveTree,
    deleteTree,
    exportTreeJson,
    saveAccount,
    togglePermission,
    exportBackupJson,
    importBackupJson,
    resetDemoData,
  };

  return <GenealogyContext.Provider value={value}>{children}</GenealogyContext.Provider>;
};

export function useGenealogy() {
  const ctx = useContext(GenealogyContext);
  if (!ctx) throw new Error('useGenealogy must be used within GenealogyProvider');
  return ctx;
}
