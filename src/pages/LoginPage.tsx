import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  CalendarHeart,
  Coins,
  Crown,
  Eye,
  EyeOff,
  GitBranch,
  GitCompareArrows,
  Lock,
  LogIn,
  Moon,
  ScrollText,
  Sun,
  User,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useGenealogy } from '../store/GenealogyContext';
import { AmbientInkCanvas } from '../components/ui/AmbientInkCanvas';
import { todayIso } from '../utils/format';
import { focusFirstField } from '../utils/revealForm';
import { solarIsoToLunar } from '../utils/lunar';
import { playWoodClick } from '../utils/gameAudio';
import { collectErrors, type FieldErrors } from '../utils/validate';
import { HeritageForm, RequiredMark } from '../components/ui/Field';
import { BrassCorner, HeritageSeal } from '../components/ui/HeritageArt';
import { FeedbackBanner } from '../components/ui/Primitives';
import { PrimaryButton, SecondaryButton } from '../components/ui/actions';

const DEMO_PASSWORD = '123456';

const DEMO_ROLES = [
  {
    user: 'admin',
    label: 'Quản trị hệ thống',
    icon: Crown,
  },
  {
    user: 'thuquy_lan',
    label: 'Thủ quỹ dòng họ',
    icon: Coins,
  },
  {
    user: 'thanhvien_hung',
    label: 'Thành viên Đời 4',
    icon: ScrollText,
  },
  {
    user: 'baoquoc_locked',
    label: 'Tài khoản khóa',
    icon: Lock,
  },
];

