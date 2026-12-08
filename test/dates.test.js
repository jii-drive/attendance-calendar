'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const Calc = require('../calc.js');

test('toKey pads month and day', () => {
  assert.equal(Calc.toKey(2026, 1, 5), '2026-01-05');
});

test('parseKey splits into numbers', () => {
  assert.deepEqual(Calc.parseKey('2027-02-09'), { y: 2027, m: 2, d: 9 });
});

test('daysInMonth handles February and leap years', () => {
  assert.equal(Calc.daysInMonth(2027, 2), 28);
  assert.equal(Calc.daysInMonth(2028, 2), 29);
  assert.equal(Calc.daysInMonth(2026, 12), 31);
});

test('addDays crosses month and year boundaries', () => {
  assert.equal(Calc.addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(Calc.addDays('2027-03-01', -1), '2027-02-28');
});

test('dayOfWeek returns 0=Sun..6=Sat', () => {
  assert.equal(Calc.dayOfWeek('2026-12-08'), 2);
  assert.equal(Calc.dayOfWeek('2027-02-06'), 6);
  assert.equal(Calc.dayOfWeek('2027-02-07'), 0);
});

test('addMonthsClamped clamps to month end and always counts from the original date', () => {
  assert.equal(Calc.addMonthsClamped('2027-01-31', 1), '2027-02-28');
  assert.equal(Calc.addMonthsClamped('2027-01-31', 2), '2027-03-31');
  assert.equal(Calc.addMonthsClamped('2028-01-31', 1), '2028-02-29');
  assert.equal(Calc.addMonthsClamped('2026-11-15', 3), '2027-02-15');
});

test('eachDay lists every date inclusive', () => {
  assert.deepEqual(Calc.eachDay('2026-12-30', '2027-01-02'),
    ['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02']);
});

test('todayKey uses local date', () => {
  assert.equal(Calc.todayKey(new Date(2026, 11, 8, 23, 59)), '2026-12-08');
});
