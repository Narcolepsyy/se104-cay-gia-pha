import React, { useId, useLayoutEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, CircleHelp, Info } from 'lucide-react';
import { CloseButton, RetryButton } from './actions';
import { CarvedMark } from './HeritageArt';

/** `actions` xếp từ trái: nút chuyển màn hình, Xuất CSV, In; nút chính luôn ngoài cùng bên phải. */
export const PageHeader: React.FC<{
  title: string;
  actions?: React.ReactNode;
}> = ({ title, actions }) => (
  <div className="mb-6">
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <h1 className="text-[1.6875rem] font-bold leading-tight tracking-tight text-strong min-w-0">
        {title}
      </h1>
      {actions && (
        <div className="no-print flex shrink-0 flex-wrap items-center gap-2 sm:justify-end lg:flex-nowrap">
          {actions}
        </div>
      )}
    </div>
  </div>
);

export const HeritageCard: React.FC<{
  title?: string;
  subtitle?: string;
  /** Quy định cần biết nhưng không phải lúc nào cũng đọc: mở bằng nút ? cạnh tiêu đề */
  help?: string;
  badge?: string;
  headerRight?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
}> = ({
  title,
  subtitle,
  help,
  badge,
  headerRight,
  children,
  className = '',
  bodyClassName = 'p-5',
}) => {
  const [helpOpen, setHelpOpen] = useState(false);
  const helpId = useId();
  return (
    <section className={`app-panel relative rounded-panel border border-line ${className}`}>
      {(title || headerRight) && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              {title && <h2 className="text-base font-bold text-strong">{title}</h2>}
              {badge && (
                <span className="rounded-full bg-raised px-2.5 py-0.5 text-xs font-semibold text-normal">
                  {badge}
                </span>
              )}
              {help && (
                <button
                  type="button"
                  aria-label={`Giải thích: ${title}`}
                  title="Giải thích"
                  aria-expanded={helpOpen}
                  aria-controls={helpId}
                  onClick={() => setHelpOpen((open) => !open)}
                  className="no-print rounded-full p-1 text-muted hover:bg-raised hover:text-strong aria-expanded:text-action"
                >
                  <CircleHelp className="h-4 w-4" />
                </button>
              )}
            </div>
            {subtitle && <p className="mt-0.5 text-sm text-muted">{subtitle}</p>}
            {help && (
              <p id={helpId} hidden={!helpOpen} className="mt-1 text-sm text-normal">
                {help}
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

/** Nhóm các ô liên quan trong một form; hai nhóm liền nhau cách bằng một đường kẻ. */
export const FieldGroup: React.FC<{
  title: string;
  className?: string;
  children: React.ReactNode;
}> = ({ title, className = '', children }) => (
  <fieldset className="field-group min-w-0">
    <legend className="text-base font-bold text-strong">{title}</legend>
    <div className={className}>{children}</div>
  </fieldset>
);

export const FEEDBACK_STYLES = {
  success: {
    icon: CheckCircle2,
    tone: 'border-success/40 bg-success-soft text-success',
  },
  error: { icon: AlertCircle, tone: 'border-danger/40 bg-danger-soft text-danger' },
  info: { icon: Info, tone: 'border-warning/40 bg-warning-soft text-warning' },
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
      className={`feedback-banner no-print animate-seal-in mb-5 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-control border px-4 py-2 text-sm font-medium ${tone}`}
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
  success: 'bg-success-soft text-success',
  warning: 'bg-warning-soft text-warning',
  neutral: 'bg-raised text-normal',
};

export const StatusBadge: React.FC<{
  variant: keyof typeof BADGE_TONES;
  children: React.ReactNode;
}> = ({ variant, children }) => (
  <span
    className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-sm font-medium ${BADGE_TONES[variant]}`}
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
    <div role="group" aria-label={label} className="inline-flex frame frame-line-strong bg-field">
      {options.map(([option, text]) => (
        <button
          key={option}
          type="button"
          aria-pressed={option === value}
          onClick={() => onChange(option)}
          className={`relative isolate min-h-8 whitespace-nowrap rounded-control px-3.5 text-sm font-semibold ${
            option === value ? 'text-on-fill' : 'text-normal hover:text-action'
          }`}
        >
          {option === value && <CarvedMark seed={option} className="inset-0.5 bg-action-fill" />}
          {text}
        </button>
      ))}
    </div>
  );
}