const CHAPTERS = [
  {
    title: 'Phả đồ',
    icon: GitBranch,
    detail:
      'Vẽ cây gia phả nhiều đời, tự tính đời của từng người và làm nổi nhánh huyết thống khi chọn.',
  },
  {
    title: 'Lịch giỗ và mừng thọ',
    icon: CalendarHeart,
    detail: 'Tự đổi ngày mất sang âm lịch, nhắc trước ngày giỗ và tìm các cụ đến tuổi mừng thọ.',
  },
  {
    title: 'Xưng hô và quỹ họ',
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
    if (!l) return '';
    return `${String(l.day).padStart(2, '0')}/${String(l.month).padStart(2, '0')} âm lịch, năm ${l.year}`;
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

  const formRef = useRef<HTMLDivElement>(null);
  useEffect(() => focusFirstField(formRef.current), []);

  const currentChapter = CHAPTERS[activeChapter];

  return (
    <div
      onMouseMove={handleMouseMove}
      className="relative min-h-screen w-full overflow-x-hidden transition-colors duration-300 bg-page text-strong"
    >
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <img
          key={theme}
          src={isLight ? '/art/login-game-stage-light.jpg' : '/art/login-game-stage.jpg'}
          alt=""
          className="h-[106%] w-[106%] max-w-none -left-[3%] -top-[3%] relative object-cover object-[28%_center] lg:object-center transition-transform duration-300 ease-out select-none"
          style={{
            transform: `translate3d(${parallax.x}px, ${parallax.y}px, 0) scale(1.02)`,
          }}
        />
        <div className="absolute inset-0 bg-page/45 lg:bg-page/15" />
      </div>

      <AmbientInkCanvas
        theme={isLight ? 'paper' : 'twilight'}
        count={18}
        className="fixed inset-0 z-[2] h-full w-full"
      />

      <div className="silk-border-strip fixed left-0 right-0 top-0 z-30 h-[2px]" />

      <div className="relative z-10 flex min-h-screen flex-col justify-between">
        <header className="w-full border-b border-line bg-panel">
          <div className="mx-auto flex max-w-[1380px] items-center justify-between gap-2 px-4 py-3 sm:px-8 lg:px-10">
            <div className="flex items-center gap-3 min-w-0">
              <HeritageSeal size="sm" />
              <div className="min-w-0">
                <div className="whitespace-nowrap text-sm font-bold text-strong">
                  Thư Tàng Gia Phả
                </div>
                <div className="hidden whitespace-nowrap text-xs text-muted sm:block">
                  Quản lý cây gia phả dòng họ
                </div>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <div className="hidden items-center gap-2 rounded-[2px] border px-3 py-1 text-sm md:inline-flex border-line bg-field text-muted">
                <span>Hôm nay: {todayLunarLabel}</span>
              </div>

              <button
                type="button"
                onClick={toggleTheme}
                aria-label={isLight ? 'Chuyển sang nền tối' : 'Chuyển sang nền sáng'}
                className="seal-press inline-flex items-center gap-1.5 rounded-[2px] border min-h-8 px-2.5 py-1 text-sm font-medium border-line bg-field text-normal hover:border-action hover:text-action"
              >
                {isLight ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                <span className="hidden sm:inline">{isLight ? 'Nền sáng' : 'Nền tối'}</span>
              </button>

              <button
                type="button"
                onClick={() => setSoundEnabled(!soundEnabled)}
                title={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
                aria-label={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
                className="seal-press inline-flex items-center justify-center min-h-8 rounded-[2px] border p-1.5 border-line bg-field text-normal hover:border-action hover:text-action"
              >
                {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
              </button>
            </div>
          </div>
        </header>

        <main className="mx-auto grid w-full max-w-[1380px] flex-1 grid-cols-1 items-center gap-6 px-4 py-5 sm:px-8 lg:grid-cols-12 lg:gap-10 lg:px-10 lg:py-8">
          <section className="hidden lg:col-span-7 lg:flex lg:h-full lg:flex-col lg:justify-between lg:py-4">
            {/* Chữ nằm trên nền đặc nên luôn đọc rõ dù ảnh phía sau sáng hay tối */}
            <div className="animate-unfurl max-w-[520px] border-l-4 border-gold bg-panel px-7 py-6">
              <h1 className="text-5xl font-bold leading-tight tracking-[0.02em] text-strong">
                GIA PHẢ VIỆT
              </h1>
              <p className="mt-2 text-base leading-relaxed text-normal">
                “Cây có cội mới trổ cành xanh ngọn
                <br />
                Nước có nguồn mới bể rộng sông sâu”
              </p>
            </div>

            <div className="mt-auto max-w-[600px] pt-24">
              <div className="inline-flex flex-wrap items-center gap-1.5">
                {CHAPTERS.map((ch, idx) => {
                  const active = activeChapter === idx;
                  const Icon = ch.icon;
                  return (
                    <button
                      key={ch.title}
                      type="button"
                      onClick={() => {
                        playWoodClick();
                        setActiveChapter(idx as 0 | 1 | 2);
                      }}
                      aria-pressed={active}
                      className={`seal-press inline-flex items-center gap-2 rounded-[2px] border px-3 py-1.5 text-sm font-medium ${
                        active
                          ? 'border-action-fill bg-action-fill text-on-fill'
                          : 'border-line-strong bg-field text-normal hover:border-action hover:text-action'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                      <span>{ch.title}</span>
                    </button>
                  );
                })}
              </div>

              <div className="mt-2.5 rounded-[2px] border-l-4 border-action bg-panel px-4 py-2.5 text-strong">
                <p className="text-sm leading-relaxed">{currentChapter.detail}</p>
              </div>
            </div>
          </section>

          <div className="border-l-4 border-gold bg-panel px-4 py-3 lg:hidden">
            <h1 className="text-3xl font-bold text-strong">GIA PHẢ VIỆT</h1>
            <p className="text-sm text-normal">
              “Cây có cội mới trổ cành xanh ngọn, nước có nguồn mới bể rộng sông sâu”
            </p>
          </div>

          {/* Khung đăng nhập */}
          <section className="mx-auto w-full max-w-[430px] lg:col-span-5 lg:ml-auto lg:mr-0">
            <div
              ref={formRef}
              className="lacquer-panel animate-unfurl relative rounded-[3px] border border-line px-6 py-6 sm:px-8"
            >
              <BrassCorner position="tl" />
              <BrassCorner position="tr" />
              <BrassCorner position="bl" />
              <BrassCorner position="br" />

              <div className="border-b pb-4 border-line">
                <h2 className="text-2xl font-bold text-strong">Đăng nhập</h2>
                <p className="mt-0.5 text-sm text-muted">
                  Dùng tài khoản do người quản trị dòng họ cấp.
                </p>
              </div>

              <div className="mt-4 [&>div]:mb-0">
                {sessionNotice && !error && <FeedbackBanner type="info" message={sessionNotice} />}
                {error && (
                  <FeedbackBanner type="error" message={error} onClose={() => setError(null)} />
                )}
              </div>

              <HeritageForm errors={fieldErrors} onSubmit={handleSubmit} className="mt-5 space-y-4">
                <div>
                  <label htmlFor="login-user" className="heritage-label">
                    Tên đăng nhập
                    <RequiredMark />
                  </label>
                  <div className="relative">
                    <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                    <input
                      id="login-user"
                      aria-required
                      aria-invalid={Boolean(fieldErrors.username) || undefined}
                      type="text"
                      autoComplete="username"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="Ví dụ: admin"
                      className="heritage-input !pl-9"
                    />
                  </div>
                  {fieldErrors.username && (
                    <p className="field-error" role="alert">
                      {fieldErrors.username}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="login-pass" className="heritage-label">
                    Mật khẩu
                    <RequiredMark />
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                    <input
                      id="login-pass"
                      aria-required
                      aria-invalid={Boolean(fieldErrors.password) || undefined}
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="heritage-input !pl-9 !pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-muted hover:text-strong"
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

                <div className="flex items-center justify-between text-sm">
                  <label className="flex cursor-pointer items-center gap-2 text-normal">
                    <input
                      type="checkbox"
                      checked={remember}
                      onChange={(e) => setRemember(e.target.checked)}
                      className="h-4 w-4 accent-action-fill"
                    />
                    <span>Ghi nhớ đăng nhập</span>
                  </label>
                </div>

                <div className="grid gap-2.5 pt-1">
                  <PrimaryButton
                    type="submit"
                    disabled={submitting}
                    className="min-h-11"
                    icon={<LogIn className="h-4 w-4" />}
                  >
                    {submitting ? 'Đang đăng nhập...' : 'Đăng nhập'}
                  </PrimaryButton>
                  <SecondaryButton
                    disabled={submitting}
                    onClick={handleGuestLogin}
                    icon={<BookOpen className="h-4 w-4" />}
                  >
                    Vào xem với tư cách khách
                  </SecondaryButton>
                </div>
              </HeritageForm>

              {/* Tài khoản có sẵn trong dữ liệu mẫu */}
              <div className="mt-5 border-t pt-4 border-line">
                <div className="mb-2.5 text-sm text-muted">Tài khoản dùng thử, bấm để điền sẵn</div>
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
                          selected
                            ? 'border-action bg-action-soft text-strong'
                            : 'border-line bg-field text-normal hover:border-action hover:bg-raised'
                        }`}
                      >
                        <div
                          className={`hidden h-7 w-7 shrink-0 sm:flex items-center justify-center rounded-[2px] border ${
                            selected
                              ? 'border-action-fill bg-action-fill text-on-fill'
                              : 'border-line bg-raised text-muted'
                          }`}
                        >
                          <RoleIcon className="h-4 w-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-semibold leading-tight">{acc.label}</div>
                          <div className="mt-0.5 text-xs [overflow-wrap:anywhere] text-muted">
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

        <footer className="w-full border-t border-line bg-panel text-normal">
          <div className="mx-auto flex max-w-[1380px] flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs sm:px-8 lg:px-10">
            <span>Gia Phả Việt, gìn giữ cội nguồn dòng họ</span>
            <span className="text-xs text-muted">
              Có đổi ngày âm lịch và lưu được nhiều cây gia phả
            </span>
          </div>
        </footer>
      </div>
    </div>
  );
};
