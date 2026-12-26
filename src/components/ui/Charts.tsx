import React from 'react';
import { CARVED_COLUMN, CARVED_MARK } from '../../utils/carved';
import { axisTicks, chartNumber } from '../../utils/chartScale';

/** Biểu đồ vẽ bằng khối HTML nên theo màu nền sáng, tối, cỡ chữ lớn và in ra được như phần còn lại. */

const exact = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 6 });

const ChartFrame: React.FC<{
  title: string;
  unit: string;
  note?: string;
  children: React.ReactNode;
}> = ({ title, unit, note, children }) => (
  <figure className="print-chart min-w-0">
    <figcaption className="mb-3">
      <span className="text-sm font-bold text-strong">{title}</span>
      <span className="text-sm text-muted"> (đơn vị: {unit})</span>
    </figcaption>
    {children}
    {note && <p className="mt-2 text-sm text-muted">{note}</p>}
  </figure>
);

/** Các phần của nhãn "1970–1974" được phép nằm trên hai dòng. */
const labelParts = (label: string) => label.split(/(?<=–)/);

/** Số ký tự của phần dài nhất không xuống dòng được. */
const longestWord = (texts: string[]) =>
  Math.max(0, ...texts.flatMap((text) => text.split(/\s|(?<=–)/)).map((word) => word.length));

/**
 * Biểu đồ cột theo thời gian. `color` là số thứ tự màu dãy trong index.css, giữ cố định cho mỗi loại số liệu.
 * Một dãy thì số ghi trên đầu cột. Nhiều dãy thì số nằm ở các hàng dưới trục, thẳng với nhóm cột của nó,
 * nên không bị cột bên cạnh che. Khung quá hẹp thì biểu đồ cuộn ngang, chữ không dính vào nhau.
 */
