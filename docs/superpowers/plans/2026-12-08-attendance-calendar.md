# 교육 출결 달력 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 아이디/이름/비밀번호로 로그인해, 빨간날·연차·출석률 80% 충족 여부를 보여주는 출결 달력을 만든다. 데이터는 Supabase에 저장한다.

**Architecture:** 빌드 없는 정적 HTML 앱이다(`file://`로 열림). 계산 로직은 `calc.js`의 순수 함수로 분리해 Node 내장 테스트 러너로 TDD한다. 인증과 DB는 Supabase(Postgres + RLS)가 맡고, 브라우저 코드는 `ui/api.js` 한 곳에서만 Supabase를 호출한다. 화면은 view 모듈(`ui/*-view.js`)과 이를 조율하는 `app.js`로 나뉜다.

**Tech Stack:** HTML/CSS/바닐라 JS(클래식 스크립트, 전역 네임스페이스), Node 24 `node --test`, Supabase(Postgres, Auth, RLS), supabase-js 2.120.0 (jsDelivr UMD)

**Spec:** `docs/superpowers/specs/2026-12-08-attendance-calendar-design.md`

---

## 파일 구조

| 파일 | 책임 |
|---|---|
| `package.json` | `npm test` 스크립트만 둔다(의존성 없음) |
| `calc.js` | 날짜 유틸, 훈련일, 단위기간, 출석 판정, 연차, 다가오는 빨간날. 순수 함수만 |
| `test/fixtures.js` | 테스트용 과정·공휴일 데이터 |
| `test/*.test.js` | `calc.js` 단위 테스트 |
| `supabase/schema.sql` | 테이블, RLS 정책, 컬럼 권한, 가입 트리거 |
| `supabase/seed_holidays.sql` | 법정공휴일 7건 |
| `docs/supabase-setup.md` | 사용자가 따라 할 Supabase 준비·공휴일 관리 안내 |
| `config.js` | Supabase URL·공개 키·로그인 이메일 도메인 |
| `ui/api.js` | Supabase 호출 전부(인증, 불러오기, 행 단위 저장) |
| `index.html` | 마크업, 스크립트 로드 순서 |
| `style.css` | 스타일 |
| `ui/auth-view.js` | 로그인/회원가입 폼 |
| `ui/calendar-view.js` | 월 달력, 상태 메뉴 |
| `ui/summary-view.js` | 요약 패널 |
| `ui/settings-view.js` | 과정 기간, 내 휴일, 내보내기 |
| `app.js` | 상태 보관, 낙관적 저장, 실패 시 재로딩, 렌더 조율 |

전역 이름: `Calc`, `APP_CONFIG`, `Api`, `AuthView`, `CalendarView`, `SummaryView`, `SettingsView`. `app.js`는 `window.app`를 노출한다(디버깅용).

데이터 모양(클라이언트 메모리, `app.data`):

```js
{
  profile: { loginId: 'jikim', name: '김지', courseStart: '2026-11-02', courseEnd: '2027-04-30' }, // 기간은 null 가능
  publicHolidays: { '2026-12-25': '기독탄신일', ... },
  userHolidays: { '2026-12-24': '기관 휴강' },
  records: { '2026-11-03': 'late', ... } // 'absent' | 'late' | 'early' | 'leave'
}
```

계산 함수에 넘기는 `course`: `{ courseStart, courseEnd, records }`. `holidays`: `Calc.mergeHolidays(publicHolidays, userHolidays)`.

---

### Task 1: 프로젝트 초기화

**Files:**
- Create: `package.json`, `.gitignore`

- [ ] **Step 1: git 저장소를 만들고 파일을 작성한다**

```bash
cd "/Users/jikim/Developer/261208 휴가계산기" && git init
```

`package.json`:

```json
{
  "name": "attendance-calendar",
  "version": "0.1.0",
  "private": true,
  "description": "교육 출결 달력 — 빨간날, 연차, 출석률 80% 계산",
  "scripts": {
    "test": "node --test \"test/*.test.js\""
  }
}
```

`.gitignore`:

```
.DS_Store
node_modules/
```

- [ ] **Step 2: 커밋**

```bash
git add package.json .gitignore docs/
git commit -m "chore: initialize project with spec and plan"
```

---

### Task 2: 날짜 유틸 (`calc.js` 골격)

**Files:**
- Create: `calc.js`, `test/fixtures.js`, `test/dates.test.js`

- [ ] **Step 1: 실패하는 테스트를 작성한다**

`test/fixtures.js`:

```js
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
```

`test/dates.test.js`:

```js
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
```

- [ ] **Step 2: 테스트가 실패하는지 확인한다**

Run: `npm test`
Expected: FAIL, `Cannot find module '../calc.js'`

- [ ] **Step 3: 구현한다**

`calc.js`:

```js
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

  // --- exports ---
  if (typeof module === 'object' && module.exports) module.exports = Calc;
  else root.Calc = Calc;
})(typeof globalThis !== 'undefined' ? globalThis : this);
```

- [ ] **Step 4: 테스트가 통과하는지 확인한다**

Run: `npm test`
Expected: PASS, 8 tests

- [ ] **Step 5: 커밋**

```bash
git add calc.js test/
git commit -m "feat(calc): add date utilities"
```

---

### Task 3: 훈련일과 휴일 병합

**Files:**
- Modify: `calc.js` (`// --- exports ---` 줄 바로 위에 추가)
- Create: `test/training-days.test.js`

- [ ] **Step 1: 실패하는 테스트를 작성한다**

`test/training-days.test.js`:

```js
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
```

- [ ] **Step 2: 실패 확인**

Run: `npm test`
Expected: FAIL, `Calc.mergeHolidays is not a function`

- [ ] **Step 3: 구현 (`// --- exports ---` 위에 추가)**

```js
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

```

- [ ] **Step 4: 통과 확인**

Run: `npm test`
Expected: PASS, 13 tests

- [ ] **Step 5: 커밋**

```bash
git add calc.js test/training-days.test.js
git commit -m "feat(calc): add training-day and holiday merge"
```

---

### Task 4: 단위기간

**Files:**
- Modify: `calc.js` (`// --- exports ---` 위에 추가)
- Create: `test/periods.test.js`

- [ ] **Step 1: 실패하는 테스트를 작성한다**

`test/periods.test.js`:

```js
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
```

- [ ] **Step 2: 실패 확인**

Run: `npm test`
Expected: FAIL, `Calc.unitPeriods is not a function`

