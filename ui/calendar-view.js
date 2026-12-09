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
      if (note) tips.push(`메모: ${firstLine(note)}`);
      if (tips.length) cell.title = tips.join('\n');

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
