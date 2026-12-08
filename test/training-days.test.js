'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const Calc = require('../calc.js');
const { PUBLIC_HOLIDAYS } = require('./fixtures.js');

test('mergeHolidays combines public and user holidays, user name wins on same date', () => {
  const merged = Calc.mergeHolidays({ '2026-12-25': '기독탄신일' },
    { '2026-12-24': '기관 휴강', '2026-12-25': '내 휴일' });
  assert.deepEqual(merged, { '2026-12-24': '기관 휴강', '2026-12-25': '내 휴일' });
});

test('isWorkday excludes weekends and holidays', () => {
  assert.equal(Calc.isWorkday('2026-12-24', PUBLIC_HOLIDAYS), true);
  assert.equal(Calc.isWorkday('2026-12-25', PUBLIC_HOLIDAYS), false);
  assert.equal(Calc.isWorkday('2026-12-26', PUBLIC_HOLIDAYS), false);
  assert.equal(Calc.isWorkday('2026-12-27', PUBLIC_HOLIDAYS), false);
});

test('trainingDaysBetween counts December 2026 weekdays minus Christmas', () => {
  assert.equal(Calc.trainingDaysBetween('2026-12-01', '2026-12-31', PUBLIC_HOLIDAYS).length, 22);
});

test('trainingDaysBetween also excludes user holidays', () => {
  const holidays = Calc.mergeHolidays(PUBLIC_HOLIDAYS, { '2026-12-24': '기관 휴강' });
  assert.equal(Calc.trainingDaysBetween('2026-12-01', '2026-12-31', holidays).length, 21);
});

test('trainingDaysBetween includes both ends', () => {
  assert.deepEqual(Calc.trainingDaysBetween('2026-11-02', '2026-11-03', {}), ['2026-11-02', '2026-11-03']);
});
