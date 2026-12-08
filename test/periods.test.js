'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const Calc = require('../calc.js');

test('mid-month start: monthly periods with a partial last period', () => {
  assert.deepEqual(Calc.unitPeriods('2026-11-02', '2027-04-30'), [
    { index: 0, start: '2026-11-02', end: '2026-12-01', partial: false },
    { index: 1, start: '2026-12-02', end: '2027-01-01', partial: false },
    { index: 2, start: '2027-01-02', end: '2027-02-01', partial: false },
    { index: 3, start: '2027-02-02', end: '2027-03-01', partial: false },
    { index: 4, start: '2027-03-02', end: '2027-04-01', partial: false },
    { index: 5, start: '2027-04-02', end: '2027-04-30', partial: true },
  ]);
});

test('first-of-month start: last period ends exactly on course end and is not partial', () => {
  const periods = Calc.unitPeriods('2026-11-01', '2027-04-30');
  assert.equal(periods.length, 6);
  assert.deepEqual(periods[5], { index: 5, start: '2027-04-01', end: '2027-04-30', partial: false });
});

test('31st start: clamps to month end without drifting', () => {
  assert.deepEqual(Calc.unitPeriods('2027-01-31', '2027-04-30'), [
    { index: 0, start: '2027-01-31', end: '2027-02-27', partial: false },
    { index: 1, start: '2027-02-28', end: '2027-03-30', partial: false },
    { index: 2, start: '2027-03-31', end: '2027-04-29', partial: false },
    { index: 3, start: '2027-04-30', end: '2027-04-30', partial: true },
  ]);
});

test('single-day course is one partial period', () => {
  assert.deepEqual(Calc.unitPeriods('2026-11-02', '2026-11-02'),
    [{ index: 0, start: '2026-11-02', end: '2026-11-02', partial: true }]);
});
