// 수료 기준 띠와 오른쪽 장부형 요약
(function (root) {
  'use strict';

  function esc(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function pct(rate) { return rate === null ? '-' : `${(rate * 100).toFixed(1)}%`; }
  function tone(ok) { return ok ? 'good' : 'bad'; }
  function dotted(key) { return key.replace(/-/g, '.'); }

  function currentPeriod(periods, today) {
    return periods.find((p) => today >= p.start && today <= p.end)
      || (today < periods[0].start ? periods[0] : periods[periods.length - 1]);
  }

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

  // ctx: { course: Calc.courseStats, leave: Calc.leaveSummary, upcoming: Calc.upcomingHolidays, userHolidays, holidayKinds, today }
  function render(el, { course, leave, upcoming, userHolidays, holidayKinds, today }) {
    const prev = el.querySelector('details');
    const wasOpen = Boolean(prev && prev.open);
    const cur = currentPeriod(course.periods, today);

    const periodRows = course.periods.map((p) => `
      <tr>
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
          <h3>이번 단위기간 (${cur.index + 1}기간)</h3>
          <span class="big-rate tnum ${tone(cur.ok)}">${pct(cur.rate)}</span>
        </div>
        <p class="range tnum">${esc(cur.start)} ~ ${esc(cur.end)}${cur.partial ? ' · 부분 기간' : ''}</p>
        <dl>
          <dt>환산 결석</dt><dd class="tnum">${cur.converted}일 (결석 ${cur.absent} · 지각 ${cur.late} · 조퇴 ${cur.early})</dd>
          <dt>남은 결석 가능</dt><dd class="tnum strong ${tone(cur.remainingAbsences >= 0)}">${cur.remainingAbsences}일</dd>
          <dt>다음 결석까지</dt><dd class="tnum">지각·조퇴 ${cur.lateUntilNext}회</dd>
        </dl>
      </section>
      <section class="duo">
        <div class="duo-card">
          <span class="k">전체 과정 출석률</span>
          <strong class="tnum ${course.ok ? '' : 'bad'}">${pct(course.rate)}</strong>
          <span class="s tnum">훈련 ${course.trainingDays}일 · 결석 가능 ${course.remainingAbsences}일</span>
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
        <dl>
          <dt>전체 출석률</dt><dd class="tnum strong">${pct(course.rate)}</dd>
          <dt>남은 결석 가능</dt><dd class="tnum ${course.remainingAbsences < 0 ? 'bad' : ''}">${course.remainingAbsences}일</dd>
          <dt>총 훈련일</dt><dd class="tnum">${course.trainingDays}일</dd>
        </dl>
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
