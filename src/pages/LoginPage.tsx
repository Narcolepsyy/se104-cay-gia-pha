import React, { useEffect, useRef, useState } from 'react';
import { BookOpen, Coins, Crown, Eye, EyeOff, Lock, LogIn, ScrollText, User } from 'lucide-react';
import { useGenealogy } from '../store/GenealogyContext';
import { focusFirstField } from '../utils/revealForm';
import { playWoodClick } from '../utils/gameAudio';
import { collectErrors, type FieldErrors } from '../utils/validate';
import { HeritageForm, RequiredMark } from '../components/ui/Field';
import { SealTitle } from '../components/ui/SealTitle';
import { FeedbackDialog } from '../components/ui/Dialog';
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
  const { login, loginAsGuest, sessionNotice } = useGenealogy();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [noticeClosed, setNoticeClosed] = useState(false);
  const notice = noticeClosed ? null : sessionNotice;
  const formRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!notice) focusFirstField(formRef.current);
  }, [notice]);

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

  return (
    <div className="login-scene relative min-h-screen w-full overflow-x-hidden transition-colors duration-300 text-strong">
      <div className="flex min-h-screen flex-col">
        <main className="mx-auto grid w-full max-w-[1380px] flex-1 grid-cols-1 items-center gap-6 px-4 py-5 sm:px-8 lg:grid-cols-2 lg:gap-10 lg:px-10 lg:py-8">
          <section className="animate-unfurl flex flex-col items-center text-center text-white">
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
          <section className="mx-auto w-full max-w-[520px] lg:ml-auto lg:mr-0">
            <div
              ref={formRef}
              className="app-panel animate-unfurl relative rounded-panel border border-line px-6 py-6 sm:px-10 sm:py-8"
            >
              <div className="border-b pb-4 border-line">
                <h2 className="text-2xl font-bold text-strong">Đăng nhập</h2>
              </div>

              {notice && (
                <FeedbackDialog
                  type="info"
                  message={notice}
                  onClose={() => setNoticeClosed(true)}
                />
              )}
              {error && (
                <FeedbackDialog type="error" message={error} onClose={() => setError(null)} />
              )}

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
                          className={`hidden h-7 w-7 shrink-0 sm:flex lg:hidden xl:flex items-center justify-center frame ${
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
      </div>
    </div>
  );
};
