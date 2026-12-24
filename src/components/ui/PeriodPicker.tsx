import React from 'react';
import { isValidDateInput, todayIso } from '../../utils/format';
import {
  checkPeriod,
  periodAround,
  quarterOf,
  type Period,
  type PeriodKind,
} from '../../utils/period';
import { DateInput } from './DateInput';
import { Field } from './Field';

const KINDS: Array<[PeriodKind, string]> = [
  ['all', 'Tất cả thời gian'],
  ['month', 'Theo tháng'],
  ['quarter', 'Theo quý'],
  ['year', 'Theo năm'],
  ['range', 'Tự chọn ngày'],
];

/** Chọn kỳ theo tháng, quý, năm hoặc khoảng ngày. Hai ô ngày luôn hiện kỳ đang xem và gõ đè được. */
export const PeriodPicker: React.FC<{
  value: Period;
  firstYear: number;
  onChange: (period: Period) => void;
}> = ({ value, firstYear, onChange }) => {
  const errors = checkPeriod(value);
  const byCalendar = value.kind === 'month' || value.kind === 'quarter' || value.kind === 'year';
  const year = value.from.slice(0, 4);
  const month = value.from.slice(5, 7);
  const day = isValidDateInput(value.from) ? value.from : undefined;
  const lastYear = Number(todayIso().slice(0, 4));
  const earliest = byCalendar ? Math.min(firstYear, Number(year)) : firstYear;
  const latest = byCalendar ? Math.max(lastYear, Number(year)) : lastYear;
  const years = Array.from({ length: latest - earliest + 1 }, (_, i) => String(latest - i));

  return (
    <>
      <Field label="Kỳ xem" className="w-40 min-w-0">
        <select
          value={value.kind}
          onChange={(e) => {
            const kind = e.target.value as PeriodKind;
            onChange(kind === 'range' ? { ...value, kind } : periodAround(kind, day));
          }}
          className="heritage-input"
        >
          {KINDS.map(([kind, label]) => (
            <option key={kind} value={kind}>
              {label}
            </option>
          ))}
        </select>
      </Field>
      {value.kind === 'month' && (
        <Field label="Tháng" className="w-28 min-w-0">
          <select
            value={month}
            onChange={(e) => onChange(periodAround('month', `${year}-${e.target.value}-01`))}
            className="heritage-input"
          >
            {Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0')).map((m) => (
              <option key={m} value={m}>
                Tháng {Number(m)}
              </option>
            ))}
          </select>
        </Field>
      )}
      {value.kind === 'quarter' && (
        <Field label="Quý" className="w-24 min-w-0">
          <select
            value={quarterOf(value.from)}
            onChange={(e) =>
              onChange(
                periodAround(
                  'quarter',
                  `${year}-${String(Number(e.target.value) * 3).padStart(2, '0')}-01`
                )
              )
            }
            className="heritage-input"
          >
            {[1, 2, 3, 4].map((q) => (
              <option key={q} value={q}>
                Quý {q}
              </option>
            ))}
          </select>
        </Field>
      )}
      {byCalendar && (
        <Field label="Năm" className="w-24 min-w-0">
          <select
            value={year}
            onChange={(e) => onChange(periodAround(value.kind, `${e.target.value}-${month}-01`))}
            className="heritage-input"
          >
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </Field>
      )}
      <Field label="Từ ngày" className="w-36 min-w-0" error={errors.from}>
        <DateInput
          value={value.from}
          onChange={(from) => onChange({ kind: 'range', from, to: value.to })}
        />
      </Field>
      <Field label="Đến ngày" className="w-36 min-w-0" error={errors.to}>
        <DateInput
          value={value.to}
          onChange={(to) => onChange({ kind: 'range', from: value.from, to })}
        />
      </Field>
    </>
  );
};
