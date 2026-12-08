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

test('periodStats: 2 late + 1 early in one period = 1 converted absence', () => {
  const s = Calc.periodStats(periods[0],
    { '2026-11-03': 'late', '2026-11-04': 'late', '2026-11-05': 'early' }, PUBLIC_HOLIDAYS);
  assert.equal(s.trainingDays, 22);
  assert.equal(s.late, 2);
  assert.equal(s.early, 1);
  assert.equal(s.converted, 1);
  assert.equal(s.remainingAbsences, 3);
  assert.equal(s.lateUntilNext, 3);
  assert.equal(s.start, '2026-11-02');
});

test('periodStats: late counts do not carry over to the next period', () => {
  const records = { '2026-11-30': 'late', '2026-12-01': 'late', '2026-12-02': 'late' };
  const p0 = Calc.periodStats(periods[0], records, PUBLIC_HOLIDAYS);
  const p1 = Calc.periodStats(periods[1], records, PUBLIC_HOLIDAYS);
  assert.equal(p0.converted, 0);
  assert.equal(p0.lateUntilNext, 1);
  assert.equal(p1.converted, 0);
  assert.equal(p1.lateUntilNext, 2);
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

test('courseStats: sums per-period converted absences over all training days', () => {
  const s = Calc.courseStats(course({
    '2026-11-03': 'absent',
    '2026-12-02': 'late', '2026-12-03': 'late', '2026-12-04': 'early',
  }), PUBLIC_HOLIDAYS);
  assert.deepEqual(s.periods.map((p) => p.trainingDays), [22, 21, 21, 17, 23, 21]);
  assert.equal(s.trainingDays, 125);
  assert.equal(s.converted, 2);
  assert.equal(s.ok, true);
  assert.equal(s.remainingAbsences, 23);
  assert.equal(s.periods[0].converted, 1);
  assert.equal(s.periods[1].converted, 1);
});
