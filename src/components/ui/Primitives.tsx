import React, { useEffect, useState } from 'react';
import { AlertCircle, Check, CheckCircle2, Info, Trash2, X } from 'lucide-react';
import { useGenealogy } from '../../store/GenealogyContext';
import { BrassCorner, CarvedSeal, CloudDivider } from './HeritageArt';

export const HeritageSeal: React.FC<{
  labelTop?: string;
  labelBottom?: string;
  size?: 'sm' | 'md' | 'lg';
  solid?: boolean;
}> = ({ labelTop = 'GIA', labelBottom = 'PHẢ', size = 'md', solid = false }) => (
  <CarvedSeal top={labelTop} bottom={labelBottom} size={size} solid={solid} />
);

export const PageHeader: React.FC<{
  title: string;
  subtitle?: string;
  badge?: string;
  actions?: React.ReactNode;
}> = ({ title, subtitle, badge, actions }) => {
  const { theme } = useGenealogy();
  const isLight = theme === 'light';
  return (
    <div className="mb-6">
      <div className="flex flex-col gap-3 pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          {badge && (
            <div
              className={`mb-1.5 flex items-center gap-2 text-2xs uppercase tracking-[0.2em] ${
                isLight ? 'text-[#7D5814]' : 'text-[#D9B467]'
              }`}
            >
              <span className="inline-block h-1.5 w-1.5 rotate-45 bg-[#B3232A]" />
              <span>{badge}</span>
            </div>
          )}
          <h1
            className={`font-heritage text-2xl font-bold tracking-tight sm:text-[1.75rem] ${
              isLight ? 'text-[#1B1714]' : 'text-[#FCF7EA]'
            }`}
          >
            {title}
          </h1>
          {subtitle && (
            <p className={`mt-1 text-[0.87rem] ${isLight ? 'text-[#5A4F44]' : 'text-[#B8AC9A]'}`}>
              {subtitle}
            </p>
          )}
        </div>
        {actions && <div className="no-print flex flex-wrap items-center gap-2 sm:justify-end">{actions}</div>}
      </div>
      <CloudDivider />
    </div>
  );
};

export const HeritageCard: React.FC<{
  title?: string;
  subtitle?: string;
  badge?: string;
  headerRight?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
}> = ({ title, subtitle, badge, headerRight, children, className = '', bodyClassName = 'p-5' }) => {
  const { theme } = useGenealogy();
  const isLight = theme === 'light';
  return (
    <section
      className={`lacquer-panel relative rounded-[3px] border ${
        isLight ? 'border-[#C9B38B]' : 'border-[#C9A45C]/30'
      } ${className}`}
    >
      <BrassCorner position="tl" className={isLight ? 'opacity-70' : 'opacity-55'} />
      <BrassCorner position="tr" className={isLight ? 'opacity-70' : 'opacity-55'} />
      {(title || headerRight) && (
        <div
          className={`flex flex-wrap items-center justify-between gap-3 border-b px-5 py-3.5 ${
            isLight
              ? 'border-[#DCD0B8] bg-[#F1E9D8]/85'
              : 'border-[#C9A45C]/20 bg-[#110E0C]/75'
          }`}
        >
          <div className="pl-1">
            <div className="flex flex-wrap items-center gap-2.5">
              {title && (
                <h2
                  className={`font-heritage text-[1.02rem] font-bold tracking-wide ${
                    isLight ? 'text-[#1B1714]' : 'text-[#FAF4E6]'
                  }`}
                >
                  {title}
                </h2>
              )}
              {badge && (
                <span
                  className={`rounded-[2px] border px-2 py-0.5 text-2xs font-semibold uppercase tracking-wider ${
                    isLight
                      ? 'border-[#C9A96E] bg-[#FFFBF2] text-[#845E19]'
                      : 'border-[#C9A45C]/40 bg-[#C9A45C]/12 text-[#E8CF96]'
                  }`}
                >
                  {badge}
                </span>
              )}
            </div>
            {subtitle && (
              <p className={`mt-0.5 text-xs ${isLight ? 'text-[#66594B]' : 'text-[#A39684]'}`}>
                {subtitle}
              </p>
            )}
          </div>
          {headerRight && <div className="no-print flex items-center gap-2">{headerRight}</div>}
        </div>
      )}
      <div className={bodyClassName}>{children}</div>
    </section>
  );
};

