'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const Calc = require('../calc.js');
const { PUBLIC_HOLIDAYS, course } = require('./fixtures.js');

test('leave is earned the day after a full period ends', () => {
  assert.equal(Calc.leaveSummary(course(), PUBLIC_HOLIDAYS, '2026-12-01').earned, 0);
  assert.equal(Calc.leaveSummary(course(), PUBLIC_HOLIDAYS, '2026-12-02').earned, 1);
});

test('partial last period earns nothing', () => {
  const s = Calc.leaveSummary(course(), PUBLIC_HOLIDAYS, '2027-04-30');
  assert.equal(s.earned, 5);
  assert.equal(s.totalEarnable, 5);
  const short = { courseStart: '2026-11-02', courseEnd: '2026-11-30', records: {} };
  assert.equal(Calc.leaveSummary(short, PUBLIC_HOLIDAYS, '2026-12-08').totalEarnable, 0);
});

test('leave used before it is earned is flagged', () => {
  const s = Calc.leaveSummary(course({ '2026-11-20': 'leave' }), PUBLIC_HOLIDAYS, '2026-12-08');
  assert.deepEqual(s, { earned: 1, totalEarnable: 5, used: 1, planned: 0, remaining: 0, overdrawn: ['2026-11-20'] });
});

test('future leave counts as planned, not used', () => {
  const s = Calc.leaveSummary(course({ '2026-12-10': 'leave' }), PUBLIC_HOLIDAYS, '2026-12-08');
  assert.deepEqual(s, { earned: 1, totalEarnable: 5, used: 0, planned: 1, remaining: 1, overdrawn: [] });
});

test('second leave in the same earning window is flagged', () => {
  const s = Calc.leaveSummary(course({ '2026-12-03': 'leave', '2026-12-10': 'leave' }), PUBLIC_HOLIDAYS, '2026-12-08');
  assert.equal(s.used, 1);
  assert.equal(s.planned, 1);
  assert.equal(s.remaining, 0);
  assert.deepEqual(s.overdrawn, ['2026-12-10']);
});

test('leave recorded on a holiday is ignored', () => {
  const s = Calc.leaveSummary(course({ '2026-12-25': 'leave' }), PUBLIC_HOLIDAYS, '2026-12-28');
  assert.equal(s.used, 0);
});

test('upcomingHolidays lists weekday holidays from today until course end', () => {
  assert.deepEqual(Calc.upcomingHolidays(course(), PUBLIC_HOLIDAYS, '2026-12-08'), [
    { date: '2026-12-25', name: '기독탄신일' },
    { date: '2027-01-01', name: '1월 1일' },
    { date: '2027-02-08', name: '설 연휴' },
    { date: '2027-02-09', name: '설 연휴 대체공휴일' },
    { date: '2027-03-01', name: '3·1절' },
  ]);
  assert.equal(Calc.upcomingHolidays(course(), PUBLIC_HOLIDAYS, '2026-12-08', 2).length, 2);
  assert.deepEqual(Calc.upcomingHolidays(course(), PUBLIC_HOLIDAYS, '2027-03-02'), []);
});
