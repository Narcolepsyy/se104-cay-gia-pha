import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import {
  formatDateTimeVN,
  formatDateVN,
  isValidDateInput,
  parseDateVN,
  todayIso,
} from '../../utils/format';
import { editTypedDate } from '../../utils/typedDate';
import { useGenealogy } from '../../store/GenealogyContext';

const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
const pad = (n: number) => String(n).padStart(2, '0');

function displayOf(value: string, withTime: boolean): string {
  if (!isValidDateInput(value, withTime)) return value;
  return withTime ? formatDateTimeVN(value) : formatDateVN(value);
}

/**
 * Ô ngày luôn hiện dd/mm/yyyy (giờ 24h) bất kể ngôn ngữ trình duyệt.
 * `value` là ngày dạng lưu trữ; khi chữ đang gõ chưa thành ngày đúng, onChange trả về nguyên chữ đó
 * để form báo lỗi bằng checkDate.
 */
export const DateInput: React.FC<
  Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type'> & {
    value: string;
    onChange: (value: string) => void;
    withTime?: boolean;
  }
> = ({ value, onChange, withTime = false, className = '', disabled, onBlur, ...props }) => {
  const { theme } = useGenealogy();
  const isLight = theme === 'light';
  const [text, setText] = useState(() => displayOf(value, withTime));
  const [open, setOpen] = useState(false);
  const lastSent = useRef(value);
  const wrapper = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const popup = useRef<HTMLDivElement>(null);

  // Giá trị đổi từ bên ngoài (mở hồ sơ để sửa, xóa trắng form) thì ô mới vẽ lại
  useEffect(() => {
    if (value === lastSent.current) return;
    lastSent.current = value;
    setText(displayOf(value, withTime));
  }, [value, withTime]);

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent) => {
      const target = event.target as Node;
      if (!wrapper.current?.contains(target) && !popup.current?.contains(target)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  const send = (next: string) => {
    lastSent.current = next;
    onChange(next);
  };

  const handleType = (field: HTMLInputElement) => {
    const caretAtEnd = field.selectionStart === field.value.length;
    const next = editTypedDate(field.value, text, caretAtEnd, withTime);
    setText(next);
    send(parseDateVN(next, withTime) ?? next.trim());
  };

  const pick = (day: string) => {
    const time = isValidDateInput(value, true) ? value.slice(11, 16) : '08:00';
    const next = withTime ? `${day}T${time}` : day;
    setText(displayOf(next, withTime));
    send(next);
    setOpen(false);
    input.current?.focus();
  };

  return (
    <div
      ref={wrapper}
      className="relative"
      onKeyDown={(e) => {
        if (e.key === 'Escape' && open) {
          e.stopPropagation();
          setOpen(false);
          input.current?.focus();
        }
      }}
    >
      <input
        {...props}
        ref={input}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        disabled={disabled}
        placeholder={withTime ? 'dd/mm/yyyy giờ:phút' : 'dd/mm/yyyy'}
        maxLength={40}
        value={text}
        onChange={(e) => handleType(e.target)}
        onBlur={(e) => {
          setText(displayOf(value, withTime));
          onBlur?.(e);
        }}
        className={`heritage-input !pr-9 ${className}`}
      />
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((prev) => !prev)}
        aria-label="Chọn ngày trên lịch"
        aria-expanded={open}
        className={`absolute inset-y-0 right-0 flex w-9 items-center justify-center disabled:opacity-40 ${
          isLight ? 'text-[#7D5614] hover:text-[#9B1F24]' : 'text-[#D4B16A] hover:text-[#FAF4E6]'
        }`}
      >
        <CalendarDays className="h-4 w-4" />
      </button>
      {open && (
        <CalendarPopup
          ref={popup}
          anchor={wrapper}
          selected={isValidDateInput(value, withTime) ? value.slice(0, 10) : ''}
          isLight={isLight}
          onPick={pick}
        />
      )}
    </div>
  );
};

/**
 * Lịch vẽ ở ngoài khung ứng dụng để không bị hộp thoại hay vùng cuộn cắt mất;
 * tự nằm dưới ô ngày, hết chỗ thì lên trên hoặc ép vào trong màn hình.
 */
