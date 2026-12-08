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
