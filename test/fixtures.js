'use strict';
// 2026-11-01 ~ 2027-04-30 법정공휴일 (supabase/seed_holidays.sql과 같은 값)
const PUBLIC_HOLIDAYS = {
  '2026-12-25': '기독탄신일',
  '2027-01-01': '1월 1일',
  '2027-02-06': '설 연휴',
  '2027-02-07': '설날',
  '2027-02-08': '설 연휴',
  '2027-02-09': '설 연휴 대체공휴일',
  '2027-03-01': '3·1절',
};

function course(records = {}) {
  return { courseStart: '2026-11-02', courseEnd: '2027-04-30', records };
}

module.exports = { PUBLIC_HOLIDAYS, course };