const CalendarPopup: React.FC<{
  ref: React.RefObject<HTMLDivElement | null>;
  anchor: React.RefObject<HTMLDivElement | null>;
  selected: string;
  isLight: boolean;
  onPick: (day: string) => void;
}> = ({ ref, anchor, selected, isLight, onPick }) => {
  const today = todayIso();
  const [year, setYear] = useState(Number((selected || today).slice(0, 4)));
  const [month, setMonth] = useState(Number((selected || today).slice(5, 7)));

  const move = (step: number) => {
    const next = new Date(Date.UTC(year, month - 1 + step, 1));
    setYear(next.getUTCFullYear());
    setMonth(next.getUTCMonth() + 1);
  };

  useLayoutEffect(() => {
    const place = () => {
      const popup = ref.current;
      const field = anchor.current?.getBoundingClientRect();
      if (!popup || !field) return;
      const { offsetWidth: width, offsetHeight: height } = popup;
      const below = field.bottom + 4;
      const above = field.top - height - 4;
      const fitsBelow = below + height <= window.innerHeight - 4;
      const top = fitsBelow ? below : above >= 4 ? above : window.innerHeight - height - 4;
      const left = Math.min(field.left, window.innerWidth - width - 4);
      popup.style.top = `${Math.max(4, top)}px`;
      popup.style.left = `${Math.max(4, left)}px`;
    };
    place();
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => {
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
    };
  }, [anchor, ref, year, month]);

  // Lịch nằm ngoài form nên đưa con trỏ vào để dùng được bằng bàn phím
  useEffect(() => {
    ref.current?.querySelector('select')?.focus({ preventScroll: true });
  }, [ref]);

  const leading = (new Date(Date.UTC(year, month - 1, 1)).getUTCDay() + 6) % 7;
  const days = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const hover = isLight ? 'hover:bg-[#F0E4C8]' : 'hover:bg-[#33291C]';

  return createPortal(
    <div
      ref={ref}
      role="group"
      aria-label="Lịch chọn ngày"
      className={`fixed z-[60] w-[17rem] max-w-[80vw] rounded-[2px] border p-3 text-xs shadow-xl ${
        isLight
          ? 'border-[#C9B38B] bg-[#FFFDF8] text-[#1B1714]'
          : 'border-[#C9A45C]/50 bg-[#1B1713] text-[#FAF4E6]'
      }`}
    >
      <div className="mb-2 flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => move(-1)}
          aria-label="Tháng trước"
          className={`rounded-[2px] p-1.5 ${hover}`}
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <select
          aria-label="Tháng"
          value={month}
          onChange={(e) => setMonth(Number(e.target.value))}
          className="heritage-input !w-auto flex-1 !px-1.5 !py-1 !text-xs"
        >
          {Array.from({ length: 12 }, (_, i) => (
            <option key={i} value={i + 1}>
              Tháng {i + 1}
            </option>
          ))}
        </select>
        <input
          type="number"
          aria-label="Năm"
          value={year}
          onChange={(e) => setYear(Number(e.target.value.slice(0, 4)))}
          className="heritage-input !w-[4.5rem] !px-1.5 !py-1 !text-xs"
        />
        <button
          type="button"
          onClick={() => move(1)}
          aria-label="Tháng sau"
          className={`rounded-[2px] p-1.5 ${hover}`}
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
      <div className="grid grid-cols-7 gap-0.5 text-center">
        {WEEKDAYS.map((name) => (
          <span key={name} className="py-1 font-semibold">
            {name}
          </span>
        ))}
        {year >= 1000 &&
          Array.from({ length: days }, (_, i) => {
            const iso = `${year}-${pad(month)}-${pad(i + 1)}`;
            const tone =
              iso === selected
                ? 'btn-solid-crimson bg-[#9B1F24] font-bold text-[#FFF8EB]'
                : `${hover} ${iso === today ? 'font-bold underline underline-offset-4' : ''}`;
            return (
              <button
                key={iso}
                type="button"
                onClick={() => onPick(iso)}
                aria-label={formatDateVN(iso)}
                style={i === 0 ? { gridColumnStart: leading + 1 } : undefined}
                className={`rounded-[2px] py-1.5 ${tone}`}
              >
                {i + 1}
              </button>
            );
          })}
      </div>
    </div>,
    document.body
  );
};
