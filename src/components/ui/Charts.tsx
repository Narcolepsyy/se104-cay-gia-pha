import React from 'react';

/** Biểu đồ vẽ bằng khối HTML nên theo màu nền sáng, tối, cỡ chữ lớn và in ra được như phần còn lại. */

const plain = (value: number) =>
  new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 }).format(value);

/** Các mốc tròn (1, 2, 5, 10...) phủ hết khoảng giá trị, luôn có mốc 0. */
function axisTicks(values: number[], wholeNumbers: boolean): number[] {
  const top = Math.max(0, ...values);
  const bottom = Math.min(0, ...values);
  const rough = (top - bottom || 1) / 4;
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const nice = [1, 2, 5, 10].map((n) => n * magnitude).find((n) => n >= rough)!;
  const step = wholeNumbers ? Math.max(1, nice) : nice;
  const [first, last] = [Math.floor(bottom / step), Math.max(1, Math.ceil(top / step))];
  return Array.from({ length: last - first + 1 }, (_, i) => (first + i) * step);
}

const ChartFrame: React.FC<{
  title: string;
  unit: string;
  note?: string;
  legend?: Array<{ name: string; color: number }>;
  children: React.ReactNode;
}> = ({ title, unit, note, legend, children }) => (
  <figure className="print-chart">
    <figcaption className="mb-3 flex flex-wrap items-baseline justify-between gap-x-5 gap-y-1.5">
      <div>
        <span className="text-sm font-bold text-strong">{title}</span>
        <span className="text-sm text-muted"> (đơn vị: {unit})</span>
      </div>
      {legend && (
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-normal">
          {legend.map((item) => (
            <span key={item.name} className="inline-flex items-center gap-1.5">
              <span className="chart-mark h-3 w-3 rounded-[2px]" data-series={item.color} />
              {item.name}
            </span>
          ))}
        </div>
      )}
    </figcaption>
    {children}
    {note && <p className="mt-2 text-sm text-muted">{note}</p>}
  </figure>
);

/** Biểu đồ cột theo thời gian. `color` là số thứ tự màu dãy trong index.css, giữ cố định cho mỗi loại số liệu. */
export const ColumnChart: React.FC<{
  title: string;
  unit: string;
  note?: string;
  wholeNumbers?: boolean;
  series: Array<{ name: string; color: number }>;
  groups: Array<{ label: string; values: number[] }>;
}> = ({ title, unit, note, wholeNumbers = false, series, groups }) => {
  const ticks = axisTicks(
    groups.flatMap((g) => g.values),
    wholeNumbers
  );
  const [low, high] = [ticks[0], ticks[ticks.length - 1]];
  const percent = (value: number) => ((value - low) / (high - low)) * 100;
  const zero = percent(0);
  const isEmpty = groups.every((group) => group.values.every((value) => value === 0));

  return (
    <ChartFrame
      title={title}
      unit={unit}
      note={note}
      legend={series.length > 1 ? series : undefined}
    >
      {/* Chừa phía trên cho số ghi trên cột cao nhất */}
      <div className="flex pt-4 text-xs tabular-nums text-normal">
        <div className="relative h-44 w-10 shrink-0" aria-hidden="true">
          {ticks.map((tick) => (
            <span
              key={tick}
              className="absolute right-2 translate-y-1/2 text-muted"
              style={{ bottom: `${percent(tick)}%` }}
            >
              {plain(tick)}
            </span>
          ))}
        </div>
        <div className="min-w-0 flex-1">
          <div className="relative h-44">
            {ticks.map((tick) => (
              <div
                key={tick}
                className={`absolute inset-x-0 border-t ${tick === 0 ? 'border-line-strong' : 'border-line'}`}
                style={{ bottom: `${percent(tick)}%` }}
              />
            ))}
            {isEmpty && (
              <p className="absolute inset-0 grid place-items-center text-sm text-muted">
                Không có số liệu trong khoảng này.
              </p>
            )}
            <div className="absolute inset-0 flex">
              {groups.map((group) => (
                <div
                  key={group.label}
                  className="flex h-full min-w-0 flex-1 justify-center gap-0.5"
                  title={`${group.label}: ${series.map((s, i) => `${s.name} ${plain(group.values[i])}`).join(', ')} (${unit})`}
                >
                  {group.values.map((value, i) => (
                    <div key={series[i].name} className="relative h-full min-w-0 max-w-9 flex-1">
                      {value !== 0 && (
                        <>
                          <div
                            className={`chart-mark absolute inset-x-0 mx-auto w-full max-w-6 ${value > 0 ? 'rounded-t-[4px]' : 'rounded-b-[4px]'}`}
                            data-series={series[i].color}
                            style={{
                              bottom: `${Math.min(zero, percent(value))}%`,
                              height: `${Math.abs(percent(value) - zero)}%`,
                            }}
                          />
                          <span
                            className="absolute left-1/2 -translate-x-1/2 whitespace-nowrap font-semibold text-strong"
                            style={{ bottom: `calc(${Math.max(zero, percent(value))}% + 1px)` }}
                          >
                            {plain(value)}
                          </span>
                        </>
                      )}
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
          <div className="mt-1.5 flex">
            {groups.map((group) => (
              <span key={group.label} className="min-w-0 flex-1 px-0.5 text-center leading-tight">
                {group.label}
              </span>
            ))}
          </div>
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
      <dl className="grid gap-y-2 text-sm">
        {rows.map((row) => (
          <div key={row.label}>
            <dt className="text-normal">{row.label}</dt>
            <dd className="mt-0.5 flex items-center gap-2 border-l border-line-strong">
              {row.value > 0 && (
                <span
                  className="chart-mark h-4 rounded-r-[4px]"
                  data-series={1}
                  style={{ width: `calc((100% - 3rem) * ${row.value / top})` }}
                />
              )}
              <span className="font-semibold tabular-nums text-strong">{plain(row.value)}</span>
            </dd>
          </div>
        ))}
      </dl>
    </ChartFrame>
  );
};
