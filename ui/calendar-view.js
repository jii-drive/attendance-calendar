// 월 달력과 날짜 상태 메뉴 (모바일에서는 하단 시트)
(function (root) {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const STATUS = {
    absent: { label: '결석' },
    late: { label: '지각' },
    early: { label: '조퇴' },
    leave: { label: '연차' },
  };
  const MENU_ITEMS = [['present', '출석'], ['absent', '결석'], ['late', '지각'], ['early', '조퇴'], ['leave', '연차']];
  const WEEK = ['일', '월', '화', '수', '목', '금', '토'];

  function span(cls, text) {
    const s = document.createElement('span');
    s.className = cls;
    if (text !== undefined) s.textContent = text;
    return s;
  }

  const NOTE_MAX = 500;
  const firstLine = (text) => text.split('\n')[0];

  // ctx: { course, publicHolidays, userHolidays, holidayKinds, holidays, view: {y, m}, today, periods, overdrawn, notes,
  //        onPick(date, status), onNote(date, body) }
  function render(ctx) {
    const { course, userHolidays, holidayKinds, holidays, view, today, periods, overdrawn, notes, onPick, onNote } = ctx;
    $('cal-title').textContent = `${view.y}년 ${view.m}월`;
    const grid = $('cal-grid');
    hidePeek();
    grid.replaceChildren();

    const lead = Calc.dayOfWeek(Calc.toKey(view.y, view.m, 1));
    for (let i = 0; i < lead; i++) grid.append(span('cell empty'));

    const periodStarts = new Map(periods.map((p) => [p.start, p.index]));
    const days = Calc.daysInMonth(view.y, view.m);
    for (let d = 1; d <= days; d++) {
      const key = Calc.toKey(view.y, view.m, d);
      const dow = Calc.dayOfWeek(key);
      const inCourse = key >= course.courseStart && key <= course.courseEnd;
      const workday = inCourse && Calc.isWorkday(key, holidays);
      const status = workday ? course.records[key] : undefined;
      const note = notes[key];

      // 모든 날짜를 누를 수 있다: 훈련일은 출결+메모, 그 외 날은 메모만
      const cell = document.createElement('button');
      cell.type = 'button';
      cell.className = 'cell';
      if (!workday) cell.classList.add('rest');
      if (!inCourse) cell.classList.add('outside');
      if (userHolidays[key]) cell.classList.add('mine');
      else if (holidayKinds[key] === 'institution') cell.classList.add('inst');
      else if (dow === 0 || holidays[key]) cell.classList.add('red');
      else if (dow === 6) cell.classList.add('sat');
      if (key === today) cell.classList.add('today');
      const isPeriodStart = inCourse && periodStarts.has(key);
      if (isPeriodStart) cell.classList.add('period-start');

      const top = span('cell-top');
      top.append(span('num tnum', String(d)));
      if (note) top.append(span('note-dot'));
      if (key === today) top.append(span('today-tag', 'TODAY'));
      cell.append(top);
      if (holidays[key]) cell.append(span('hname', holidays[key]));
      if (isPeriodStart) {
        const p = span('period', `${periodStarts.get(key) + 1}기간`);
        p.append(span('period-suffix', ' 시작'));
        cell.append(p);
      }
      if (status) {
        cell.append(span(`badge ${status}`, STATUS[status].label));
      }

      const tips = [];
      if (holidays[key]) tips.push(holidays[key]);
      if (status === 'leave' && overdrawn.includes(key)) {
        cell.classList.add('overdrawn');
        tips.push('이 날짜까지 적립된 연차가 부족합니다');
      }
      // 메모가 있는 날은 브라우저 툴팁 대신 메모 카드를 띄운다(휴일·연차 경고도 카드에 함께)
      if (note) bindPeek(cell, key, note, tips);
      else if (tips.length) cell.title = tips.join('\n');

      const labels = [`${view.m}월 ${d}일 ${WEEK[dow]}요일`];
      if (holidays[key]) labels.push(holidays[key]);
      if (workday) labels.push(status ? STATUS[status].label : '출석');
      if (note) labels.push('메모 있음');
      cell.setAttribute('aria-label', labels.join(', '));

      const day = { key, note: note || '', onNote };
      cell.addEventListener('click', () => {
        if (!closeMenu()) return; // 작성 중인 메모를 버리지 않기로 했으면 그대로 둔다
        if (workday) openMenu(cell, day, status || 'present', onPick);
        else openEditor(cell, day);
      });
      grid.append(cell);
    }
  }

  // --- 메모 미리보기 카드: 마우스를 올리거나 키보드로 초점을 옮기면 날짜 칸 옆에 펼친다 ---
  const canHover = window.matchMedia('(hover: hover) and (pointer: fine)');
  let peek = null;
  let peekTimer = null;
  let peekCell = null;

  function bindPeek(cell, key, note, tips) {
    const open = (delay) => {
      if (!canHover.matches && delay) return; // 터치 기기는 누르면 메뉴에서 본다
      clearTimeout(peekTimer);
      peekTimer = setTimeout(() => showPeek(cell, key, note, tips), delay);
    };
    cell.addEventListener('mouseenter', () => open(200));
    cell.addEventListener('mouseleave', hidePeek);
    cell.addEventListener('focus', () => { if (cell.matches(':focus-visible')) open(0); });
    cell.addEventListener('blur', hidePeek);
  }

  function showPeek(cell, key, note, tips) {
    if (!$('status-menu').hidden || !cell.isConnected) return; // 메뉴·편집기가 열려 있으면 띄우지 않는다
    if (!peek) {
      peek = document.createElement('div');
      peek.className = 'note-peek';
      peek.id = 'note-peek';
      peek.setAttribute('role', 'tooltip');
      document.body.append(peek);
    }
    peek.replaceChildren(span('peek-title', dayTitle(key, '메모')));
    for (const t of tips) peek.append(span('peek-meta', t));
    peek.append(span('peek-body', note));
    peek.hidden = false;
    peekCell = cell;
    cell.setAttribute('aria-describedby', 'note-peek');

    // 칸 오른쪽에 위쪽을 맞춰 놓고, 넘치면 왼쪽·위로 옮긴다
    const r = cell.getBoundingClientRect();
    const w = peek.offsetWidth;
    const h = peek.offsetHeight;
    const gap = 6;
    let left = r.right + gap;
    if (left + w > window.innerWidth - 8) left = r.left - w - gap;
    if (left < 8) left = Math.max(8, Math.min(r.left, window.innerWidth - w - 8));
    let top = r.top;
    if (top + h > window.innerHeight - 8) top = Math.max(8, window.innerHeight - h - 8);
    peek.style.left = `${left}px`;
    peek.style.top = `${top}px`;
  }

  function hidePeek() {
    clearTimeout(peekTimer);
    if (peek) peek.hidden = true;
    if (peekCell) peekCell.removeAttribute('aria-describedby');
    peekCell = null;
  }
  window.addEventListener('scroll', hidePeek, { passive: true });

  function dayTitle(key, suffix) {
    const { m, d } = Calc.parseKey(key);
    return `${m}월 ${d}일 (${WEEK[Calc.dayOfWeek(key)]}) ${suffix}`;
  }

  function menuButton(content, onClick, cls) {
    const b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('role', 'menuitem');
    if (cls) b.className = cls;
    b.append(...content);
    b.addEventListener('click', onClick);
    return b;
  }

  function openMenu(anchor, day, current, onPick) {
    const menu = $('status-menu');
    menu.replaceChildren();
    menu.classList.remove('editing');
    menu.setAttribute('role', 'menu');
    menu.append(span('menu-title', dayTitle(day.key, '출결')));
    for (const [value, label] of MENU_ITEMS) {
      menu.append(menuButton([span(`dot ${value}`), document.createTextNode(label)],
        () => { closeMenu(); onPick(day.key, value); }, value === current ? 'current' : ''));
    }
    menu.append(span('menu-sep'));
    if (day.note) {
      const preview = menuButton([span('menu-note-text', day.note)], () => openEditor(anchor, day), 'menu-note');
      preview.setAttribute('aria-label', `메모 수정: ${firstLine(day.note)}`);
      menu.append(preview);
    } else {
      menu.append(menuButton([span('note-icon', '✎'), document.createTextNode('메모 쓰기')],
        () => openEditor(anchor, day)));
    }
    show(menu, anchor, 176);
    menu.querySelector('button').focus({ preventScroll: true });
  }

  // 메모 편집기: 상태 메뉴 자리를 그대로 써서 데스크톱은 팝오버, 모바일은 하단 시트가 된다
  let dirty = false;
  function openEditor(anchor, day) {
    const menu = $('status-menu');
    menu.replaceChildren();
    menu.classList.add('editing');
    menu.setAttribute('role', 'dialog');
    menu.setAttribute('aria-label', dayTitle(day.key, '메모'));
    dirty = false;

    const form = document.createElement('form');
    form.className = 'note-editor';
    const area = document.createElement('textarea');
    area.maxLength = NOTE_MAX;
    area.rows = 5;
    area.value = day.note;
    area.placeholder = '이 날의 메모를 적어 두세요';
    area.setAttribute('aria-label', '메모 내용');
    const count = span('note-count tnum');
    const updateCount = () => { count.textContent = `${area.value.length}/${NOTE_MAX}`; };
    updateCount();
    area.addEventListener('input', () => { dirty = area.value !== day.note; updateCount(); });
    area.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); form.requestSubmit(); }
    });

    const actions = span('note-actions');
    const btn = (text, cls, onClick, type = 'button') => {
      const b = document.createElement('button');
      b.type = type;
      b.className = cls;
      b.textContent = text;
      if (onClick) b.addEventListener('click', onClick);
      return b;
    };
    if (day.note) {
      actions.append(btn('삭제', 'danger-sm note-delete', () => { closeMenu(true); day.onNote(day.key, ''); }));
    }
    actions.append(btn('취소', 'outline', () => closeMenu(true)), btn('저장', 'primary', null, 'submit'));
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const body = area.value;
      closeMenu(true);
      if (body.trim() !== day.note) day.onNote(day.key, body);
    });

    const foot = span('note-foot');
    foot.append(count, actions);
    form.append(area, foot);
    menu.append(span('menu-title', dayTitle(day.key, '메모')), form);
    show(menu, anchor, 300);
    area.focus({ preventScroll: true });
    area.setSelectionRange(area.value.length, area.value.length);
  }

  function show(menu, anchor, width) {
    hidePeek();
    const r = anchor.getBoundingClientRect();
    const left = Math.max(8, Math.min(r.left, window.innerWidth - width - 16));
    menu.style.left = `${left + window.scrollX}px`;
    menu.style.top = `${r.bottom + window.scrollY + 4}px`;
    $('menu-backdrop').hidden = false;
    menu.hidden = false;
  }

  // 작성 중인 메모가 있으면 바깥 클릭·Esc로 닫을 때 확인한다
  function closeMenu(force) {
    const menu = $('status-menu');
    if (menu.hidden) return true;
    if (force !== true && dirty && !window.confirm('작성 중인 메모를 버릴까요?')) return false;
    dirty = false;
    menu.hidden = true;
    menu.classList.remove('editing');
    $('menu-backdrop').hidden = true;
    return true;
  }

  document.addEventListener('click', (e) => {
    const menu = $('status-menu');
    if (!e.target.isConnected) return; // 메뉴 → 편집기로 바뀌며 사라진 버튼의 클릭
    if (!menu.hidden && !menu.contains(e.target) && !e.target.closest('button.cell')) closeMenu();
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeMenu(); });

  root.CalendarView = { render, closeMenu, isEditing: () => dirty };
})(window);
