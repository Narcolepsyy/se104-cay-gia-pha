import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  CalendarHeart,
  Coins,
  Crown,
  Eye,
  EyeOff,
  GitBranch,
  GitCompareArrows,
  KeyRound,
  Lock,
  Moon,
  ScrollText,
  Sun,
  User,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useGenealogy } from '../store/GenealogyContext';
import { HeritageSeal } from '../components/ui/Primitives';
import { AmbientInkCanvas } from '../components/ui/AmbientInkCanvas';
import { BrassCorner } from '../components/ui/HeritageArt';
import { todayIso } from '../utils/format';
import { solarIsoToLunar } from '../utils/lunar';
import { playWoodClick } from '../utils/gameAudio';
import { collectErrors, type FieldErrors } from '../utils/validate';
import { HeritageForm, RequiredMark } from '../components/ui/Field';

const DEMO_PASSWORD = '123456';

const DEMO_ROLES = [
  {
    user: 'admin',
    label: 'Quản trị hệ thống',
    icon: Crown,
    locked: false,
  },
  {
    user: 'thuquy_lan',
    label: 'Thủ quỹ dòng họ',
    icon: Coins,
    locked: false,
  },
  {
    user: 'thanhvien_hung',
    label: 'Thành viên Đời 4',
    icon: ScrollText,
    locked: false,
  },
  {
    user: 'baoquoc_locked',
    label: 'Tài khoản khóa',
    icon: Lock,
    locked: true,
  },
];

const CHAPTERS = [
  {
    numeral: 'I',
    title: 'Phả Đồ',
    icon: GitBranch,
    detail:
      'Vẽ cây gia phả nhiều đời, tự tính đời của từng người và làm nổi nhánh huyết thống khi chọn.',
  },
  {
    numeral: 'II',
    title: 'Lịch Giỗ & Mừng Thọ',
    icon: CalendarHeart,
    detail: 'Tự đổi ngày mất sang âm lịch, nhắc trước ngày giỗ và tìm các cụ đến tuổi mừng thọ.',
  },
  {
    numeral: 'III',
    title: 'Xưng Hô & Quỹ Dòng Họ',
    icon: GitCompareArrows,
    detail:
      'Cho biết hai người gọi nhau thế nào qua tổ tiên chung; ghi thu, chi quỹ và số dư từng ngày.',
  },
];

