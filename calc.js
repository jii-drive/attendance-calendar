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

  // --- 출석 판정: 80% 이상, 정수 비교로 부동소수 오차 방지 ---
  Calc.judge = function (trainingDays, converted) {
    return {
      trainingDays,
      converted,
      rate: trainingDays === 0 ? null : (trainingDays - converted) / trainingDays,
      ok: (trainingDays - converted) * 5 >= trainingDays * 4,
      remainingAbsences: Math.floor(trainingDays / 5) - converted,
    };
  };

  // 지각·조퇴 환산: 1회만 있어도 결석 1회, 3회마다 1회 (올림)
  Calc.convertLateEarly = function (count) { return Math.ceil(count / 3); };

  function countStatuses(days, records) {
    const counts = { absent: 0, late: 0, early: 0, leave: 0 };
    for (const k of days) {
      const s = records[k];
      if (s && Object.prototype.hasOwnProperty.call(counts, s)) counts[s]++;
    }
    return counts;
  }

  // 단위기간 판정: 그 기간의 지각·조퇴만 모아 환산한다
  Calc.periodStats = function (period, records, holidays) {
    const days = Calc.trainingDaysBetween(period.start, period.end, holidays);
    const counts = countStatuses(days, records);
    const converted = counts.absent + Calc.convertLateEarly(counts.late + counts.early);
    return Object.assign({}, period, counts, Calc.judge(days.length, converted));
  };

  // 전체 과정: 과정 전체의 지각·조퇴를 합산해 한 번에 환산한다 (3월 조퇴 1 + 5월 조퇴 1 → 2회 → 결석 1)
  Calc.courseStats = function (course, holidays) {
    const periods = Calc.unitPeriods(course.courseStart, course.courseEnd)
      .map((p) => Calc.periodStats(p, course.records, holidays));
    const days = Calc.trainingDaysBetween(course.courseStart, course.courseEnd, holidays);
    const counts = countStatuses(days, course.records);
    const converted = counts.absent + Calc.convertLateEarly(counts.late + counts.early);
    return Object.assign({ periods }, counts, Calc.judge(days.length, converted));
  };

  // --- 연차: 부분 기간이 아닌 단위기간이 끝난 다음 날 1일 적립 ---
  Calc.leaveSummary = function (course, holidays, today) {
    const full = Calc.unitPeriods(course.courseStart, course.courseEnd).filter((p) => !p.partial);
    const earnedAsOf = (key) => full.filter((p) => p.end < key).length;
    const dates = Object.keys(course.records)
      .filter((k) => course.records[k] === 'leave'
        && k >= course.courseStart && k <= course.courseEnd
        && Calc.isWorkday(k, holidays))
      .sort();
    const used = dates.filter((k) => k <= today).length;
    const earned = earnedAsOf(today);
    return {
      earned,
      totalEarnable: full.length,
      used,
      planned: dates.length - used,
      remaining: earned - used,
      overdrawn: dates.filter((k, i) => earnedAsOf(k) < i + 1),
    };
  };

  // --- 다가오는 평일 빨간날 (오늘 ~ 종강일) ---
  Calc.upcomingHolidays = function (course, holidays, today, limit = 5) {
    return Object.keys(holidays)
      .filter((k) => k >= today && k >= course.courseStart && k <= course.courseEnd)
      .filter((k) => { const w = Calc.dayOfWeek(k); return w !== 0 && w !== 6; })
      .sort()
      .slice(0, limit)
      .map((k) => ({ date: k, name: holidays[k] }));
  };

  // --- exports ---
  if (typeof module === 'object' && module.exports) module.exports = Calc;
  else root.Calc = Calc;
})(typeof globalThis !== 'undefined' ? globalThis : this);
