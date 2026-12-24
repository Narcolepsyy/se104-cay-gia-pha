import assert from 'node:assert/strict';
import test from 'node:test';
import { axisTicks, chartNumber, moneyScale } from '../../src/utils/chartScale.js';
import { balanceAt, cashFlow, sumOf, type CashEntry } from '../../src/utils/fund.js';
import { ALL_TIME, periodAround, timeGroups, type Period } from '../../src/utils/period.js';

const LEDGER: CashEntry[] = [
  { type: 'thu', date: '2024-11-20', amount: 10_000_000 },
  { type: 'thu', date: '2025-02-01', amount: 5_000_000 },
  { type: 'chi', date: '2025-02-10', amount: 2_000_000 },
  { type: 'thu', date: '2025-02-28', amount: 750_000 },
  { type: 'chi', date: '2025-05-31', amount: 1_250_000 },
  { type: 'thu', date: '2026-01-01', amount: 20_000_000 },
  { type: 'chi', date: '2026-12-24', amount: 3_333_333 },
];
const [FIRST, TODAY] = ['2024-11-20', '2026-12-24'];
const range = (from: string, to: string): Period => ({ kind: 'range', from, to });
const flowOf = (period: Period) => cashFlow(LEDGER, timeGroups(period, FIRST, TODAY));

test('Khoảng ngày trong một tháng: chỉ vẽ các tuần đã chọn, tồn quỹ đúng tới ngày cuối', () => {
  assert.deepEqual(flowOf(range('2025-02-01', '2025-02-07')), [
    { label: '01–07/02', thu: 5_000_000, chi: 0, balance: 15_000_000 },
  ]);
  assert.deepEqual(
    flowOf(range('2025-02-05', '2025-02-10')).map((g) => [g.label, g.balance]),
    [
      ['05–07/02', 15_000_000],
      ['08–10/02', 13_000_000],
    ]
  );
  assert.deepEqual(
    flowOf(range('2025-02-10', '2025-02-10')).map((g) => [g.label, g.chi, g.balance]),
    [['10/02', 2_000_000, 13_000_000]]
  );
});

test('Cột hai đầu của kỳ dài hơn cũng bị cắt đúng ngày đã chọn', () => {
  assert.deepEqual(
    flowOf(range('2025-02-10', '2025-05-30')).map((g) => [g.label, g.chi, g.balance]),
    [
      ['10–28/02', 2_000_000, 13_750_000],
      ['T3', 0, 13_750_000],
      ['T4', 0, 13_750_000],
      ['01–30/05', 0, 13_750_000],
    ]
  );
  const quarters = flowOf(range('2024-11-25', '2026-02-15'));
  assert.equal(quarters[0].label, '25/11–31/12 2024');
  assert.equal(quarters.at(-1)!.label, '01/01–15/02 2026');
});

test('Kỳ tròn tháng, quý, năm giữ nhãn ngắn', () => {
  assert.deepEqual(
    flowOf(periodAround('month', '2025-02-10')).map((g) => g.label),
    ['01–07/02', '08–14/02', '15–21/02', '22–28/02']
  );
  assert.deepEqual(
    flowOf(periodAround('quarter', '2025-02-10')).map((g) => g.label),
    ['T1 2025', 'T2', 'T3']
  );
  const firstYear = flowOf(periodAround('year', '2024-11-20'));
  assert.equal(firstYear.length, 12, 'Cả năm đã chọn, kể cả các tháng trước phiếu đầu tiên');
  assert.deepEqual([firstYear[0].label, firstYear[0].balance], ['T1 2024', 0]);
  assert.deepEqual(
    flowOf(ALL_TIME).map((g) => g.label),
    ['Quý 4 2024', 'Quý 1 2025', 'Quý 2', 'Quý 3', 'Quý 4', 'Quý 1 2026', 'Quý 2', 'Quý 3', 'Quý 4']
  );
});

test('Kỳ ở tương lai hoặc khoảng tự chọn trước phiếu đầu tiên thì không vẽ cột', () => {
  assert.deepEqual(flowOf(range('2027-01-01', '2027-12-31')), []);
  assert.deepEqual(flowOf(range('2020-01-01', '2020-12-31')), []);
});

test('Kỳ bất kỳ: tổng các cột bằng tổng của sổ, cột cuối bằng tồn cuối kỳ', () => {
  const days = [
    '',
    '1800-01-01',
    '2024-11-20',
    '2024-12-31',
    '2025-02-01',
    '2025-02-07',
    '2025-02-10',
    '2025-02-28',
    '2025-05-31',
    '2025-08-15',
    '2026-01-01',
    '2026-12-24',
    '2999-12-31',
  ];
  for (const from of days) {
    for (const to of days) {
      if (from && to && from > to) continue;
      const period = range(from, to);
      const groups = timeGroups(period, FIRST, TODAY);
      const inside = LEDGER.filter((e) => (!from || e.date >= from) && (!to || e.date <= to));
      const flow = cashFlow(LEDGER, groups);
      const name = `${from || '…'} → ${to || '…'}`;
      assert.ok(groups.length <= 12, name);
      assert.equal(
        flow.reduce((sum, g) => sum + g.thu, 0),
        sumOf(inside, 'thu'),
        name
      );
      assert.equal(
        flow.reduce((sum, g) => sum + g.chi, 0),
        sumOf(inside, 'chi'),
        name
      );
      for (const group of groups) {
        assert.ok((!from || group.from >= from) && (!to || group.to <= to), name);
        assert.ok(group.from <= group.to, name);
      }
      if (flow.length === 0) continue;
      const opening = from ? balanceAt(LEDGER, from, false) : 0;
      const closing = opening + sumOf(inside, 'thu') - sumOf(inside, 'chi');
      assert.equal(flow.at(-1)!.balance, closing, name);
    }
  }
});

test('Số trên biểu đồ ngắn mà không làm mất số nhỏ', () => {
  assert.equal(chartNumber(35.25), '35,25');
  assert.equal(chartNumber(151.234), '151,23');
  assert.equal(chartNumber(1250.6), '1.251');
  assert.equal(chartNumber(0.001), '<0,01');
  assert.equal(chartNumber(0), '0');
  assert.equal(moneyScale([500, 999_000]).unit, 'nghìn đồng');
  assert.equal(moneyScale([1_000_000]).unit, 'triệu đồng');
  assert.equal(moneyScale([35_000_000_000, 5000]).unit, 'tỷ đồng');
  assert.deepEqual(axisTicks([0, 0], true), [0, 1]);
  assert.deepEqual(axisTicks([0.001], false), [0, 0.01]);
  assert.equal(axisTicks([27.5, 12.25], false).at(-1), 30);
});