- [ ] **Step 3: 구현 (`// --- exports ---` 위에 추가)**

```js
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

```

- [ ] **Step 4: 통과 확인**

Run: `npm test`
Expected: PASS, 17 tests

- [ ] **Step 5: 커밋**

```bash
git add calc.js test/periods.test.js
git commit -m "feat(calc): add unit periods"
```

---

### Task 5: 출석 판정 (기간별·전체)

**Files:**
- Modify: `calc.js` (`// --- exports ---` 위에 추가)
- Create: `test/stats.test.js`

기간별 훈련일(fixture 기준): 22, 21, 21, 17, 23, 21 → 합계 125.

- [ ] **Step 1: 실패하는 테스트를 작성한다**

`test/stats.test.js`:

```js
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
```

- [ ] **Step 2: 실패 확인**

Run: `npm test`
Expected: FAIL, `Calc.judge is not a function`

- [ ] **Step 3: 구현 (`// --- exports ---` 위에 추가)**

```js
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

  Calc.periodStats = function (period, records, holidays) {
    const days = Calc.trainingDaysBetween(period.start, period.end, holidays);
    const counts = { absent: 0, late: 0, early: 0, leave: 0 };
    for (const k of days) {
      const s = records[k];
      if (s && Object.prototype.hasOwnProperty.call(counts, s)) counts[s]++;
    }
    const lateEarly = counts.late + counts.early;
    const converted = counts.absent + Math.floor(lateEarly / 3);
    return Object.assign({}, period, counts, Calc.judge(days.length, converted),
      { lateUntilNext: 3 - (lateEarly % 3) });
  };

  Calc.courseStats = function (course, holidays) {
    const periods = Calc.unitPeriods(course.courseStart, course.courseEnd)
      .map((p) => Calc.periodStats(p, course.records, holidays));
    const total = periods.reduce((sum, p) => sum + p.trainingDays, 0);
    const converted = periods.reduce((sum, p) => sum + p.converted, 0);
    return Object.assign({ periods }, Calc.judge(total, converted));
  };

```

- [ ] **Step 4: 통과 확인**

Run: `npm test`
Expected: PASS, 24 tests

- [ ] **Step 5: 커밋**

```bash
git add calc.js test/stats.test.js
git commit -m "feat(calc): add attendance judgement per period and course"
```

---

### Task 6: 연차와 다가오는 빨간날

**Files:**
- Modify: `calc.js` (`// --- exports ---` 위에 추가)
- Create: `test/leave.test.js`

- [ ] **Step 1: 실패하는 테스트를 작성한다**

`test/leave.test.js`:

```js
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
```

- [ ] **Step 2: 실패 확인**

Run: `npm test`
Expected: FAIL, `Calc.leaveSummary is not a function`

- [ ] **Step 3: 구현 (`// --- exports ---` 위에 추가)**

```js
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

```

- [ ] **Step 4: 통과 확인**

Run: `npm test`
Expected: PASS, 31 tests

- [ ] **Step 5: 커밋**

```bash
git add calc.js test/leave.test.js
git commit -m "feat(calc): add leave summary and upcoming holidays"
```

---

### Task 7: Supabase 스키마·시드·설정 안내

**Files:**
- Create: `supabase/schema.sql`, `supabase/seed_holidays.sql`, `docs/supabase-setup.md`

- [ ] **Step 1: 스키마 작성**

`supabase/schema.sql`:

```sql
-- 교육 출결 달력 스키마. Supabase SQL Editor에서 한 번 실행한다.

create table public.profiles (
  user_id      uuid primary key references auth.users (id) on delete cascade,
  login_id     text not null unique check (login_id ~ '^[a-z0-9_]{3,20}$'),
  name         text not null check (char_length(name) between 1 and 30),
  course_start date,
  course_end   date,
  check (course_start is null or course_end is null or course_end >= course_start)
);

create table public.public_holidays (
  date date primary key,
  name text not null,
  kind text not null check (kind in ('legal', 'substitute', 'temporary'))
);

create table public.user_holidays (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  date    date not null,
  name    text not null check (char_length(name) between 1 and 30),
  primary key (user_id, date)
);

create table public.attendance_records (
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  date       date not null,
  status     text not null check (status in ('absent', 'late', 'early', 'leave')),
  updated_at timestamptz not null default now(),
  primary key (user_id, date)
);

alter table public.profiles           enable row level security;
alter table public.public_holidays    enable row level security;
alter table public.user_holidays      enable row level security;
alter table public.attendance_records enable row level security;

-- profiles: 본인 행만 읽기, 과정 기간 컬럼만 수정. 행 생성은 아래 트리거가 한다.
create policy profiles_select_own on public.profiles
  for select to authenticated using (user_id = (select auth.uid()));
create policy profiles_update_own on public.profiles
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke update on public.profiles from authenticated;
grant update (course_start, course_end) on public.profiles to authenticated;

-- public_holidays: 로그인 사용자 모두 읽기. 쓰기 정책 없음 → 대시보드(관리자)에서만 수정.
create policy public_holidays_read on public.public_holidays
  for select to authenticated using (true);

-- user_holidays, attendance_records: 본인 행만
create policy user_holidays_own on public.user_holidays
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy attendance_records_own on public.attendance_records
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- 가입 시 profiles 행 생성 (메타데이터 login_id, name 사용)
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (user_id, login_id, name)
  values (new.id, new.raw_user_meta_data ->> 'login_id', new.raw_user_meta_data ->> 'name');
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
```

- [ ] **Step 2: 시드 작성**

`supabase/seed_holidays.sql`:

```sql
-- 법정공휴일 2026-11-01 ~ 2027-04-30 (정부 월력요항 기준). 여러 번 실행해도 안전하다.
insert into public.public_holidays (date, name, kind) values
  ('2026-12-25', '기독탄신일',         'legal'),
  ('2027-01-01', '1월 1일',            'legal'),
  ('2027-02-06', '설 연휴',            'legal'),
  ('2027-02-07', '설날',               'legal'),
  ('2027-02-08', '설 연휴',            'legal'),
  ('2027-02-09', '설 연휴 대체공휴일', 'substitute'),
  ('2027-03-01', '3·1절',              'legal')
on conflict (date) do update set name = excluded.name, kind = excluded.kind;
```

- [ ] **Step 3: 설정 안내 작성**

`docs/supabase-setup.md`:

````markdown
# Supabase 준비하기

