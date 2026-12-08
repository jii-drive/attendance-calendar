// 교육 출결 달력 계산 로직 (순수 함수, DOM·네트워크 없음)
// 브라우저: 전역 Calc / Node: module.exports
(function (root) {
  'use strict';
  const Calc = {};

  // --- 날짜 유틸 ('YYYY-MM-DD' 문자열, 로컬 날짜 기준) ---
  function pad(n) { return String(n).padStart(2, '0'); }

  Calc.toKey = function (y, m, d) { return `${y}-${pad(m)}-${pad(d)}`; };

  Calc.parseKey = function (key) {
    const [y, m, d] = key.split('-').map(Number);
    return { y, m, d };
  };

  Calc.daysInMonth = function (y, m) { return new Date(y, m, 0).getDate(); };

  Calc.addDays = function (key, n) {
    const { y, m, d } = Calc.parseKey(key);
    const dt = new Date(y, m - 1, d + n);
    return Calc.toKey(dt.getFullYear(), dt.getMonth() + 1, dt.getDate());
  };

  Calc.dayOfWeek = function (key) {
    const { y, m, d } = Calc.parseKey(key);
    return new Date(y, m - 1, d).getDay();
  };

  // key의 k개월 뒤. 해당 월에 같은 날이 없으면 말일.
  Calc.addMonthsClamped = function (key, k) {
    const { y, m, d } = Calc.parseKey(key);
    const total = y * 12 + (m - 1) + k;
    const ny = Math.floor(total / 12);
    const nm = (total % 12) + 1;
    return Calc.toKey(ny, nm, Math.min(d, Calc.daysInMonth(ny, nm)));
  };

  Calc.eachDay = function (start, end) {
    const out = [];
    for (let k = start; k <= end; k = Calc.addDays(k, 1)) out.push(k);
    return out;
  };

  Calc.todayKey = function (now = new Date()) {
    return Calc.toKey(now.getFullYear(), now.getMonth() + 1, now.getDate());
  };

  // --- 휴일과 훈련일 ---
  Calc.mergeHolidays = function (publicHolidays, userHolidays) {
    return Object.assign({}, publicHolidays || {}, userHolidays || {});
  };

  Calc.isWorkday = function (key, holidays) {
    const w = Calc.dayOfWeek(key);
    return w !== 0 && w !== 6 && !holidays[key];
  };

  Calc.trainingDaysBetween = function (start, end, holidays) {
    return Calc.eachDay(start, end).filter((k) => Calc.isWorkday(k, holidays));
  };

  // --- 단위기간: 개강일부터 1개월씩, 마지막은 종강일에서 잘림 ---
  Calc.unitPeriods = function (courseStart, courseEnd) {
    const out = [];
    for (let i = 0; ; i++) {
      const start = Calc.addMonthsClamped(courseStart, i);
      if (start > courseEnd) break;
      const naturalEnd = Calc.addDays(Calc.addMonthsClamped(courseStart, i + 1), -1);
      const partial = naturalEnd > courseEnd;
      out.push({ index: i, start, end: partial ? courseEnd : naturalEnd, partial });
    }
    return out;
  };

  // --- exports ---
  if (typeof module === 'object' && module.exports) module.exports = Calc;
  else root.Calc = Calc;
})(typeof globalThis !== 'undefined' ? globalThis : this);
