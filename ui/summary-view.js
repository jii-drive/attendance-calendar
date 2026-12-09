// 수료 기준 띠와 오른쪽 장부형 요약
(function (root) {
  'use strict';

  function esc(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function pct(rate) { return rate === null ? '-' : `${(rate * 100).toFixed(1)}%`; }
  function tone(ok) { return ok ? 'good' : 'bad'; }
  function dotted(key) { return key.replace(/-/g, '.'); }

  // 달력이 보여주는 월의 단위기간: 오늘이 그 달이면 오늘의 기간, 아니면 그 달에 시작하는 기간
  function periodForView(periods, view, today) {
    const prefix = `${view.y}-${String(view.m).padStart(2, '0')}`;
    const contains = (key) => periods.find((p) => key >= p.start && key <= p.end);
    if (today.startsWith(prefix) && contains(today)) return contains(today);
    return periods.find((p) => p.start.startsWith(prefix))
      || contains(`${prefix}-01`)
      || (prefix < periods[0].start ? periods[0] : periods[periods.length - 1]);
  }

  const breakdown = (s) => `결석 ${s.absent} · 지각 ${s.late} · 조퇴 ${s.early}`;

  // 상단 띠: 과정 기간, 수료 기준, 전체 출석률, 충족 여부
  function renderStrip(el, { profile, course }) {
    el.innerHTML = `
      <div class="cert-compact">
        <span class="who">${esc(profile.name)} (${esc(profile.loginId)})</span>
        <span class="value tnum">${esc(dotted(profile.courseStart))} — ${esc(dotted(profile.courseEnd))}</span>
      </div>
      <div class="cert-facts">
        <div>
          <span class="eyebrow">Course Period</span>
          <span class="value tnum">${esc(dotted(profile.courseStart))} — ${esc(dotted(profile.courseEnd))}</span>
        </div>
        <div class="divider" aria-hidden="true"></div>
        <div>
          <span class="eyebrow">Requirement</span>
          <span class="value">수료 기준 <strong class="tnum">80.0%</strong> 이상</span>
        </div>
        <div class="divider" aria-hidden="true"></div>
        <div>
          <span class="eyebrow">Attendance</span>
          <span class="value tnum strong ${tone(course.ok)}">${pct(course.rate)}</span>
        </div>
      </div>
      <div class="status-pill ${tone(course.ok)}">${course.ok ? '수료 출석 기준 충족' : '수료 출석 기준 미달'}</div>`;
  }

  // ctx: { course: Calc.courseStats, profile, leave: Calc.leaveSummary, upcoming: Calc.upcomingHolidays, userHolidays,
  //        holidayKinds, today, view: {y, m} }
  function render(el, { course, profile, leave, upcoming, userHolidays, holidayKinds, today, view }) {
    const prev = el.querySelector('details');
    const wasOpen = Boolean(prev && prev.open);
    const cur = periodForView(course.periods, view, today);
    const isNow = today >= cur.start && today <= cur.end;
    const courseRange = `${dotted(profile.courseStart)} — ${dotted(profile.courseEnd)}`;

    const periodRows = course.periods.map((p) => `
      <tr${p.index === cur.index ? ' class="shown"' : ''}>
        <td class="tnum">${p.index + 1}</td>
        <td class="tnum">${esc(p.start.slice(5))}~${esc(p.end.slice(5))}${p.partial ? ' (부분)' : ''}</td>
        <td class="r tnum ${tone(p.ok)}">${pct(p.rate)}</td>
        <td class="r tnum">${p.converted}</td>
      </tr>`).join('');

    const upcomingHtml = upcoming.length
      ? `<ul class="holiday-rows">${upcoming.map((h) => `
          <li><span class="date tnum">${esc(h.date)}</span>
          <span class="${userHolidays[h.date] ? 'mine' : holidayKinds[h.date] === 'institution' ? 'inst' : ''}">${esc(h.name)}</span></li>`).join('')}</ul>`
      : '<p class="muted">남은 빨간날이 없습니다.</p>';

    el.innerHTML = `
      <section>
        <div class="ledger-head tight">
          <h3>${cur.index + 1}기간 출석률${isNow ? ' <span class="now-tag">진행 중</span>' : ''}</h3>
          <span class="big-rate tnum ${tone(cur.ok)}">${pct(cur.rate)}</span>
        </div>
        <p class="range tnum">${esc(dotted(cur.start))} — ${esc(dotted(cur.end))} · 훈련 ${cur.trainingDays}일${cur.partial ? ' · 부분 기간' : ''}</p>
        <dl>
          <dt>결석 횟수</dt><dd class="tnum strong ${cur.converted ? 'bad' : ''}">${cur.converted}일 <span class="sub">(${breakdown(cur)})</span></dd>
        </dl>
        <p class="note">지각·조퇴는 1회부터 결석 1회로, 이후 3회마다 1회씩 더해 계산합니다.</p>
      </section>
      <section class="duo">
        <div class="duo-card">
          <span class="k">전체 과정 출석률</span>
          <strong class="tnum ${course.ok ? '' : 'bad'}">${pct(course.rate)}</strong>
          <span class="s tnum">${breakdown(course)}</span>
        </div>
        <div class="duo-card">
          <span class="k">잔여 연차</span>
          <strong class="tnum ${tone(leave.remaining >= 0)}">${leave.remaining}일</strong>
          <span class="s tnum">적립 ${leave.earned} · 사용 ${leave.used} · 예정 ${leave.planned}</span>
        </div>
        ${leave.overdrawn.length ? `<p class="warning">적립 전 사용: ${leave.overdrawn.map(esc).join(', ')}</p>` : ''}
      </section>
      <section class="wide-only">
        <div class="ledger-head">
          <h3>전체 과정</h3>
          <span class="tag ${tone(course.ok)}">${course.ok ? 'PASS · 80%+' : 'BELOW 80%'}</span>
        </div>
        <div class="course-rate">
          <span class="k">전체 출석률 <span class="range tnum">(${esc(courseRange)})</span></span>
          <strong class="big-rate tnum ${tone(course.ok)}">${pct(course.rate)}</strong>
        </div>
        <dl>
          <dt>결석 현황</dt><dd class="tnum">${breakdown(course)}</dd>
          <dt>환산 결석</dt><dd class="tnum strong ${course.converted ? 'bad' : ''}">${course.converted}일</dd>
          <dt>총 훈련일</dt><dd class="tnum">${course.trainingDays}일</dd>
        </dl>
        <p class="note">전체 과정은 기간 구분 없이 지각·조퇴를 모두 합산해 환산합니다.</p>
      </section>
      <section class="wide-only">
        <div class="ledger-head">
          <h3>연차 현황</h3>
          <span class="tnum strong ${tone(leave.remaining >= 0)}">잔여 ${leave.remaining}일</span>
        </div>
        <div class="leave-grid">
          <div><span>적립</span><strong class="tnum">${leave.earned}일</strong></div>
          <div><span>사용</span><strong class="tnum">${leave.used}일</strong></div>
          <div><span>예정</span><strong class="tnum">${leave.planned}일</strong></div>
        </div>
        <p class="note">과정 전체 적립 예정 ${leave.totalEarnable}일 · 단위기간이 끝난 다음 날 1일 적립</p>
        ${leave.overdrawn.length ? `<p class="warning">적립 전 사용: ${leave.overdrawn.map(esc).join(', ')}</p>` : ''}
      </section>
      <section>
        <div class="ledger-head"><h3>다가오는 빨간날</h3></div>
        ${upcomingHtml}
      </section>
      <details${wasOpen ? ' open' : ''}>
        <summary>단위기간별 출석률</summary>
        <table class="period-table">
          <thead><tr><th>#</th><th>기간</th><th class="r">출석률</th><th class="r">환산</th></tr></thead>
          <tbody>${periodRows}</tbody>
        </table>
      </details>`;
  }

  root.SummaryView = { render, renderStrip };
})(window);