이 앱은 Supabase에 로그인 정보와 출결 데이터를 저장합니다. 처음 한 번만 아래 순서대로 준비하세요.

## 1. 프로젝트 만들기
1. https://supabase.com 에 가입하고 **New project**를 만듭니다. 지역은 `Northeast Asia (Seoul)`을 고릅니다.
2. 데이터베이스 비밀번호는 따로 보관합니다(앱에서는 쓰지 않습니다).

## 2. 테이블 만들기
1. 왼쪽 메뉴 **SQL Editor**에서 새 쿼리를 열고 `supabase/schema.sql` 내용을 붙여넣어 **Run** 합니다.
2. 새 쿼리에 `supabase/seed_holidays.sql`을 붙여넣어 **Run** 합니다.
3. **Table Editor**에서 `public_holidays`에 7개 행이 보이면 성공입니다.

## 3. 이메일 확인 끄기
이 앱은 아이디를 내부용 이메일로 바꿔 쓰므로 확인 메일을 보내면 안 됩니다.
1. **Authentication → Sign In / Providers → Email**로 갑니다.
2. **Confirm email**을 끄고 저장합니다.

## 4. 앱에 연결하기
1. **Project Settings → API Keys**(또는 **Data API**)에서 **Project URL**과 공개 키(`anon` 또는 `sb_publishable_...`)를 복사합니다.
2. `config.js`의 `SUPABASE_URL`, `SUPABASE_ANON_KEY`에 붙여넣습니다.
   - 공개 키는 브라우저에 노출돼도 되는 키입니다. 데이터 보호는 RLS 정책이 합니다.
   - `service_role`/`sb_secret_...` 키는 **절대** 넣지 마세요.

## 공휴일 관리 (관리자)
- **추가**: Table Editor → `public_holidays` → **Insert row**. `date`(YYYY-MM-DD), `name`, `kind`(`legal`, `substitute`, `temporary` 중 하나)를 입력합니다.
- **수정·삭제**: 같은 화면에서 행을 고치거나 지웁니다.
- 변경 사항은 사용자가 앱을 새로고침하면 반영됩니다.

## 비밀번호를 잊은 사용자
**Authentication → Users**에서 해당 사용자(`아이디@도메인`)를 찾아 비밀번호를 새로 지정하고 알려줍니다.
````

- [ ] **Step 4: 커밋**

```bash
git add supabase/ docs/supabase-setup.md
git commit -m "feat(db): add Supabase schema, RLS policies and holiday seed"
```

- [ ] **Step 5: (사용자 작업) Supabase 준비**

`docs/supabase-setup.md` 1~3단계를 사용자가 직접 진행한다. 4단계는 Task 8 뒤에 한다. 진행 전 사용자에게 완료 여부를 확인한다. 이 단계가 끝나야 Task 15 수동 검증을 할 수 있다.

---

### Task 8: 설정 파일과 API 모듈

**Files:**
- Create: `config.js`, `ui/api.js`

- [ ] **Step 1: `config.js` 작성**

```js
// Supabase 연결 정보. docs/supabase-setup.md 4단계를 따라 채운다.
// 공개 키(anon / sb_publishable_)만 넣는다. service_role / sb_secret_ 키는 절대 넣지 않는다.
window.APP_CONFIG = {
  SUPABASE_URL: 'https://YOUR-PROJECT-REF.supabase.co',
  SUPABASE_ANON_KEY: 'YOUR-PUBLISHABLE-OR-ANON-KEY',
  // 아이디를 Supabase 인증용 이메일로 바꿀 때 쓰는 도메인. 메일은 발송되지 않는다.
  LOGIN_EMAIL_DOMAIN: 'attendance-calendar.dev',
};
```

- [ ] **Step 2: `ui/api.js` 작성**

```js
// Supabase 호출을 모두 이 파일에 모은다.
(function (root) {
  'use strict';
  const cfg = root.APP_CONFIG;
  const client = root.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);

  const LOGIN_ID_RE = /^[a-z0-9_]{3,20}$/;
  const toEmail = (loginId) => `${loginId}@${cfg.LOGIN_EMAIL_DOMAIN}`;

  function check({ data, error }) {
    if (error) throw error;
    return data;
  }

  function toMap(rows, valueKey) {
    const out = {};
    for (const r of rows) out[r.date] = r[valueKey];
    return out;
  }

  async function signUp(loginId, name, password) {
    check(await client.auth.signUp({
      email: toEmail(loginId),
      password,
      options: { data: { login_id: loginId, name } },
    }));
  }

  async function signIn(loginId, password) {
    check(await client.auth.signInWithPassword({ email: toEmail(loginId), password }));
  }

  async function signOut() {
    check(await client.auth.signOut());
  }

  async function currentUserId() {
    const { data } = await client.auth.getSession();
    return data.session ? data.session.user.id : null;
  }

  async function loadAll(userId) {
    const [profile, pub, mine, recs] = await Promise.all([
      client.from('profiles').select('login_id, name, course_start, course_end').eq('user_id', userId).single(),
      client.from('public_holidays').select('date, name'),
      client.from('user_holidays').select('date, name').eq('user_id', userId),
      client.from('attendance_records').select('date, status').eq('user_id', userId),
    ]);
    const p = check(profile);
    return {
      profile: { loginId: p.login_id, name: p.name, courseStart: p.course_start, courseEnd: p.course_end },
      publicHolidays: toMap(check(pub), 'name'),
      userHolidays: toMap(check(mine), 'name'),
      records: toMap(check(recs), 'status'),
    };
  }

  async function saveCourse(userId, courseStart, courseEnd) {
    check(await client.from('profiles')
      .update({ course_start: courseStart, course_end: courseEnd })
      .eq('user_id', userId));
  }

  // status === 'present' 이면 행 삭제(기록 없음 = 출석)
  async function setRecord(userId, date, status) {
    if (status === 'present') {
      check(await client.from('attendance_records').delete().eq('user_id', userId).eq('date', date));
    } else {
      check(await client.from('attendance_records')
        .upsert({ user_id: userId, date, status, updated_at: new Date().toISOString() }));
    }
  }

  async function addUserHoliday(userId, date, name) {
    check(await client.from('user_holidays').upsert({ user_id: userId, date, name }));
  }

  async function deleteUserHoliday(userId, date) {
    check(await client.from('user_holidays').delete().eq('user_id', userId).eq('date', date));
  }

  root.Api = {
    LOGIN_ID_RE, client, signUp, signIn, signOut, currentUserId,
    loadAll, saveCourse, setRecord, addUserHoliday, deleteUserHoliday,
  };
})(window);
```