export const FeedbackBanner: React.FC<{
  type: 'success' | 'error' | 'info';
  message: string;
  onClose?: () => void;
}> = ({ type, message, onClose }) => {
  const { theme } = useGenealogy();
  const isLight = theme === 'light';
  const styles = isLight
    ? {
        success: 'border-l-2 border-l-[#245C52] border-[#A8CEC5] bg-[#EAF4F1] text-[#19473F]',
        error: 'border-l-2 border-l-[#9B1F24] border-[#E0B5B8] bg-[#FDF1F1] text-[#7D171C]',
        info: 'border-l-2 border-l-[#9A742B] border-[#DFCAA0] bg-[#FAF3E1] text-[#735112]',
      }
    : {
        success: 'border-l-2 border-l-[#52AC9C] border-[#52AC9C]/35 bg-[#122622] text-[#B9EDE1]',
        error: 'border-l-2 border-l-[#E05259] border-[#E05259]/45 bg-[#361215] text-[#FFD8DA]',
        info: 'border-l-2 border-l-[#D9B467] border-[#D9B467]/40 bg-[#292012] text-[#F4DFB0]',
      };
  const Icon = type === 'success' ? CheckCircle2 : type === 'error' ? AlertCircle : Info;

  return (
    <div
      role="alert"
      className={`feedback-banner no-print animate-seal-in mb-5 flex items-start gap-3 rounded-[2px] border px-4 py-3 text-[0.87rem] font-medium ${styles[type]}`}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" />
      <span className="min-w-0 flex-1 leading-relaxed [overflow-wrap:anywhere]">{message}</span>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          className="p-0.5 opacity-70 hover:opacity-100"
          aria-label="Đóng thông báo"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
};

export const StatusBadge: React.FC<{
  variant: 'living' | 'deceased' | 'gold' | 'crimson' | 'neutral' | 'amber';
  children: React.ReactNode;
}> = ({ variant, children }) => {
  const { theme } = useGenealogy();
  const isLight = theme === 'light';
  const map = isLight
    ? {
        living: 'bg-[#E6F2EE] text-[#1D5248] border-[#A7CCC2]',
        deceased: 'bg-[#EFE9DD] text-[#574C41] border-[#CFC3B0]',
        gold: 'bg-[#F8EED8] text-[#7D5814] border-[#DBC390]',
        crimson: 'bg-[#FCEEEF] text-[#9B1F24] border-[#DFB5B8]',
        amber: 'bg-[#FBF0D9] text-[#8F4D10] border-[#DFBC7A]',
        neutral: 'bg-[#F2EBE0] text-[#574C41] border-[#D4C6B0]',
      }
    : {
        living: 'bg-[#142A26] text-[#7BD4C2] border-[#3B7C70]/60',
        deceased: 'bg-[#221D19] text-[#B8AC9A] border-[#5C5044]/60',
        gold: 'bg-[#2A2112] text-[#EBD197] border-[#C9A45C]/45',
        crimson: 'bg-[#361417] text-[#F2A0A5] border-[#B3232A]/65',
        amber: 'bg-[#30210E] text-[#F3C56B] border-[#D69838]/55',
        neutral: 'bg-[#1D1916] text-[#C8BCA8] border-[#C9A45C]/25',
      };
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-[2px] border px-2 py-0.5 text-2xs font-semibold tracking-wide whitespace-nowrap ${map[variant]}`}
    >
      {children}
    </span>
  );
};

export const PrimaryButton: React.FC<
  React.ButtonHTMLAttributes<HTMLButtonElement> & { icon?: React.ReactNode; saving?: boolean }
> = ({ icon, saving = false, disabled, children, className = '', ...props }) => (
  <button
    {...props}
    disabled={disabled || saving}
    className={`btn-solid-crimson game-cta-sheen seal-press inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-[2px] border border-[#E5C682]/55 bg-gradient-to-b from-[#B3232A] to-[#87161C] px-4 py-2 text-[0.835rem] font-semibold tracking-wide text-[#FFF8EB] shadow-[0_6px_18px_rgba(168,32,38,0.28)] hover:from-[#C22930] hover:to-[#941920] disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
  >
    {icon}
    {saving ? 'Đang lưu...' : children}
  </button>
);

export const SecondaryButton: React.FC<
  React.ButtonHTMLAttributes<HTMLButtonElement> & { icon?: React.ReactNode }
> = ({ icon, children, className = '', ...props }) => {
  const { theme } = useGenealogy();
  const isLight = theme === 'light';
  return (
    <button
      {...props}
      className={`seal-press inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-[2px] border px-3.5 py-2 text-[0.835rem] font-medium transition disabled:cursor-not-allowed disabled:opacity-50 ${
        isLight
          ? 'border-[#C5B08B] bg-[#FFFDF8] text-[#2A221B] hover:border-[#9B1F24] hover:bg-[#FAF4E8] hover:text-[#9B1F24]'
          : 'border-[#C9A45C]/35 bg-[#1B1713]/85 text-[#E8DCC8] hover:border-[#E5C682]/75 hover:bg-[#26201A] hover:text-[#FFF8EB]'
      } ${className}`}
    >
      {icon}
      {children}
    </button>
  );
};

export const IconButton: React.FC<
  React.ButtonHTMLAttributes<HTMLButtonElement> & {
    variant?: 'neutral' | 'danger' | 'confirm';
  }
> = ({ variant = 'neutral', children, className = '', ...props }) => {
  const { theme } = useGenealogy();
  const isLight = theme === 'light';

  const variantClasses =
    variant === 'danger'
      ? isLight
        ? 'border-[#D99B9F] bg-[#FFF5F5] text-[#9B1F24] hover:border-[#9B1F24] hover:bg-[#9B1F24] hover:text-[#FFFDF8]'
        : 'border-[#C83238]/60 bg-[#2E1215] text-[#FF9EA3] hover:border-[#E05259] hover:bg-[#9B1F24] hover:text-[#FFF8EB]'
      : variant === 'confirm'
        ? isLight
          ? 'btn-solid-jade border-[#1E4F46] bg-[#245C52] text-[#FFFDF8] hover:bg-[#1B4A41]'
          : 'border-[#52AC9C]/75 bg-[#1D4A42] text-[#E6FFF9] hover:bg-[#246156]'
        : isLight
          ? 'border-[#C9B38B] bg-[#FFFDF8] text-[#3F352B] hover:border-[#8F6820] hover:bg-[#F5EFE2] hover:text-[#1B1714]'
          : 'border-[#C9A45C]/35 bg-[#1D1814] text-[#DED2BE] hover:border-[#E5C682] hover:bg-[#28211B] hover:text-[#FAF4E6]';

  return (
    <button
      {...props}
      className={`seal-press inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[2px] border transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C9A45C] disabled:cursor-not-allowed disabled:opacity-45 ${variantClasses} ${className}`}
    >
      {children}
    </button>
  );
};

export const InlineDeleteConfirm: React.FC<{
  onConfirm: () => void;
  title?: string;
}> = ({ onConfirm, title = 'Xóa mục này' }) => {
  const { theme } = useGenealogy();
  const isLight = theme === 'light';
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    if (!confirming) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setConfirming(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [confirming]);

  if (!confirming) {
    return (
      <IconButton
        type="button"
        variant="danger"
        title={title}
        aria-label={title}
        onClick={() => setConfirming(true)}
      >
        <Trash2 className="h-3.5 w-3.5" />
      </IconButton>
    );
  }

  return (
    <div
      className={`inline-flex items-center gap-1 rounded-[2px] border px-1.5 py-0.5 text-2xs font-semibold ${
        isLight
          ? 'border-[#D99B9F] bg-[#FDF1F1] text-[#8F191E]'
          : 'border-[#E05259]/60 bg-[#361215] text-[#FFD8DA]'
      }`}
    >
      <span className="px-1 whitespace-nowrap">Xóa?</span>
      <button
        type="button"
        title="Xác nhận xóa"
        aria-label="Xác nhận xóa"
        onClick={() => {
          setConfirming(false);
          onConfirm();
        }}
        className="btn-solid-crimson inline-flex h-6 items-center gap-0.5 rounded-[2px] bg-[#9B1F24] px-2 text-2xs font-semibold text-[#FFFDF8] hover:bg-[#7D171C] whitespace-nowrap"
      >
        <Check className="h-3 w-3" /> Có
      </button>
      <button
        type="button"
        title="Hủy xóa"
        aria-label="Hủy xóa"
        onClick={() => setConfirming(false)}
        className={`inline-flex h-6 items-center rounded-[2px] border px-1.5 text-2xs font-medium whitespace-nowrap ${
          isLight
            ? 'border-[#C9B38B] bg-[#FFFDF8] text-[#4A3F34] hover:text-[#1B1714]'
            : 'border-[#C9A45C]/35 bg-[#1B1713] text-[#D4C8B4] hover:text-[#FAF4E6]'
        }`}
      >
        Hủy
      </button>
    </div>
  );
};

export const ModalDialog: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  maxWidthClass?: string;
  children: React.ReactNode;
}> = ({ open, onClose, title, subtitle, maxWidthClass = 'max-w-lg', children }) => {
  const { theme } = useGenealogy();
  const isLight = theme === 'light';

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className="fixed inset-0 bg-black/65 backdrop-blur-[2px]"
        onClick={onClose}
      />
      <div
        className={`lacquer-panel animate-unfurl relative z-10 flex max-h-[90vh] w-full flex-col rounded-[3px] border shadow-2xl ${maxWidthClass} ${
          isLight ? 'border-[#C9B38B]' : 'border-[#C9A45C]/45'
        }`}
      >
        <BrassCorner position="tl" />
        <BrassCorner position="br" />
        <div
          className={`flex items-start justify-between gap-3 border-b px-6 py-4 ${
            isLight
              ? 'border-[#DCD0B8] bg-[#F2EADA]'
              : 'border-[#C9A45C]/22 bg-[#110E0C]'
          }`}
        >
          <div className="min-w-0">
            <h3
              className={`font-heritage text-lg font-bold ${
                isLight ? 'text-[#1B1714]' : 'text-[#FCF7EA]'
              }`}
            >
              {title}
            </h3>
            {subtitle && (
              <p className={`mt-0.5 text-xs ${isLight ? 'text-[#5C5044]' : 'text-[#A89B87]'}`}>
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại"
            className={`shrink-0 rounded-[2px] p-1 transition ${
              isLight
                ? 'text-[#635648] hover:bg-[#E7DEC9] hover:text-[#1B1714]'
                : 'text-[#A89B87] hover:bg-[#241E19] hover:text-[#FAF4E6]'
            }`}
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="overflow-y-auto px-6 py-5">{children}</div>
      </div>
    </div>
  );
};
