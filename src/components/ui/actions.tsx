import React from 'react';
import {
  Download,
  Pencil,
  Plus,
  Printer,
  RefreshCw,
  RotateCcw,
  Save,
  X,
  type LucideIcon,
} from 'lucide-react';
import { guardUnsaved } from '../../utils/unsaved';
import { RequiredNote } from './Field';

/**
 * Nút của cả ứng dụng. Việc giống nhau (Lưu, Thêm, Sửa, Xóa, Hủy, Đóng, In, Xuất CSV...) phải dùng
 * các nút có tên ở nửa dưới tệp này để chữ, biểu tượng và kiểu không bao giờ lệch nhau.
 */
type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement>;

const BASE =
  'seal-press inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-control border text-sm disabled:cursor-not-allowed disabled:opacity-50';

const TONES = {
  primary: 'border-action-fill bg-action-fill font-semibold text-on-fill hover:bg-action-hover',
  secondary:
    'border-line-strong/60 bg-field font-medium text-strong hover:border-line-strong hover:bg-raised aria-pressed:border-action aria-pressed:bg-action-soft aria-pressed:text-action',
  /* Màu chính cũng là đỏ nên việc xóa không bao giờ là nút tô kín: chỉ có viền, chữ cam và thùng rác */
  danger: 'border-2 border-danger bg-field font-semibold text-danger hover:bg-danger-soft',
  dangerQuiet: 'border-line-strong/60 bg-field font-medium text-danger hover:border-danger hover:bg-danger-soft',
};

export const Button: React.FC<
  ButtonProps & {
    icon?: React.ReactNode;
    tone: keyof typeof TONES;
    iconOnly?: boolean;
    /** Thấp hơn, dùng trong dòng của bảng */
    compact?: boolean;
  }
> = ({
  icon,
  tone,
  iconOnly = false,
  compact = false,
  type = 'button',
  children,
  className = '',
  ...props
}) => (
  <button
    {...props}
    type={type}
    className={`${BASE} ${TONES[tone]} ${
      iconOnly ? 'h-8 w-8' : compact ? 'min-h-8 px-3' : 'min-h-10 px-4 py-1.5'
    } ${className}`}
  >
    {icon}
    {!iconOnly && children}
  </button>
);

export const PrimaryButton: React.FC<
  ButtonProps & { icon?: React.ReactNode; compact?: boolean }
> = (props) => <Button {...props} tone="primary" />;

export const SecondaryButton: React.FC<
  ButtonProps & { icon?: React.ReactNode; compact?: boolean }
> = (props) => <Button {...props} tone="secondary" />;

export const DangerButton: React.FC<ButtonProps & { icon?: React.ReactNode }> = (props) => (
  <Button {...props} tone="danger" />
);

/** Nút chỉ có biểu tượng trong bảng; `label` là chữ đọc lên và hiện khi rê chuột. */
export const IconButton: React.FC<ButtonProps & { icon: LucideIcon; label: string }> = ({
  icon: Icon,
  label,
  ...props
}) => (
  <Button
    title={label}
    aria-label={label}
    {...props}
    tone="secondary"
    iconOnly
    icon={<Icon className="h-4 w-4" />}
  />
);

function named(icon: LucideIcon, label: string, tone: keyof typeof TONES): React.FC<ButtonProps> {
  const Icon = icon;
  return ({ children = label, ...props }) => (
    <Button {...props} tone={tone} icon={<Icon className="h-4 w-4 shrink-0" />}>
      {children}
    </Button>
  );
}

export const AddButton = named(Plus, 'Thêm', 'primary');
export const PrintButton = named(Printer, 'In', 'secondary');
export const ExportCsvButton = named(Download, 'Xuất CSV', 'secondary');
export const ResetFilterButton = named(RotateCcw, 'Làm mới bộ lọc', 'secondary');
export const RetryButton = named(RefreshCw, 'Thử lại', 'secondary');
export const CloseButton = named(X, 'Đóng', 'secondary');
export const CancelButton = named(X, 'Hủy', 'secondary');

/** Luôn mang tên "Lưu"; tiêu đề khung chứa form cho biết lưu cái gì. */
export const SaveButton: React.FC<Omit<ButtonProps, 'children'> & { saving?: boolean }> = ({
  saving = false,
  disabled,
  ...props
}) => (
  <Button
    type="submit"
    {...props}
    tone="primary"
    disabled={disabled || saving}
    icon={<Save className="h-4 w-4" />}
  >
    {saving ? 'Đang lưu...' : 'Lưu'}
  </Button>
);

/** `what` là tên đối tượng ("phiếu PT001"); trong bảng chỉ hiện biểu tượng. */
export const EditButton: React.FC<
  ButtonProps & { what: string; iconOnly?: boolean; compact?: boolean }
> = ({ what, iconOnly = false, children = 'Sửa', ...props }) => (
  <Button
    title={`Sửa ${what}`}
    aria-label={`Sửa ${what}`}
    {...props}
    tone="secondary"
    iconOnly={iconOnly}
    icon={<Pencil className="h-4 w-4 shrink-0" />}
  >
    {children}
  </Button>
);

/** Hàng nút cuối mọi form: Hủy rồi Lưu ở góc dưới phải. Hủy hỏi lại khi form có dữ liệu chưa lưu. */
export const FormActions: React.FC<{
  onCancel: () => void;
  saving?: boolean;
  note?: React.ReactNode;
}> = ({ onCancel, saving, note = <RequiredNote /> }) => (
  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
    {note}
    <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
      <CancelButton
        onClick={(event) => guardUnsaved(onCancel, event.currentTarget.closest('form'))}
      />
      <SaveButton saving={saving} />
    </div>
  </div>
);