- [ ] **Step 3: 커밋**

```bash
git add config.js ui/api.js
git commit -m "feat(api): add Supabase config and data access module"
```

---

### Task 9: 마크업과 스타일

**Files:**
- Create: `index.html`, `style.css`

- [ ] **Step 1: `index.html` 작성**

```html
<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>교육 출결 달력</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <header class="topbar">
    <h1>교육 출결 달력</h1>
    <span id="user-name" class="user-name"></span>
    <button id="btn-settings" type="button" hidden>설정</button>
    <button id="btn-logout" type="button" hidden>로그아웃</button>
  </header>

  <section id="auth" class="panel" hidden>
    <h2 id="auth-title">로그인</h2>
    <form id="auth-form">
      <label>아이디
        <input id="in-login" autocomplete="username" required pattern="[a-z0-9_]{3,20}"
               title="영문 소문자, 숫자, 밑줄(_) 3~20자">
      </label>
      <label id="name-row" hidden>이름
        <input id="in-name" maxlength="30" autocomplete="name">
      </label>
      <label>비밀번호
        <input id="in-password" type="password" autocomplete="current-password" required minlength="6">
      </label>
      <button id="auth-submit" type="submit">로그인</button>
      <p id="auth-error" class="error" role="alert"></p>
    </form>
    <button id="auth-toggle" type="button" class="link">처음이신가요? 회원가입</button>
  </section>

  <section id="settings" class="panel" hidden>
    <h2>설정</h2>
    <form id="course-form">
      <label>개강일 <input id="in-start" type="date" required></label>
      <label>종강일 <input id="in-end" type="date" required></label>
      <button type="submit">과정 기간 저장</button>
      <p id="course-error" class="error" role="alert"></p>
    </form>

    <h3>내 휴일</h3>
    <p class="muted">기관 휴강일 등 나에게만 적용할 휴일입니다. 법정공휴일은 관리자가 관리합니다.</p>
    <form id="holiday-form" class="row">
      <input id="in-hday" type="date" required aria-label="날짜">
      <input id="in-hname" required maxlength="30" placeholder="이름 (예: 기관 휴강)" aria-label="이름">
      <button type="submit">추가</button>
    </form>
    <ul id="user-holiday-list" class="holiday-list"></ul>

    <h3>백업</h3>
    <button id="btn-export" type="button">내 데이터 JSON 내보내기</button>

    <p><button id="btn-close-settings" type="button">닫기</button></p>
  </section>

  <main id="main" hidden>
    <section class="calendar-pane">
      <div class="cal-nav">
        <button id="btn-prev" type="button" aria-label="이전 달">‹</button>
        <h2 id="cal-title"></h2>
        <button id="btn-next" type="button" aria-label="다음 달">›</button>
        <button id="btn-today" type="button">오늘</button>
      </div>
      <div class="cal-weekdays">
        <span class="sun">일</span><span>월</span><span>화</span><span>수</span><span>목</span><span>금</span><span class="sat">토</span>
      </div>
      <div id="cal-grid" class="cal-grid"></div>
      <div class="legend">
        <span><i class="badge absent">결석</i></span>
        <span><i class="badge late">지각</i></span>
        <span><i class="badge early">조퇴</i></span>
        <span><i class="badge leave">연차</i></span>
        <span class="legend-red">법정공휴일</span>
        <span class="legend-purple">내 휴일</span>
      </div>
    </section>
    <aside id="summary" class="summary-pane"></aside>
  </main>

  <div id="status-menu" class="status-menu" role="menu" hidden></div>
  <div id="toast" class="toast" role="status" hidden></div>

  <script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/dist/umd/supabase.js"></script>
  <script src="config.js"></script>
  <script src="calc.js"></script>
  <script src="ui/api.js"></script>
  <script src="ui/auth-view.js"></script>
  <script src="ui/calendar-view.js"></script>
  <script src="ui/summary-view.js"></script>
  <script src="ui/settings-view.js"></script>
  <script src="app.js"></script>
</body>
</html>
```

- [ ] **Step 2: `style.css` 작성**

