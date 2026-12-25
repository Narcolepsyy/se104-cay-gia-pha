import React, { useLayoutEffect, useRef } from 'react';
import { AlertCircle, CheckCircle2, Info } from 'lucide-react';
import { CloseButton, RetryButton } from './actions';
import { BrassCorner, CloudDivider } from './HeritageArt';

/** `actions` xếp từ trái: nút chuyển màn hình, Xuất CSV, In; nút chính luôn ngoài cùng bên phải. */
export const PageHeader: React.FC<{
  title: string;
  subtitle?: string;
  badge?: string;
  actions?: React.ReactNode;
}> = ({ title, subtitle, badge, actions }) => (
  <div className="mb-5">
    <div className="flex flex-col gap-3 pb-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {badge && (
          <div className="mb-1 flex items-center gap-2 text-sm text-muted">
            <span className="inline-block h-1.5 w-1.5 rotate-45 bg-gold" />
            <span>{badge}</span>
          </div>
        )}
        <h1 className="text-2xl font-bold tracking-tight text-strong">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-normal">{subtitle}</p>}
      </div>
      {actions && (
        <div className="no-print flex shrink-0 flex-wrap items-center gap-2 sm:justify-end lg:flex-nowrap">
          {actions}
        </div>
      )}
    </div>
    <CloudDivider />
  </div>
);

export const HeritageCard: React.FC<{
  title?: string;
  subtitle?: string;
  badge?: string;
  headerRight?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
}> = ({ title, subtitle, badge, headerRight, children, className = '', bodyClassName = 'p-5' }) => (
  <section className={`lacquer-panel relative rounded-[3px] border border-line ${className}`}>
    <BrassCorner position="tl" />
    <BrassCorner position="tr" />
    {(title || headerRight) && (
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-raised px-5 py-3">
        <div className="min-w-0 pl-1">
          <div className="flex flex-wrap items-center gap-2.5">
            {title && <h2 className="text-base font-bold text-strong">{title}</h2>}
            {badge && (
              <span className="rounded-[2px] border border-line bg-panel px-2 py-0.5 text-xs font-semibold text-muted">
                {badge}
              </span>
            )}
          </div>
          {subtitle && <p className="mt-0.5 text-sm text-muted">{subtitle}</p>}
        </div>
        {headerRight && <div className="no-print flex items-center gap-2 pr-1">{headerRight}</div>}
      </div>
    )}
    <div className={bodyClassName}>{children}</div>
  </section>
);

/** Khung con có tiêu đề, gom các ô liên quan trong một form. */
export const FieldGroup: React.FC<{
  title: string;
  className?: string;
  children: React.ReactNode;
}> = ({ title, className = '', children }) => (
  <fieldset className="min-w-0 rounded-[2px] border border-line px-4 pb-4 pt-2">
    <legend className="px-2 text-sm font-bold text-action">{title}</legend>
    <div className={className}>{children}</div>
  </fieldset>
);

const FEEDBACK_STYLES = {
  success: {
    icon: CheckCircle2,
    tone: 'border-success/40 border-l-success bg-success-soft text-success',
  },
  error: { icon: AlertCircle, tone: 'border-danger/40 border-l-danger bg-danger-soft text-danger' },
  info: { icon: Info, tone: 'border-warning/40 border-l-warning bg-warning-soft text-warning' },
};

export const FeedbackBanner: React.FC<{
  type: keyof typeof FEEDBACK_STYLES;
  message: string;
  onRetry?: () => void;
  onClose?: () => void;
}> = ({ type, message, onRetry, onClose }) => {
  const { icon: Icon, tone } = FEEDBACK_STYLES[type];
  const bannerRef = useRef<HTMLDivElement>(null);

  // Tên cột của bảng dính ngay dưới thông báo, dù thông báo dài mấy dòng
  useLayoutEffect(() => {
    const banner = bannerRef.current;
    const container = banner?.parentElement;
    if (!banner || !container) return;
    const measure = () =>
      container.style.setProperty('--feedback-height', `${banner.offsetHeight}px`);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(banner);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={bannerRef}
      role={type === 'error' ? 'alert' : 'status'}
      className={`feedback-banner no-print animate-seal-in mb-5 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-[2px] border border-l-4 px-4 py-2 text-sm font-medium ${tone}`}
    >
      <Icon className="h-4 w-4 shrink-0" />
      <span className="min-w-0 flex-1 basis-52 leading-relaxed [overflow-wrap:anywhere]">
        {message}
      </span>
      {(onRetry || onClose) && (
        <div className="flex gap-2">
          {onRetry && <RetryButton onClick={onRetry} />}
          {onClose && <CloseButton onClick={onClose} />}
        </div>
      )}
    </div>
  );
};

const BADGE_TONES = {
  success: 'bg-success-soft text-success border-success/35',
  warning: 'bg-warning-soft text-warning border-warning/40',
  neutral: 'bg-raised text-normal border-line',
};

export const StatusBadge: React.FC<{
  variant: keyof typeof BADGE_TONES;
  children: React.ReactNode;
}> = ({ variant, children }) => (
  <span
    className={`inline-flex items-center gap-1 whitespace-nowrap rounded-[2px] border px-1.5 py-px text-sm font-medium ${BADGE_TONES[variant]}`}
  >
    {children}
  </span>
);

/** Vài lựa chọn loại trừ nhau nằm cạnh nhau, ví dụ Phiếu thu và Phiếu chi */
export function SegmentedControl<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: Array<[T, string]>;
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="inline-flex rounded-[2px] border border-line-strong bg-field"
    >
      {options.map(([option, text]) => (
        <button
          key={option}
          type="button"
          aria-pressed={option === value}
          onClick={() => onChange(option)}
          className={`min-h-8 whitespace-nowrap px-3.5 text-sm font-semibold ${
            option === value ? 'bg-action-fill text-on-fill' : 'text-normal hover:text-action'
          }`}
        >
          {text}
        </button>
      ))}
    </div>
  );
}
