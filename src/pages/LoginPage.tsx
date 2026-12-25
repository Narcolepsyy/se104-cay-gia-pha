import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Coins,
  Crown,
  Eye,
  EyeOff,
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
import { todayIso } from '../utils/format';
import { focusFirstField } from '../utils/revealForm';
import { solarIsoToLunar } from '../utils/lunar';
import { playWoodClick } from '../utils/gameAudio';
import { collectErrors, type FieldErrors } from '../utils/validate';
import { HeritageForm, RequiredMark } from '../components/ui/Field';
import { HeritageSeal } from '../components/ui/HeritageArt';
import { SealTitle } from '../components/ui/SealTitle';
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

  const todayLunarLabel = useMemo(() => {
    const l = solarIsoToLunar(todayIso());
    if (!l) return '';
    return `${String(l.day).padStart(2, '0')}/${String(l.month).padStart(2, '0')} âm lịch, năm ${l.year}`;
  }, []);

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

  return (
    <div className="login-scene relative min-h-screen w-full overflow-x-hidden transition-colors duration-300 text-strong">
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
              <div className="hidden items-center gap-2 rounded-control border border-line px-3 py-1 text-sm md:inline-flex bg-field text-muted">
                <span>Hôm nay: {todayLunarLabel}</span>
              </div>

              <button
                type="button"
                onClick={toggleTheme}
                aria-label={isLight ? 'Chuyển sang nền tối' : 'Chuyển sang nền sáng'}
                className="seal-press inline-flex items-center gap-1.5 frame min-h-8 px-2.5 py-1 text-sm font-medium frame-line bg-field text-normal hover:frame-line-strong hover:bg-raised hover:text-strong"
              >
                {isLight ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
                <span className="hidden sm:inline">{isLight ? 'Nền tối' : 'Nền sáng'}</span>
              </button>

              <button
                type="button"
                onClick={() => setSoundEnabled(!soundEnabled)}
                title={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
                aria-label={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
                className="seal-press inline-flex items-center justify-center min-h-8 frame p-1.5 frame-line bg-field text-normal hover:frame-line-strong hover:bg-raised hover:text-strong"
              >
                {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
              </button>
            </div>
          </div>
        </header>

        <main className="mx-auto grid w-full max-w-[1380px] flex-1 grid-cols-1 items-center gap-6 px-4 py-5 sm:px-8 lg:grid-cols-12 lg:gap-10 lg:px-10 lg:py-8">
          <section className="animate-unfurl flex flex-col items-center text-center login-ivory lg:col-span-7">
            <h1>
              <SealTitle className="w-36 lg:w-[380px]" />
            </h1>
            <p className="mt-4 text-sm font-medium leading-relaxed lg:mt-7 lg:text-lg">
              “Cây có cội mới trổ cành xanh ngọn
              <br />
              Nước có nguồn mới bể rộng sông sâu”
            </p>
          </section>

          {/* Khung đăng nhập */}
          <section className="mx-auto w-full max-w-[430px] lg:col-span-5 lg:ml-auto lg:mr-0">
            <div
              ref={formRef}
              className="app-panel animate-unfurl relative rounded-panel border border-line px-6 py-6 sm:px-8"
            >
              <div className="border-b pb-4 border-line">
                <h2 className="text-2xl font-bold text-strong">Đăng nhập</h2>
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
                <div className="mb-2.5 text-sm text-muted">Tài khoản dùng thử</div>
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
                        className={`seal-press group flex items-center gap-2.5 frame px-2.5 py-2 text-left transition ${
                          selected
                            ? 'frame-action bg-action-soft text-strong'
                            : 'frame-line bg-field text-normal hover:frame-line-strong hover:bg-raised'
                        }`}
                      >
                        <div
                          className={`hidden h-7 w-7 shrink-0 sm:flex items-center justify-center frame ${
                            selected
                              ? 'frame-fill bg-action-fill text-on-fill'
                              : 'frame-line bg-raised text-muted'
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
          </div>
        </footer>
      </div>
    </div>
  );
};