```css
:root {
  --red: #d93025; --blue: #1a73e8; --purple: #8e44ad; --green: #188038;
  --orange: #e37400; --yellow: #b58900; --border: #e0e0e0; --muted: #80868b;
  font-family: -apple-system, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif;
}
* { box-sizing: border-box; }
[hidden] { display: none !important; }
body { margin: 0; color: #202124; background: #f8f9fa; }
button { font: inherit; cursor: pointer; padding: 6px 12px; border: 1px solid var(--border); border-radius: 6px; background: #fff; }
button.link { border: none; background: none; color: var(--blue); padding: 0; }
input { font: inherit; padding: 6px 8px; border: 1px solid var(--border); border-radius: 6px; }
label { display: flex; flex-direction: column; gap: 4px; font-size: 14px; }

.topbar { display: flex; align-items: center; gap: 8px; padding: 12px 20px; background: #fff; border-bottom: 1px solid var(--border); }
.topbar h1 { font-size: 18px; margin: 0; flex: 1; }
.user-name { color: var(--muted); font-size: 14px; }

.panel { max-width: 440px; margin: 40px auto; background: #fff; border: 1px solid var(--border); border-radius: 8px; padding: 24px; }
.panel form { display: flex; flex-direction: column; gap: 10px; }
.panel form.row { flex-direction: row; }
.panel form.row input[type="text"], .panel form.row input:not([type]) { flex: 1; }
.holiday-list { padding-left: 18px; font-size: 14px; }
.holiday-list button { margin-left: 8px; padding: 2px 8px; font-size: 12px; }

main { display: grid; grid-template-columns: minmax(0, 1fr) 320px; gap: 20px; padding: 20px; }
.cal-nav { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; }
.cal-nav h2 { margin: 0; font-size: 20px; min-width: 140px; text-align: center; }
.cal-weekdays, .cal-grid { display: grid; grid-template-columns: repeat(7, 1fr); gap: 4px; }
.cal-weekdays span { text-align: center; font-size: 13px; color: var(--muted); }
.cal-weekdays .sun { color: var(--red); }
.cal-weekdays .sat { color: var(--blue); }

.cell { min-height: 84px; padding: 6px; background: #fff; border: 1px solid var(--border); border-radius: 6px;
        display: flex; flex-direction: column; align-items: flex-start; gap: 2px; text-align: left; font-size: 12px; }
button.cell:hover { background: #f1f3f4; }
.cell.empty { background: transparent; border: none; }
.cell.outside { opacity: .4; }
.cell.today { outline: 2px solid var(--blue); }
.cell .num { font-size: 14px; font-weight: 600; }
.cell.red .num, .cell.red .hname { color: var(--red); }
.cell.blue .num { color: var(--blue); }
.cell.mine .num, .cell.mine .hname { color: var(--purple); }
.cell .period { color: var(--muted); font-size: 11px; }
.cell.overdrawn { border: 2px dashed var(--red); }

.badge { padding: 1px 6px; border-radius: 10px; color: #fff; font-size: 11px; font-style: normal; }
.badge.absent { background: var(--red); }
.badge.late { background: var(--orange); }
.badge.early { background: var(--yellow); }
.badge.leave { background: var(--green); }
.legend { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 8px; font-size: 12px; color: var(--muted); }
.legend-red { color: var(--red); }
.legend-purple { color: var(--purple); }

.summary-pane { display: flex; flex-direction: column; gap: 12px; }
.card { background: #fff; border: 1px solid var(--border); border-radius: 8px; padding: 12px 14px; }
.card h3 { margin: 0 0 6px; font-size: 15px; }
.card summary { font-weight: 600; cursor: pointer; }
.card dl { display: grid; grid-template-columns: auto 1fr; gap: 4px 12px; margin: 0; font-size: 14px; }
.card dt { color: var(--muted); }
.card dd { margin: 0; }
.card ul { margin: 0; padding-left: 18px; font-size: 14px; }
.card table { width: 100%; border-collapse: collapse; font-size: 13px; margin-top: 8px; }
.card th, .card td { text-align: left; padding: 3px 4px; border-bottom: 1px solid var(--border); }
.range { margin: 0 0 6px; color: var(--muted); font-size: 13px; }

.good { color: var(--green); font-weight: 600; }
.bad { color: var(--red); font-weight: 600; }
.warning { color: var(--red); font-size: 13px; }
.error { color: var(--red); font-size: 13px; min-height: 1em; margin: 0; }
.muted { color: var(--muted); font-size: 13px; }

.status-menu { position: absolute; display: flex; flex-direction: column; background: #fff; border: 1px solid var(--border);
               border-radius: 6px; box-shadow: 0 4px 12px rgba(0, 0, 0, .15); z-index: 10; overflow: hidden; }
.status-menu button { border: none; border-radius: 0; text-align: left; }
.status-menu button:hover, .status-menu button:focus { background: #f1f3f4; outline: none; }
.toast { position: fixed; bottom: 20px; left: 50%; transform: translateX(-50%); background: #202124; color: #fff;
         padding: 10px 16px; border-radius: 6px; font-size: 14px; }
```

- [ ] **Step 3: 커밋**

```bash
git add index.html style.css
git commit -m "feat(ui): add page markup and styles"
```

---

### Task 10: 로그인/회원가입 화면

**Files:**
- Create: `ui/auth-view.js`

- [ ] **Step 1: 작성**

```js
// 로그인/회원가입 폼. 실제 호출은 app이 넘겨준 콜백으로 한다.
(function (root) {
  'use strict';
  const $ = (id) => document.getElementById(id);
  let signupMode = false;

  function translate(err) {
    const msg = (err && err.message) || String(err);
    if (/invalid login credentials/i.test(msg)) return '아이디 또는 비밀번호가 올바르지 않습니다.';
    if (/already registered|already exists/i.test(msg)) return '이미 사용 중인 아이디입니다.';
    if (/password should be at least/i.test(msg)) return '비밀번호는 6자 이상이어야 합니다.';
    if (/database error saving new user/i.test(msg)) return '가입 정보를 저장하지 못했습니다. 아이디와 이름 형식을 확인하세요.';
    if (/failed to fetch|network/i.test(msg)) return '서버에 연결할 수 없습니다. 인터넷 연결과 config.js 설정을 확인하세요.';
    return msg;
  }

  function setMode(signup) {
    signupMode = signup;
    $('auth-title').textContent = signup ? '회원가입' : '로그인';
    $('auth-submit').textContent = signup ? '가입하기' : '로그인';
    $('auth-toggle').textContent = signup ? '이미 계정이 있나요? 로그인' : '처음이신가요? 회원가입';
    $('name-row').hidden = !signup;
    $('in-name').required = signup;
    $('in-password').autocomplete = signup ? 'new-password' : 'current-password';
    $('auth-error').textContent = '';
  }

  // handlers: { signIn(loginId, password), signUp(loginId, name, password) } — 둘 다 Promise
  function bind(handlers) {
    $('auth-toggle').addEventListener('click', () => setMode(!signupMode));
    $('auth-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const loginId = $('in-login').value.trim().toLowerCase();
      const name = $('in-name').value.trim();
      const password = $('in-password').value;
      const errEl = $('auth-error');
      errEl.textContent = '';
      $('auth-submit').disabled = true;
      try {
        if (signupMode) await handlers.signUp(loginId, name, password);
        else await handlers.signIn(loginId, password);
        $('auth-form').reset();
        setMode(false);
      } catch (err) {
        errEl.textContent = translate(err);
      } finally {
        $('auth-submit').disabled = false;
      }
    });
    setMode(false);
  }

  root.AuthView = { bind };
})(window);
```

- [ ] **Step 2: 커밋**

```bash
git add ui/auth-view.js
git commit -m "feat(ui): add login and signup view"
```

---

### Task 11: 달력 화면

**Files:**
- Create: `ui/calendar-view.js`

- [ ] **Step 1: 작성**