export const ColumnChart: React.FC<{
  title: string;
  unit: string;
  note?: string;
  wholeNumbers?: boolean;
  series: Array<{ name: string; color: number }>;
  groups: Array<{ label: string; values: number[] }>;
}> = ({ title, unit, note, wholeNumbers = false, series, groups }) => {
  const values = groups.flatMap((group) => group.values);
  const ticks = axisTicks(values, wholeNumbers);
  const [low, high] = [ticks[0], ticks[ticks.length - 1]];
  const percent = (value: number) => ((value - low) / (high - low)) * 100;
  const zero = percent(0);
  const single = series.length === 1;

  const slotWidth = `${longestWord([...groups.map((g) => g.label), ...values.map(chartNumber)])}ch + 0.75rem`;
  const axisWidth = single
    ? `${longestWord(ticks.map(chartNumber))}ch + 0.75rem`
    : `${Math.max(...series.map((s) => s.name.length))}ch + 2rem`;

  /** Một hàng: phần đầu đứng yên khi cuộn ngang, sau đó mỗi nhóm cột một ô rộng bằng nhau. */
  const row = (
    head: React.ReactNode,
    cell: (group: (typeof groups)[number]) => React.ReactNode,
    className = ''
  ) => (
    <div className={`flex ${className}`}>
      <div className="sticky left-0 z-10 shrink-0 bg-panel" style={{ width: `calc(${axisWidth})` }}>
        {head}
      </div>
      {groups.map((group, i) => (
        <div key={i} className="min-w-0 flex-1 text-center leading-tight">
          {cell(group)}
        </div>
      ))}
    </div>
  );

  return (
    <ChartFrame title={title} unit={unit} note={note}>
      <div className="chart-plot relative overflow-x-auto text-xs tabular-nums text-normal print:overflow-visible">
        {values.every((value) => value === 0) && (
          <p className="absolute inset-x-0 top-20 text-center text-sm text-muted">
            Không có số liệu trong khoảng này.
          </p>
        )}
        {/* Chừa phía trên cho số ghi trên cột cao nhất */}
        <div
          className="pt-5"
          style={{ minWidth: `calc(${axisWidth} + ${groups.length} * (${slotWidth}))` }}
        >
          <div className="relative">
            {ticks.map((tick) => (
              <div
                key={tick}
                className={`absolute right-0 border-t ${tick === 0 ? 'border-line-strong' : 'border-line'}`}
                style={{ bottom: `${percent(tick)}%`, left: `calc(${axisWidth})` }}
              />
            ))}
            {row(
              ticks.map((tick) => (
                <span
                  key={tick}
                  className="absolute right-2 translate-y-1/2 leading-none text-muted"
                  style={{ bottom: `${percent(tick)}%` }}
                >
                  {chartNumber(tick)}
                </span>
              )),
              (group) => (
                <div
                  className="relative mx-auto flex h-full w-[70%] justify-center gap-0.5"
                  title={`${group.label}: ${series.map((s, i) => `${s.name} ${exact.format(group.values[i])}`).join(', ')} (${unit})`}
                >
                  {/* Bỏ dãy bằng 0 để cột còn lại đứng giữa, ngay trên nhãn của nó */}
                  {group.values.map((value, i) =>
                    value === 0 ? null : (
                      <div key={series[i].name} className="relative h-full min-w-0 max-w-6 flex-1">
                        <div
                          className="chart-mark absolute inset-x-0 min-h-0.5"
                          data-series={series[i].color}
                          style={{
                            clipPath: CARVED_COLUMN[i],
                            bottom: `${Math.min(zero, percent(value))}%`,
                            height: `${Math.abs(percent(value) - zero)}%`,
                          }}
                        />
                        {single && (
                          <span
                            className="absolute left-1/2 -translate-x-1/2 whitespace-nowrap font-semibold text-strong"
                            style={{ bottom: `calc(${Math.max(zero, percent(value))}% + 3px)` }}
                          >
                            {chartNumber(value)}
                          </span>
                        )}
                      </div>
                    )
                  )}
                </div>
              ),
              'h-44'
            )}
          </div>
          {row(
            null,
            (group) =>
              labelParts(group.label).map((part) => (
                <React.Fragment key={part}>
                  {part}
                  <wbr />
                </React.Fragment>
              )),
            'pt-1.5'
          )}
          {!single &&
            series.map((item, i) => (
              <React.Fragment key={item.name}>
                {row(
                  <span className="flex items-center gap-1.5 leading-tight">
                    <span
                      className="chart-mark h-2.5 w-2.5 shrink-0 rounded-[2px]"
                      data-series={item.color}
                    />
                    {item.name}
                  </span>,
                  ({ values: numbers }) => (
                    <span className={numbers[i] === 0 ? 'text-muted' : 'font-semibold text-strong'}>
                      {chartNumber(numbers[i])}
                    </span>
                  ),
                  `border-t border-line py-0.5 ${i === 0 ? 'mt-1.5' : ''}`
                )}
              </React.Fragment>
            ))}
        </div>
      </div>
    </ChartFrame>
  );
};

/** Biểu đồ thanh ngang để so sánh các loại với nhau. */
export const BarChart: React.FC<{
  title: string;
  unit: string;
  note?: string;
  rows: Array<{ label: string; value: number }>;
}> = ({ title, unit, note, rows }) => {
  const top = Math.max(1, ...rows.map((row) => row.value));
  return (
    <ChartFrame title={title} unit={unit} note={note}>
      <dl className="grid max-w-2xl gap-y-2 text-sm">
        {rows.map((row) => (
          <div key={row.label}>
            <dt className="text-normal">{row.label}</dt>
            <dd className="mt-0.5 flex items-center gap-2 border-l border-line-strong">
              {row.value > 0 && (
                <span
                  className="chart-mark h-4 min-w-0.5"
                  data-series={0}
                  style={{ clipPath: CARVED_MARK[0], width: `calc((100% - 3.5rem) * ${row.value / top})` }}
                />
              )}
              <span className="font-semibold tabular-nums text-strong">
                {chartNumber(row.value)}
              </span>
            </dd>
          </div>
        ))}
      </dl>
    </ChartFrame>
  );
};
