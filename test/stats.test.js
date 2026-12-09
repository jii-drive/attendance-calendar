'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const Calc = require('../calc.js');
const { PUBLIC_HOLIDAYS, course } = require('./fixtures.js');

const periods = Calc.unitPeriods('2026-11-02', '2027-04-30');

test('judge: exactly 80% passes', () => {
  assert.deepEqual(Calc.judge(20, 4),
    { trainingDays: 20, converted: 4, rate: 0.8, ok: true, remainingAbsences: 0 });
});

test('judge: below 80% fails with negative remaining', () => {
  assert.deepEqual(Calc.judge(20, 5),
    { trainingDays: 20, converted: 5, rate: 0.75, ok: false, remainingAbsences: -1 });
  assert.equal(Calc.judge(22, 5).ok, false);
  assert.equal(Calc.judge(22, 4).ok, true);
});

test('judge: zero training days has no rate and passes', () => {
  assert.deepEqual(Calc.judge(0, 0),
    { trainingDays: 0, converted: 0, rate: null, ok: true, remainingAbsences: 0 });
});

test('periodStats: late/early round up — 1 to 3 = 1 converted absence', () => {
  const one = Calc.periodStats(periods[0], { '2026-11-03': 'late' }, PUBLIC_HOLIDAYS);
  assert.equal(one.converted, 1);
  const three = Calc.periodStats(periods[0],
    { '2026-11-03': 'late', '2026-11-04': 'late', '2026-11-05': 'early' }, PUBLIC_HOLIDAYS);
  assert.equal(three.trainingDays, 22);
  assert.equal(three.late, 2);
  assert.equal(three.early, 1);
  assert.equal(three.converted, 1);
  assert.equal(three.remainingAbsences, 3);
  assert.equal(three.start, '2026-11-02');
  const four = Calc.periodStats(periods[0],
    { '2026-11-03': 'late', '2026-11-04': 'late', '2026-11-05': 'early', '2026-11-06': 'late', '2026-11-09': 'absent' },
    PUBLIC_HOLIDAYS);
  assert.equal(four.converted, 3); // 결석 1 + 지각·조퇴 4회 → 2
});

test('periodStats: late counts do not carry over to the next period', () => {
  const records = { '2026-11-30': 'late', '2026-12-01': 'late', '2026-12-02': 'late' };
  const p0 = Calc.periodStats(periods[0], records, PUBLIC_HOLIDAYS);
  const p1 = Calc.periodStats(periods[1], records, PUBLIC_HOLIDAYS);
  assert.equal(p0.late, 2);
  assert.equal(p0.converted, 1);
  assert.equal(p1.late, 1);
  assert.equal(p1.converted, 1);
});

test('periodStats: records on weekends and holidays are ignored, leave is not absence', () => {
  const s0 = Calc.periodStats(periods[0], { '2026-11-07': 'absent', '2026-11-10': 'leave' }, PUBLIC_HOLIDAYS);
  assert.equal(s0.absent, 0);
  assert.equal(s0.leave, 1);
  assert.equal(s0.converted, 0);
  const s1 = Calc.periodStats(periods[1], { '2026-12-25': 'absent' }, PUBLIC_HOLIDAYS);
  assert.equal(s1.trainingDays, 21);
  assert.equal(s1.absent, 0);
});

test('courseStats: course rate pools late/early over the whole course, rounding up', () => {
  const s = Calc.courseStats(course({
    '2026-11-03': 'absent',
    '2027-03-03': 'early', '2027-04-07': 'early',
  }), PUBLIC_HOLIDAYS);
  assert.deepEqual(s.periods.map((p) => p.trainingDays), [22, 21, 21, 17, 23, 21]);
  assert.equal(s.trainingDays, 125);
  assert.deepEqual([s.absent, s.late, s.early], [1, 0, 2]);
  assert.equal(s.converted, 2); // 결석 1 + 조퇴 2회(전체 합산) → 1
  assert.equal(s.ok, true);
  assert.equal(s.periods[0].converted, 1);
  assert.equal(s.periods[4].converted, 1);
  assert.equal(s.periods[5].converted, 1);
});

test('courseStats: four late/early across periods = 2 converted for the course', () => {
  const s = Calc.courseStats(course({
    '2026-11-03': 'late', '2026-12-03': 'late', '2027-01-05': 'early', '2027-02-03': 'late',
  }), PUBLIC_HOLIDAYS);
  assert.equal(s.converted, 2);
  assert.equal(s.periods.reduce((n, p) => n + p.converted, 0), 4);
});