```js
// 월 달력과 날짜 상태 메뉴
(function (root) {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const STATUS_LABEL = { absent: '결석', late: '지각', early: '조퇴', leave: '연차' };
  const MENU_ITEMS = [['present', '출석'], ['absent', '결석'], ['late', '지각'], ['early', '조퇴'], ['leave', '연차']];

  function span(cls, text) {
    const s = document.createElement('span');
    s.className = cls;
    s.textContent = text;
    return s;
  }

  // ctx: { course, publicHolidays, userHolidays, holidays, view: {y, m}, today, periods, overdrawn, onPick(date, status) }
  function render(ctx) {
    const { course, userHolidays, holidays, view, today, periods, overdrawn, onPick } = ctx;
    $('cal-title').textContent = `${view.y}년 ${view.m}월`;
    const grid = $('cal-grid');
    grid.replaceChildren();

    const lead = Calc.dayOfWeek(Calc.toKey(view.y, view.m, 1));
    for (let i = 0; i < lead; i++) grid.append(Object.assign(document.createElement('div'), { className: 'cell empty' }));

    const periodStarts = new Map(periods.map((p) => [p.start, p.index]));
    const days = Calc.daysInMonth(view.y, view.m);
    for (let d = 1; d <= days; d++) {
      const key = Calc.toKey(view.y, view.m, d);
      const dow = Calc.dayOfWeek(key);
      const inCourse = key >= course.courseStart && key <= course.courseEnd;
      const workday = inCourse && Calc.isWorkday(key, holidays);

      const cell = document.createElement(workday ? 'button' : 'div');
      cell.className = 'cell';
      if (workday) cell.type = 'button';
      if (!inCourse) cell.classList.add('outside');
      if (userHolidays[key]) cell.classList.add('mine');
      else if (dow === 0 || holidays[key]) cell.classList.add('red');
      else if (dow === 6) cell.classList.add('blue');
      if (key === today) cell.classList.add('today');

      cell.append(span('num', String(d)));
      if (holidays[key]) cell.append(span('hname', holidays[key]));
      if (inCourse && periodStarts.has(key)) cell.append(span('period', `${periodStarts.get(key) + 1}기간 시작`));

      const status = workday ? course.records[key] : undefined;
      if (status) cell.append(span(`badge ${status}`, STATUS_LABEL[status]));
      if (status === 'leave' && overdrawn.includes(key)) {
        cell.classList.add('overdrawn');
        cell.title = '이 날짜까지 적립된 연차가 부족합니다';
      }
      if (workday) cell.addEventListener('click', () => openMenu(cell, key, onPick));
      grid.append(cell);
    }
  }

  function openMenu(anchor, key, onPick) {
    const menu = $('status-menu');
    menu.replaceChildren();
    for (const [value, label] of MENU_ITEMS) {
      const b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('role', 'menuitem');
      b.textContent = label;
      b.addEventListener('click', () => { closeMenu(); onPick(key, value); });
      menu.append(b);
    }
    const r = anchor.getBoundingClientRect();
    menu.style.left = `${r.left + window.scrollX}px`;
    menu.style.top = `${r.bottom + window.scrollY}px`;
    menu.hidden = false;
    menu.firstChild.focus();
  }

  function closeMenu() { $('status-menu').hidden = true; }

  document.addEventListener('click', (e) => {
    const menu = $('status-menu');
    if (!menu.hidden && !menu.contains(e.target) && !e.target.closest('button.cell')) closeMenu();
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeMenu(); });

  root.CalendarView = { render, closeMenu };
})(window);
```

- [ ] **Step 2: 커밋**

```bash
git add ui/calendar-view.js
git commit -m "feat(ui): add month calendar with status menu"
```

---

### Task 12: 요약 패널

**Files:**
- Create: `ui/summary-view.js`

- [ ] **Step 1: 작성**

```js
// 오른쪽 요약 패널
(function (root) {
  'use strict';

  function esc(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function pct(rate) { return rate === null ? '-' : `${(rate * 100).toFixed(1)}%`; }
  function cls(ok) { return ok ? 'good' : 'bad'; }

  function currentPeriod(periods, today) {
    return periods.find((p) => today >= p.start && today <= p.end)
      || (today < periods[0].start ? periods[0] : periods[periods.length - 1]);
  }

  // ctx: { course: Calc.courseStats 결과, leave: Calc.leaveSummary 결과, upcoming: Calc.upcomingHolidays 결과, today }
  function render(el, { course, leave, upcoming, today }) {
    const wasOpen = Boolean(el.querySelector('details') && el.querySelector('details').open);
    const cur = currentPeriod(course.periods, today);

    const periodRows = course.periods.map((p) => `
      <tr><td>${p.index + 1}</td><td>${esc(p.start.slice(5))}~${esc(p.end.slice(5))}${p.partial ? ' (부분)' : ''}</td>
      <td class="${cls(p.ok)}">${pct(p.rate)}</td><td>${p.converted}</td></tr>`).join('');

    const upcomingHtml = upcoming.length
      ? `<ul>${upcoming.map((h) => `<li>${esc(h.date)} ${esc(h.name)}</li>`).join('')}</ul>`
      : '<p class="muted">남은 빨간날이 없습니다.</p>';

    el.innerHTML = `
      <section class="card">
        <h3>이번 단위기간 (${cur.index + 1}기간)</h3>
        <p class="range">${esc(cur.start)} ~ ${esc(cur.end)}${cur.partial ? ' · 부분 기간' : ''}</p>
        <dl>
          <dt>출석률</dt><dd class="${cls(cur.ok)}">${pct(cur.rate)}</dd>
          <dt>환산 결석</dt><dd>${cur.converted}일 (결석 ${cur.absent} · 지각 ${cur.late} · 조퇴 ${cur.early})</dd>
          <dt>남은 결석 가능</dt><dd class="${cls(cur.remainingAbsences >= 0)}">${cur.remainingAbsences}일</dd>
          <dt>다음 결석까지</dt><dd>지각·조퇴 ${cur.lateUntilNext}회</dd>
        </dl>
      </section>
      <section class="card">
        <h3>전체 과정</h3>
        <p class="${cls(course.ok)}">${course.ok ? '수료 출석 기준 충족' : '수료 출석 기준 미달'}</p>
        <dl>
          <dt>출석률</dt><dd>${pct(course.rate)}</dd>
          <dt>남은 결석 가능</dt><dd>${course.remainingAbsences}일</dd>
          <dt>훈련일</dt><dd>${course.trainingDays}일</dd>
        </dl>
      </section>
      <section class="card">
        <h3>연차</h3>
        <dl>
          <dt>적립</dt><dd>${leave.earned}일 (과정 전체 ${leave.totalEarnable}일)</dd>
          <dt>사용</dt><dd>${leave.used}일</dd>
          <dt>예정</dt><dd>${leave.planned}일</dd>
          <dt>잔여</dt><dd class="${cls(leave.remaining >= 0)}">${leave.remaining}일</dd>
        </dl>
        ${leave.overdrawn.length ? `<p class="warning">적립 전 사용: ${leave.overdrawn.map(esc).join(', ')}</p>` : ''}
      </section>
      <section class="card">
        <h3>다가오는 빨간날</h3>
        ${upcomingHtml}
      </section>
      <details class="card"${wasOpen ? ' open' : ''}>
        <summary>단위기간별 출석률</summary>
        <table>
          <thead><tr><th>#</th><th>기간</th><th>출석률</th><th>환산결석</th></tr></thead>
          <tbody>${periodRows}</tbody>
        </table>
      </details>`;
  }

  root.SummaryView = { render };
})(window);
```

