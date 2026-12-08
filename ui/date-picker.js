// 수료증 스타일 날짜 선택 팝업 (모바일에서는 하단 시트).
// 사용법: <input id="x" type="hidden"> + <button data-date-target="x"><span class="dp-label"></span></button>
// 값이 바뀌면 숨은 input에서 'datechange' 이벤트가 발생한다(버블링).
(function (root) {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const WEEK = ['일', '월', '화', '수', '목', '금', '토'];
  const CHEVRON = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
  const mobile = () => window.matchMedia('(max-width: 640px)').matches;

  let anchor = null; // 지금 열린 팝업의 버튼
  let view = null;   // { y, m }

  const pop = document.createElement('div');
  pop.className = 'date-popover';
  pop.hidden = true;
  pop.setAttribute('role', 'dialog');
  pop.setAttribute('aria-label', '날짜 선택');
  pop.innerHTML = `
    <div class="dp-inner">
      <div class="dp-head">
        <button type="button" class="icon-btn" data-dp="prev" aria-label="이전 달">${CHEVRON('M15 6l-6 6 6 6')}</button>
        <span class="dp-title tnum"></span>
        <button type="button" class="icon-btn" data-dp="next" aria-label="다음 달">${CHEVRON('M9 6l6 6-6 6')}</button>
      </div>
      <div class="dp-week" aria-hidden="true">${WEEK.map((w, i) => `<span${i === 0 ? ' class="sun"' : ''}>${w}</span>`).join('')}</div>
      <div class="dp-grid"></div>
      <div class="dp-foot">
        <span class="dp-selected tnum"></span>
        <button type="button" data-dp="today">오늘</button>
      </div>
    </div>`;
  const backdrop = document.createElement('div');
  backdrop.className = 'dp-backdrop';
  backdrop.hidden = true;
  document.body.append(backdrop, pop);

  function label(key) { return `${key} (${WEEK[Calc.dayOfWeek(key)]})`; }
  function inputOf(btn) { return $(btn.dataset.dateTarget); }

  function syncButton(btn) {
    const v = inputOf(btn).value;
    btn.querySelector('.dp-label').textContent = v ? label(v) : (btn.dataset.placeholder || '날짜 선택');
    btn.classList.toggle('empty', !v);
  }

  function refresh() { document.querySelectorAll('[data-date-target]').forEach(syncButton); }

  function set(inputId, value) {
    $(inputId).value = value || '';
    refresh();
  }

  function render() {
    const selected = inputOf(anchor).value;
    const today = Calc.todayKey();
    pop.querySelector('.dp-title').textContent = `${view.y}년 ${view.m}월`;
    pop.querySelector('.dp-selected').textContent = selected ? `선택: ${label(selected)}` : '선택 안 됨';
    const grid = pop.querySelector('.dp-grid');
    grid.replaceChildren();
    const lead = Calc.dayOfWeek(Calc.toKey(view.y, view.m, 1));
    for (let i = 0; i < lead; i++) grid.append(document.createElement('span'));
    const days = Calc.daysInMonth(view.y, view.m);
    for (let d = 1; d <= days; d++) {
      const key = Calc.toKey(view.y, view.m, d);
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'dp-day tnum';
      if (Calc.dayOfWeek(key) === 0) b.classList.add('sun');
      if (key === today) b.classList.add('today');
      if (key === selected) { b.classList.add('selected'); b.setAttribute('aria-pressed', 'true'); }
      b.dataset.day = key;
      b.textContent = String(d);
      b.setAttribute('aria-label', label(key));
      grid.append(b);
    }
  }

  function shift(delta) {
    const t = view.y * 12 + (view.m - 1) + delta;
    view = { y: Math.floor(t / 12), m: (t % 12) + 1 };
    render();
  }

  function place() {
    if (mobile()) { pop.style.left = ''; pop.style.top = ''; backdrop.hidden = false; return; }
    backdrop.hidden = true;
    const r = anchor.getBoundingClientRect();
    const w = pop.offsetWidth;
    const h = pop.offsetHeight;
    const left = Math.max(8, Math.min(r.left, window.innerWidth - w - 8));
    const below = r.bottom + 6;
    const top = below + h > window.innerHeight && r.top - h - 6 > 0 ? r.top - h - 6 : below;
    pop.style.left = `${left + window.scrollX}px`;
    pop.style.top = `${top + window.scrollY}px`;
  }

  function open(btn) {
    anchor = btn;
    const { y, m } = Calc.parseKey(inputOf(btn).value || Calc.todayKey());
    view = { y, m };
    render();
    pop.hidden = false;
    place();
    btn.setAttribute('aria-expanded', 'true');
    const focusEl = pop.querySelector('.dp-day.selected') || pop.querySelector('.dp-day.today') || pop.querySelector('.dp-day');
    if (focusEl) focusEl.focus({ preventScroll: true });
  }

  function close(returnFocus) {
    if (pop.hidden) return;
    pop.hidden = true;
    backdrop.hidden = true;
    if (anchor) {
      anchor.setAttribute('aria-expanded', 'false');
      if (returnFocus) anchor.focus({ preventScroll: true });
    }
    anchor = null;
  }

  function pick(key) {
    const btn = anchor;
    const input = inputOf(btn);
    input.value = key;
    syncButton(btn);
    close(true);
    input.dispatchEvent(new Event('datechange', { bubbles: true }));
  }

  // 팝업 안 클릭은 바깥 클릭으로 보지 않는다(달 이동으로 다시 그려진 버튼 포함)
  pop.addEventListener('click', (e) => {
    e.stopPropagation();
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.dp === 'prev') shift(-1);
    else if (b.dataset.dp === 'next') shift(1);
    else if (b.dataset.dp === 'today') pick(Calc.todayKey());
    else if (b.dataset.day) pick(b.dataset.day);
  });
  backdrop.addEventListener('click', () => close(true));
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-date-target]');
    if (btn) {
      if (btn === anchor) close(true);
      else open(btn);
      return;
    }
    close(false);
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(true); });
  window.addEventListener('resize', () => { if (!pop.hidden) place(); });

  document.querySelectorAll('[data-date-target]').forEach((btn) => {
    btn.setAttribute('aria-haspopup', 'dialog');
    btn.setAttribute('aria-expanded', 'false');
  });
  refresh();

  root.DatePicker = { set, refresh, close };
})(window);