export const LoginPage: React.FC = () => {
  const { login, loginAsGuest, sessionNotice, theme, toggleTheme, soundEnabled, setSoundEnabled } =
    useGenealogy();
  const isLight = theme === 'light';

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [activeChapter, setActiveChapter] = useState<0 | 1 | 2>(0);
  const [parallax, setParallax] = useState({ x: 0, y: 0 });

  const todayLunarLabel = useMemo(() => {
    const l = solarIsoToLunar(todayIso());
    if (!l) return 'Lịch Âm Việt Nam';
    return `${String(l.day).padStart(2, '0')}/${String(l.month).padStart(2, '0')} ÂL · Năm ${l.year}`;
  }, []);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const nx = (e.clientX / window.innerWidth - 0.5) * 2;
    const ny = (e.clientY / window.innerHeight - 0.5) * 2;
    setParallax({ x: -nx * 10, y: -ny * 6 });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    const problems = collectErrors({
      username: username.trim() ? undefined : 'Vui lòng nhập tên đăng nhập.',
      password: password ? undefined : 'Vui lòng nhập mật khẩu.',
    });
    setFieldErrors(problems);
    setError(null);
    if (Object.keys(problems).length > 0) return;
    setSubmitting(true);
    try {
      const res = await login(username, password, remember);
      if (!res.ok) setError(res.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleGuestLogin = async () => {
    if (submitting) return;
    setError(null);
    setSubmitting(true);
    try {
      const res = await loginAsGuest();
      if (!res.ok) setError(res.message);
    } finally {
      setSubmitting(false);
    }
  };

  const currentChapter = CHAPTERS[activeChapter];

  return (
    <div
      onMouseMove={handleMouseMove}
      className={`relative min-h-screen w-full overflow-x-hidden transition-colors duration-300 ${
        isLight ? 'bg-[#F4EEE1] text-[#1B1714]' : 'bg-[#121415] text-[#F5EFE2]'
      }`}
    >
      {/* ================================================================= */}
      {/* FULL-BLEED CINEMATIC KEY-ART BACKDROP (Day Dawn ↔ Night Lantern)  */}
      {/* ================================================================= */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <img
          key={theme}
          src={isLight ? '/art/login-game-stage-light.jpg' : '/art/login-game-stage.jpg'}
          alt={
            isLight
              ? 'Từ đường cổ đón bình minh bên hồ sen thủy mặc'
              : 'Từ đường cổ ánh đèn lồng bên hồ sen thủy mặc lúc chạng vạng'
          }
          className="h-[106%] w-[106%] max-w-none -left-[3%] -top-[3%] relative object-cover object-[28%_center] lg:object-center transition-transform duration-300 ease-out select-none"
          style={{
            transform: `translate3d(${parallax.x}px, ${parallax.y}px, 0) scale(1.02)`,
          }}
        />
        {isLight ? (
          <>
            <div className="absolute inset-0 bg-gradient-to-b from-[#FAF6EC]/62 via-transparent to-[#F4EEE1]/72" />
            <div className="hidden lg:block absolute inset-0 bg-gradient-to-r from-[#FAF6EC]/25 via-transparent to-[#FAF6EC]/55" />
            <div className="lg:hidden absolute inset-0 bg-gradient-to-b from-[#FAF6EC]/55 via-[#FAF6EC]/45 to-[#F4EEE1]/92" />
          </>
        ) : (
          <>
            <div className="absolute inset-0 bg-gradient-to-b from-[#0E1113]/72 via-transparent to-[#0D0F10]/88" />
            <div className="hidden lg:block absolute inset-0 bg-gradient-to-r from-[#0E1113]/35 via-transparent to-[#0D0B0A]/62" />
            <div className="lg:hidden absolute inset-0 bg-gradient-to-b from-[#0E1113]/45 via-[#0E1113]/55 to-[#12100E]/95" />
          </>
        )}
      </div>

      {/* 60fps Ambient Particles: Golden Lantern Embers (Night) ↔ Blossom Petals & Bamboo (Day) */}
      <AmbientInkCanvas
        theme={isLight ? 'paper' : 'twilight'}
        count={isLight ? 18 : 26}
        className="fixed inset-0 z-[2] h-full w-full"
      />

      {/* Top Ultra-Fine Imperial Silk Hairline */}
      <div className="silk-border-strip fixed left-0 right-0 top-0 z-30 h-[2px]" />

      {/* ================================================================= */}
      {/* FOREGROUND GAME-PORTAL HUD & STAGE                                */}
      {/* ================================================================= */}
      <div className="relative z-10 flex min-h-screen flex-col justify-between">
        {/* TOP CINEMATIC RIBBON HUD */}
        <header
          className={`w-full border-b backdrop-blur-sm transition-colors ${
            isLight ? 'border-[#C9B38B]/60 bg-[#FAF6EC]/78' : 'border-[#E5C682]/15 bg-[#0F1112]/45'
          }`}
        >
          <div className="mx-auto flex max-w-[1380px] items-center justify-between gap-2 px-4 py-3 sm:px-8 lg:px-10">
            <div className="flex items-center gap-3 min-w-0">
              <HeritageSeal labelTop="GIA" labelBottom="PHẢ" size="sm" solid />
              <div className="min-w-0">
                <div
                  className={`font-heritage text-[0.9rem] font-bold tracking-[0.1em] uppercase whitespace-nowrap ${
                    isLight ? 'text-[#1B1714]' : 'text-[#FAF3E3]'
                  }`}
                >
                  Thư Tàng Gia Phả Việt
                </div>
                <div
                  className={`hidden text-2xs uppercase tracking-[0.16em] whitespace-nowrap sm:block ${
                    isLight ? 'text-[#8F6820]' : 'text-[#C9A45C]/85'
                  }`}
                >
                  Nền Tảng Lưu Trữ Phả Hệ Dòng Họ
                </div>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <div
                className={`hidden items-center gap-2 rounded-[2px] border px-3 py-1 text-2xs md:inline-flex ${
                  isLight
                    ? 'border-[#C9B080] bg-[#FFFDF8]/85 text-[#7A5616]'
                    : 'border-[#C9A45C]/30 bg-[#171310]/65 text-[#E8CF96]'
                }`}
              >
                <span className="h-1.5 w-1.5 rounded-full bg-[#E5A93C] shadow-[0_0_8px_#E5A93C]" />
                <span>Hôm nay: {todayLunarLabel}</span>
              </div>

              {/* Day / Night Realm Switcher (Nhật / Nguyệt) */}
              <button
                type="button"
                onClick={toggleTheme}
                aria-label={isLight ? 'Chuyển sang giao diện tối' : 'Chuyển sang giao diện sáng'}
                className={`seal-press inline-flex items-center gap-1.5 rounded-[2px] border px-2.5 py-1 text-2xs font-semibold uppercase tracking-[0.1em] transition ${
                  isLight
                    ? 'border-[#B8985E] bg-[#FFFDF8]/90 text-[#6B4B13] hover:border-[#9B1F24] hover:text-[#9B1F24]'
                    : 'border-[#C9A45C]/35 bg-[#171310]/70 text-[#EED398] hover:border-[#E5C682]'
                }`}
              >
                {isLight ? (
                  <Sun className="h-3.5 w-3.5 text-[#B87C18]" />
                ) : (
                  <Moon className="h-3.5 w-3.5 text-[#E5C682]" />
                )}
                <span className="hidden sm:inline">{isLight ? 'Nền sáng' : 'Nền tối'}</span>
              </button>

              {/* Classical Audio Toggle */}
              <button
                type="button"
                onClick={() => setSoundEnabled(!soundEnabled)}
                title={
                  soundEnabled ? 'Tắt hiệu ứng âm thanh cổ phong' : 'Bật hiệu ứng âm thanh cổ phong'
                }
                aria-label={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
                className={`seal-press inline-flex items-center justify-center rounded-[2px] border p-1.5 transition ${
                  isLight
                    ? 'border-[#C9B080] bg-[#FFFDF8]/90 text-[#5C4E3E] hover:border-[#9B1F24] hover:text-[#9B1F24]'
                    : 'border-[#C9A45C]/30 bg-[#171310]/70 text-[#D9C8AA] hover:border-[#E5C682] hover:text-[#FFF8EB]'
                }`}
              >
                {soundEnabled ? (
                  <Volume2 className="h-3.5 w-3.5" />
                ) : (
                  <VolumeX className="h-3.5 w-3.5 opacity-60" />
                )}
              </button>
            </div>
          </div>
        </header>

        {/* CENTER STAGE: LEFT HERO + RIGHT FLOATING COMMAND GATE */}
        <main className="mx-auto grid w-full max-w-[1380px] flex-1 grid-cols-1 items-center gap-6 px-4 py-5 sm:px-8 lg:grid-cols-12 lg:gap-10 lg:px-10 lg:py-8">
          {/* LEFT CINEMATIC TITLE & INTERACTIVE CHRONICLE TABS (Desktop 7/12) */}
          <section className="hidden lg:col-span-7 lg:flex lg:h-full lg:flex-col lg:justify-between lg:py-4">
            <div className="animate-unfurl max-w-[540px]">
              <div
                className={`inline-flex items-center gap-2.5 text-2xs font-semibold uppercase tracking-[0.26em] ${
                  isLight ? 'text-[#8C641B]' : 'text-[#E5C682]'
                }`}
              >
                <span className="h-1.5 w-1.5 rotate-45 bg-[#B3232A]" />
                <span>Trường Quyển Di Sản Dòng Họ</span>
                <span
                  className={`h-px w-10 bg-gradient-to-r to-transparent ${
                    isLight ? 'from-[#A67C2E]/85' : 'from-[#C9A45C]/80'
                  }`}
                />
              </div>

              <h1
                className={`font-heritage mt-3 text-[48px] font-bold leading-[1.08] tracking-[0.04em] xl:text-[56px] ${
                  isLight ? 'text-[#1B1714]' : 'text-[#FCF7EA]'
                }`}
                style={{
                  textShadow: isLight
                    ? '0 2px 18px rgba(250, 246, 236, 0.95)'
                    : '0 6px 28px rgba(0, 0, 0, 0.65)',
                }}
              >
                GIA PHẢ VIỆT
              </h1>

              <p
                className={`font-heritage mt-3 italic text-[1.035rem] leading-[1.6] ${
                  isLight ? 'text-[#7F2025]' : 'text-[#EAD9B7]'
                }`}
                style={{
                  textShadow: isLight
                    ? '0 1px 10px rgba(250, 246, 236, 0.95)'
                    : '0 2px 14px rgba(0, 0, 0, 0.75)',
                }}
              >
                “Cây có cội mới trổ cành xanh ngọn
                <br />
                Nước có nguồn mới bể rộng sông sâu”
              </p>
            </div>

            {/* Bottom Interactive Game-Chapter Chronicle Switcher */}
            <div className="mt-auto max-w-[600px] pt-24">
              <div className="inline-flex flex-wrap items-center gap-1.5">
                {CHAPTERS.map((ch, idx) => {
                  const active = activeChapter === idx;
                  const Icon = ch.icon;
                  return (
                    <button
                      key={ch.numeral}
                      type="button"
                      onClick={() => {
                        playWoodClick();
                        setActiveChapter(idx as 0 | 1 | 2);
                      }}
                      className={`seal-press inline-flex items-center gap-2 rounded-[2px] border px-3 py-1.5 text-xs font-medium transition ${
                        isLight
                          ? active
                            ? 'border-[#9B1F24] bg-[#FAF6EC]/96 text-[#9B1F24] shadow-[0_6px_18px_rgba(45,33,18,0.14)]'
                            : 'border-[#C9B38B]/80 bg-[#FAF6EC]/78 text-[#4E443A] hover:border-[#9B1F24]/60 hover:text-[#1B1714]'
                          : active
                            ? 'border-[#E5C682]/75 bg-[#1B1612]/88 text-[#F8E4B5] shadow-[0_0_20px_rgba(201,164,92,0.18)]'
                            : 'border-[#C9A45C]/25 bg-[#12100E]/60 text-[#C8BEAC] hover:border-[#C9A45C]/55 hover:text-[#FAF3E3]'
                      }`}
                    >
                      <span
                        className={`font-heritage text-2xs font-bold ${
                          isLight ? 'text-[#9B1F24]' : 'text-[#D9B467]'
                        }`}
                      >
                        {ch.numeral}.
                      </span>
                      <Icon
                        className={`h-3.5 w-3.5 ${isLight ? 'text-[#8C641B]' : 'text-[#D9B467]'}`}
                      />
                      <span>{ch.title}</span>
                    </button>
                  );
                })}
              </div>

              <div
                className={`mt-2.5 rounded-[2px] border-l-2 px-4 py-2.5 backdrop-blur-sm ${
                  isLight
                    ? 'border-[#9B1F24] bg-[#FAF6EC]/90 text-[#2E261F] shadow-xs'
                    : 'border-[#C9A45C] bg-[#12100E]/74 text-[#E5DCCB]'
                }`}
              >
                <p className="text-[0.835rem] leading-relaxed">{currentChapter.detail}</p>
              </div>
            </div>
          </section>

          {/* MOBILE COMPACT TITLE OVER KEY ART (< lg) */}
          <div className="pt-1 text-center lg:hidden">
            <div
              className={`inline-flex items-center gap-2 text-2xs font-semibold uppercase tracking-[0.22em] ${
                isLight ? 'text-[#8C641B]' : 'text-[#E5C682]'
              }`}
            >
              <span className="h-1 w-1 rotate-45 bg-[#B3232A]" />
              <span>Trường Quyển Di Sản Dòng Họ</span>
              <span className="h-1 w-1 rotate-45 bg-[#B3232A]" />
            </div>
            <h1
              className={`font-heritage mt-1 text-[30px] font-bold tracking-[0.04em] ${
                isLight ? 'text-[#1B1714]' : 'text-[#FCF7EA]'
              }`}
              style={{
                textShadow: isLight
                  ? '0 2px 14px rgba(250, 246, 236, 0.95)'
                  : '0 4px 18px rgba(0, 0, 0, 0.75)',
              }}
            >
              GIA PHẢ VIỆT
            </h1>
            <p
              className={`font-heritage italic text-xs ${
                isLight ? 'text-[#802227]' : 'text-[#E6D3AB]'
              }`}
            >
              “Cây có cội mới trổ cành xanh ngọn · Nước có nguồn mới bể rộng sông sâu”
            </p>
          </div>

          {/* Khung đăng nhập */}
          <section className="mx-auto w-full max-w-[430px] lg:col-span-5 lg:ml-auto lg:mr-0">
            <div className="lacquer-panel animate-unfurl relative rounded-[3px] border border-[#C9A45C]/45 px-6 py-6 backdrop-blur-md sm:px-8 sm:py-7">
              <BrassCorner position="tl" />
              <BrassCorner position="tr" />
              <BrassCorner position="bl" />
              <BrassCorner position="br" />

              <div
                className={`border-b pb-4 ${isLight ? 'border-[#D5C4A6]' : 'border-[#C9A45C]/20'}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`text-2xs font-semibold uppercase tracking-[0.2em] ${
                      isLight ? 'text-[#8C641B]' : 'text-[#D9B467]'
                    }`}
                  >
                    Hệ thống quản lý gia phả
                  </span>
                </div>
                <h2
                  className={`font-heritage mt-1.5 text-[24px] font-bold tracking-wide ${
                    isLight ? 'text-[#1B1714]' : 'text-[#FCF7EA]'
                  }`}
                >
                  Đăng Nhập
                </h2>
                <p
                  className={`mt-0.5 text-[0.835rem] ${isLight ? 'text-[#635648]' : 'text-[#BFB4A2]'}`}
                >
                  Dùng tài khoản do người quản trị dòng họ cấp.
                </p>
              </div>

              {sessionNotice && !error && (
                <p
                  role="status"
                  className={`mt-4 rounded-[2px] border px-3.5 py-2.5 text-xs leading-snug ${
                    isLight
                      ? 'border-[#DEC28A] bg-[#FFF9ED] text-[#6E490E]'
                      : 'border-[#D69838]/55 bg-[#291E0F] text-[#FCE3AE]'
                  }`}
                >
                  {sessionNotice}
                </p>
              )}

              {error && (
                <div
                  role="alert"
                  className={`animate-seal-in mt-4 flex items-start justify-between gap-2 rounded-[2px] border px-3.5 py-2.5 text-xs leading-snug ${
                    isLight
                      ? 'border-[#DFB5B8] border-l-2 border-l-[#9B1F24] bg-[#FDF1F1] text-[#7D171C]'
                      : 'border-[#E05259]/60 bg-[#361215] text-[#FFD8DA]'
                  }`}
                >
                  <span>{error}</span>
                  <button
                    type="button"
                    onClick={() => setError(null)}
                    aria-label="Đóng thông báo"
                    className="shrink-0 text-xs hover:opacity-100"
                  >
                    ✕
                  </button>
                </div>
              )}

              <HeritageForm errors={fieldErrors} onSubmit={handleSubmit} className="mt-5 space-y-4">
                <div>
                  <label htmlFor="login-user" className="heritage-label mb-1.5">
                    Tên đăng nhập
                    <RequiredMark />
                  </label>
                  <div className="relative">
                    <User
                      className={`pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 ${
                        isLight ? 'text-[#8C7B68]' : 'text-[#B89F72]'
                      }`}
                    />
                    <input
                      id="login-user"
                      aria-required
                      aria-invalid={Boolean(fieldErrors.username) || undefined}
                      type="text"
                      autoComplete="username"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="Nhập tên đăng nhập..."
                      className="heritage-input pl-9 py-2.5 text-[0.9rem]"
                    />
                  </div>
                  {fieldErrors.username && (
                    <p className="field-error" role="alert">
                      {fieldErrors.username}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="login-pass" className="heritage-label mb-1.5">
                    Mật khẩu
                    <RequiredMark />
                  </label>
                  <div className="relative">
                    <Lock
                      className={`pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 ${
                        isLight ? 'text-[#8C7B68]' : 'text-[#B89F72]'
                      }`}
                    />
                    <input
                      id="login-pass"
                      aria-required
                      aria-invalid={Boolean(fieldErrors.password) || undefined}
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="heritage-input pl-9 pr-10 py-2.5 text-[0.9rem]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                      className={`absolute right-2.5 top-1/2 -translate-y-1/2 p-1 transition ${
                        isLight
                          ? 'text-[#7A6B5C] hover:text-[#1B1714]'
                          : 'text-[#A69780] hover:text-[#FAF4E6]'
                      }`}
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  {fieldErrors.password && (
                    <p className="field-error" role="alert">
                      {fieldErrors.password}
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between text-xs">
                  <label
                    className={`flex cursor-pointer items-center gap-2 ${
                      isLight ? 'text-[#54483C]' : 'text-[#CFC4B2]'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={remember}
                      onChange={(e) => setRemember(e.target.checked)}
                      className="h-3.5 w-3.5 accent-[#B3232A]"
                    />
                    <span>Ghi nhớ đăng nhập</span>
                  </label>
                </div>

                <div className="space-y-2.5 pt-1">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="game-cta-sheen seal-press flex w-full items-center justify-center gap-2.5 rounded-[2px] border border-[#E5C682]/60 bg-gradient-to-b from-[#B3232A] to-[#87161C] px-4 py-3 font-heritage text-[0.87rem] font-bold uppercase tracking-[0.16em] text-[#FFF8EB] shadow-[0_8px_24px_rgba(168,32,38,0.34)] hover:from-[#C22930] hover:to-[#941920] disabled:cursor-not-allowed disabled:opacity-65"
                  >
                    <KeyRound className="h-4 w-4 text-[#F3D89A]" />
                    <span>{submitting ? 'Đang đăng nhập...' : 'Đăng nhập'}</span>
                  </button>

                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handleGuestLogin}
                    className={`seal-press flex w-full items-center justify-center gap-2 rounded-[2px] border px-4 py-2.5 text-[0.835rem] font-medium transition disabled:cursor-not-allowed disabled:opacity-60 ${
                      isLight
                        ? 'border-[#C5B08B] bg-[#FFFDF8]/90 text-[#1F5C51] hover:border-[#245C52] hover:bg-[#E7F2EF]'
                        : 'border-[#C9A45C]/30 bg-[#1F1A15]/60 text-[#E5D4B3] hover:border-[#E5C682]/65 hover:bg-[#2A231B]/80 hover:text-[#FFF8EB]'
                    }`}
                  >
                    <BookOpen
                      className={`h-4 w-4 ${isLight ? 'text-[#245C52]' : 'text-[#D9B467]'}`}
                    />
                    <span>Vào xem với tư cách khách</span>
                  </button>
                </div>
              </HeritageForm>

              {/* Tài khoản có sẵn trong dữ liệu mẫu */}
              <div
                className={`mt-5 border-t pt-4 ${
                  isLight ? 'border-[#D5C4A6]' : 'border-[#C9A45C]/20'
                }`}
              >
                <div
                  className={`mb-2.5 flex items-center justify-between text-2xs uppercase tracking-[0.14em] ${
                    isLight ? 'text-[#736454]' : 'text-[#B5A68E]'
                  }`}
                >
                  <span>Tài khoản dùng thử</span>
                  <span className={isLight ? 'text-[#8C641B]' : 'text-[#D9B467]/85'}>
                    Bấm để điền sẵn
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {DEMO_ROLES.map((acc) => {
                    const selected = username === acc.user;
                    const RoleIcon = acc.icon;
                    return (
                      <button
                        key={acc.user}
                        type="button"
                        onClick={() => {
                          playWoodClick();
                          setUsername(acc.user);
                          setPassword(DEMO_PASSWORD);
                          setError(null);
                          setFieldErrors({});
                        }}
                        className={`seal-press group flex items-center gap-2.5 rounded-[2px] border px-2.5 py-2 text-left transition ${
                          isLight
                            ? selected
                              ? 'border-[#9B1F24] bg-[#9B1F24]/[0.07] text-[#1B1714]'
                              : 'border-[#D8C9AE] bg-[#FFFDF8]/85 text-[#42382E] hover:border-[#A67C2E] hover:bg-[#FAF4E8]'
                            : selected
                              ? 'border-[#E5C682]/85 bg-[#C9A45C]/15 text-[#FFF7E6] shadow-[inset_0_0_12px_rgba(229,198,130,0.14)]'
                              : 'border-[#C9A45C]/20 bg-[#120F0D]/60 text-[#CFC4B2] hover:border-[#C9A45C]/50 hover:bg-[#1E1914]/75'
                        }`}
                      >
                        <div
                          className={`hidden h-7 w-7 shrink-0 sm:flex items-center justify-center rounded-[2px] border ${
                            selected
                              ? 'border-[#E5C682]/70 bg-[#9B1F24] text-[#FFF8EB]'
                              : acc.locked
                                ? isLight
                                  ? 'border-[#DFB5B8] bg-[#FCEEEF] text-[#9B1F24]'
                                  : 'border-[#E05259]/35 bg-[#3D1416]/60 text-[#E58388]'
                                : isLight
                                  ? 'border-[#D4C3A3] bg-[#F5EFE2] text-[#8C641B]'
                                  : 'border-[#C9A45C]/25 bg-[#1C1713] text-[#C9A45C]'
                          }`}
                        >
                          <RoleIcon className="h-3.5 w-3.5" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-semibold leading-tight">{acc.label}</div>
                          <div
                            className={`mt-0.5 text-2xs [overflow-wrap:anywhere] ${
                              isLight ? 'text-[#6A5E50]' : 'text-[#9E907C]'
                            }`}
                          >
                            {acc.user}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>
        </main>

        {/* BOTTOM SUBTLE CREDITS BAR */}
        <footer
          className={`w-full border-t backdrop-blur-xs ${
            isLight
              ? 'border-[#C9B38B]/60 bg-[#FAF6EC]/80 text-[#5C5043]'
              : 'border-[#E5C682]/12 bg-[#0E1011]/55 text-[#B8AE9E]'
          }`}
        >
          <div className="mx-auto flex max-w-[1380px] flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-2xs sm:px-8 lg:px-10">
            <span className="font-heritage italic">
              Thư Tàng Gia Phả Việt — Gìn giữ cội nguồn, kết nối muôn đời con cháu
            </span>
            <span
              className={`text-2xs ${
                isLight ? 'text-[#766859]' : 'text-[#A49784]'
              }`}
            >
              Lịch Âm Dương chuẩn Việt Nam · Lưu trữ đa phả hệ an toàn
            </span>
          </div>
        </footer>
      </div>
    </div>
  );
};