- [ ] **Step 2: 커밋**

```bash
git add ui/summary-view.js
git commit -m "feat(ui): add summary panel"
```

---

### Task 13: 설정 화면

**Files:**
- Create: `ui/settings-view.js`

- [ ] **Step 1: 작성**

```js
// 설정: 과정 기간, 내 휴일, 백업 내보내기
(function (root) {
  'use strict';
  const $ = (id) => document.getElementById(id);

  // data: app.data
  function render(data) {
    $('in-start').value = data.profile.courseStart || '';
    $('in-end').value = data.profile.courseEnd || '';
    const list = $('user-holiday-list');
    list.replaceChildren();
    const keys = Object.keys(data.userHolidays).sort();
    if (keys.length === 0) {
      const li = document.createElement('li');
      li.className = 'muted';
      li.textContent = '등록된 내 휴일이 없습니다.';
      list.append(li);
    }
    for (const key of keys) {
      const li = document.createElement('li');
      li.textContent = `${key} ${data.userHolidays[key]}`;
      const del = document.createElement('button');
      del.type = 'button';
      del.textContent = '삭제';
      del.dataset.date = key;
      li.append(del);
      list.append(li);
    }
  }

  // handlers: { saveCourse(start, end), addUserHoliday(date, name), deleteUserHoliday(date), exportBackup(), close() }
  function bind(handlers) {
    $('course-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const start = $('in-start').value;
      const end = $('in-end').value;
      if (end < start) {
        $('course-error').textContent = '종강일이 개강일보다 빠릅니다.';
        return;
      }
      $('course-error').textContent = '';
      handlers.saveCourse(start, end);
    });
    $('holiday-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const date = $('in-hday').value;
      const name = $('in-hname').value.trim();
      if (!date || !name) return;
      handlers.addUserHoliday(date, name);
      $('holiday-form').reset();
    });
    $('user-holiday-list').addEventListener('click', (e) => {
      const date = e.target.dataset && e.target.dataset.date;
      if (date) handlers.deleteUserHoliday(date);
    });
    $('btn-export').addEventListener('click', () => handlers.exportBackup());
    $('btn-close-settings').addEventListener('click', () => handlers.close());
  }

  root.SettingsView = { render, bind };
})(window);
```

- [ ] **Step 2: 커밋**

```bash
git add ui/settings-view.js
git commit -m "feat(ui): add settings view"
```

---

### Task 14: 앱 조율 (`app.js`)

**Files:**
- Create: `app.js`

- [ ] **Step 1: 작성**

```js
// 상태 보관, 저장 조율, 화면 갱신
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);

  let toastTimer = null;
  function showToast(message) {
    const el = $('toast');
    el.textContent = message;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, 5000);
  }

  const app = {
    userId: null,
    data: null,
    today: Calc.todayKey(),
    view: null,
    settingsOpen: false,

    async start() {
      try {
        this.userId = await Api.currentUserId();
        if (this.userId) await this.reload();
      } catch (e) {
        showToast(`시작 중 오류: ${e.message}`);
      }
      this.render();
    },

    async reload() {
      try {
        this.data = await Api.loadAll(this.userId);
      } catch (e) {
        showToast(`데이터를 불러오지 못했습니다: ${e.message}`);
      }
      this.render();
    },

    async signIn(loginId, password) {
      await Api.signIn(loginId, password);
      this.userId = await Api.currentUserId();
      this.view = null;
      await this.reload();
    },

    async signUp(loginId, name, password) {
      if (!Api.LOGIN_ID_RE.test(loginId)) throw new Error('아이디는 영문 소문자, 숫자, 밑줄(_) 3~20자입니다.');
      if (!name) throw new Error('이름을 입력하세요.');
      await Api.signUp(loginId, name, password);
      this.userId = await Api.currentUserId();
      if (!this.userId) await Api.signIn(loginId, password);
      this.userId = await Api.currentUserId();
      this.view = null;
      await this.reload();
    },

    async signOut() {
      try { await Api.signOut(); } catch (e) { showToast(`로그아웃 오류: ${e.message}`); }
      this.userId = null;
      this.data = null;
      this.settingsOpen = false;
      this.render();
    },

    // 화면 먼저 반영 → 저장. 실패하면 서버 상태로 되돌린다.
    async persist(applyLocal, remoteCall) {
      applyLocal(this.data);
      this.render();
      try {
        await remoteCall();
      } catch (e) {
        showToast(`저장 실패: ${e.message} — 서버 데이터를 다시 불러옵니다.`);
        await this.reload();
      }
    },

    setStatus(date, status) {
      return this.persist(
        (d) => { if (status === 'present') delete d.records[date]; else d.records[date] = status; },
        () => Api.setRecord(this.userId, date, status));
    },

    saveCourse(start, end) {
      this.settingsOpen = false;
      this.view = null;
      return this.persist(
        (d) => { d.profile.courseStart = start; d.profile.courseEnd = end; },
        () => Api.saveCourse(this.userId, start, end));
    },

    addUserHoliday(date, name) {
      return this.persist(
        (d) => { d.userHolidays[date] = name; },
        () => Api.addUserHoliday(this.userId, date, name));
    },

    deleteUserHoliday(date) {
      return this.persist(
        (d) => { delete d.userHolidays[date]; },
        () => Api.deleteUserHoliday(this.userId, date));
    },

    exportBackup() {
      const payload = {
        exportedAt: new Date().toISOString(),
        profile: this.data.profile,
        userHolidays: this.data.userHolidays,
        records: this.data.records,
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `attendance-${this.data.profile.loginId}-${this.today}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    },

    initialView() {
      const p = this.data.profile;
      const ref = this.today >= p.courseStart && this.today <= p.courseEnd ? this.today : p.courseStart;
      const { y, m } = Calc.parseKey(ref);
      return { y, m };
    },

    shiftMonth(delta) {
      const t = this.view.y * 12 + (this.view.m - 1) + delta;
      this.view = { y: Math.floor(t / 12), m: (t % 12) + 1 };
      this.render();
    },

    render() {
      const loggedIn = Boolean(this.userId && this.data);
      const configured = loggedIn && Boolean(this.data.profile.courseStart && this.data.profile.courseEnd);
      const showSettings = loggedIn && (!configured || this.settingsOpen);

      $('auth').hidden = loggedIn;
      $('settings').hidden = !showSettings;
      $('main').hidden = !configured || showSettings;
      $('btn-settings').hidden = !configured;
      $('btn-logout').hidden = !loggedIn;
      $('btn-close-settings').hidden = !configured;
      $('user-name').textContent = loggedIn ? `${this.data.profile.name} (${this.data.profile.loginId})` : '';
      CalendarView.closeMenu();

      if (!loggedIn) return;
      SettingsView.render(this.data);
      if (!configured) return;

      if (!this.view) this.view = this.initialView();
      const p = this.data.profile;
      const course = { courseStart: p.courseStart, courseEnd: p.courseEnd, records: this.data.records };
      const holidays = Calc.mergeHolidays(this.data.publicHolidays, this.data.userHolidays);
      const stats = Calc.courseStats(course, holidays);
      const leave = Calc.leaveSummary(course, holidays, this.today);

      CalendarView.render({
        course,
        publicHolidays: this.data.publicHolidays,
        userHolidays: this.data.userHolidays,
        holidays,
        view: this.view,
        today: this.today,
        periods: stats.periods,
        overdrawn: leave.overdrawn,
        onPick: (date, status) => this.setStatus(date, status),
      });
      SummaryView.render($('summary'), {
        course: stats,
        leave,
        upcoming: Calc.upcomingHolidays(course, holidays, this.today),
        today: this.today,
      });
    },
  };

  AuthView.bind({
    signIn: (id, pw) => app.signIn(id, pw),
    signUp: (id, name, pw) => app.signUp(id, name, pw),
  });
  SettingsView.bind({
    saveCourse: (s, e) => app.saveCourse(s, e),
    addUserHoliday: (d, n) => app.addUserHoliday(d, n),
    deleteUserHoliday: (d) => app.deleteUserHoliday(d),
    exportBackup: () => app.exportBackup(),
    close: () => { app.settingsOpen = false; app.render(); },
  });
  $('btn-prev').addEventListener('click', () => app.shiftMonth(-1));
  $('btn-next').addEventListener('click', () => app.shiftMonth(1));
  $('btn-today').addEventListener('click', () => { app.view = null; app.render(); });
  $('btn-settings').addEventListener('click', () => { app.settingsOpen = true; app.render(); });
  $('btn-logout').addEventListener('click', () => app.signOut());

  // 창을 켜둔 채 날짜가 바뀌면 오늘 기준 값을 다시 계산
  window.addEventListener('focus', () => {
    const t = Calc.todayKey();
    if (t !== app.today) { app.today = t; app.render(); }
  });

  window.app = app; // 디버깅용
  app.start();
})();
```

- [ ] **Step 2: 단위 테스트가 그대로 통과하는지 확인**

Run: `npm test`
Expected: PASS, 31 tests

- [ ] **Step 3: 커밋**

```bash
git add app.js
git commit -m "feat(ui): wire app state, persistence and rendering"
```

---

### Task 15: 실제 Supabase로 수동 검증

**전제:** Task 7 Step 5(사용자 Supabase 준비) 완료, `config.js`에 실제 URL·공개 키 입력.

- [ ] **Step 1: 앱을 연다**

`index.html`을 브라우저로 연다(내장 브라우저라면 `file:///Users/jikim/Developer/261208%20휴가계산기/index.html`). 콘솔 오류가 없어야 한다.

- [ ] **Step 2: 가입·로그인**

1. 회원가입: 아이디 `tester_a`, 이름 `테스터A`, 비밀번호 6자 이상 → 설정 화면이 바로 뜬다.
   - "Email address ... is invalid" 오류가 나면 `config.js`의 `LOGIN_EMAIL_DOMAIN`을 다른 도메인(예: `example.org`)으로 바꾸고 다시 시도한다. 바꾼 경우 기존 가입자는 로그인할 수 없으므로, 실사용 전에 한 번만 정한다.
2. 같은 아이디로 다시 가입 → "이미 사용 중인 아이디입니다."
3. 틀린 비밀번호로 로그인 → "아이디 또는 비밀번호가 올바르지 않습니다."

- [ ] **Step 3: 계산 확인**

1. 개강 `2026-11-02`, 종강 `2027-04-30` 저장 → 달력이 뜬다.
2. 요약 패널 "전체 과정 → 훈련일"이 **125일**, 남은 결석 가능 **25일**이어야 한다.
3. 2026-12-25가 빨간색 "기독탄신일", 2027-02-08·02-09가 빨간색으로 표시되고 클릭되지 않아야 한다.
4. 11/3, 11/4를 지각, 11/5를 조퇴 → 1기간 환산 결석 1일.
5. 11/20을 연차 → 점선 테두리 + "적립 전 사용: 2026-11-20" 경고.
6. 내 휴일 `2026-12-24 기관 휴강` 추가 → 보라색 표시, 전체 훈련일 **124일**.
7. 새로고침 → 모든 기록이 그대로 남아 있다(DB 저장 확인).

- [ ] **Step 4: RLS 확인**

1. 로그아웃 후 `tester_b`로 가입 → 과정 기간이 비어 있고, A의 기록·내 휴일이 보이지 않는다.
2. B로 로그인한 상태에서 개발자 도구 콘솔:

```js
await Api.client.from('attendance_records').select('*')          // B 자신의 행만(처음엔 [])
await Api.client.from('public_holidays').insert({ date: '2027-04-01', name: 'x', kind: 'temporary' }) // error: row-level security 위반
await Api.client.from('profiles').update({ login_id: 'hacked' }).eq('user_id', app.userId)         // error: permission denied
```

- [ ] **Step 5: 저장 실패 처리 확인**

네트워크를 끊고(와이파이 끄기) 날짜 상태를 바꾼다 → "저장 실패" 알림. 다시 연결하고 새로고침하면 실패한 변경은 반영되지 않은 상태다.

- [ ] **Step 6: 테스트 계정 정리와 커밋**

Supabase **Authentication → Users**에서 `tester_a`, `tester_b`를 삭제한다(연결된 행은 cascade로 함께 삭제). 검증 중 고친 파일이 있으면 커밋한다.

```bash
git status
git add -A && git commit -m "fix: adjustments from manual verification"
```
