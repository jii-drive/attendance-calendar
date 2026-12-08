// 월 달력과 날짜 상태 메뉴 (모바일에서는 하단 시트)
(function (root) {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const STATUS = {
    absent: { label: '결석', short: '결' },
    late: { label: '지각', short: '지' },
    early: { label: '조퇴', short: '조' },
    leave: { label: '연차', short: '연' },
  };
  const MENU_ITEMS = [['present', '출석'], ['absent', '결석'], ['late', '지각'], ['early', '조퇴'], ['leave', '연차']];
  const WEEK = ['일', '월', '화', '수', '목', '금', '토'];

  function span(cls, text) {
    const s = document.createElement('span');
    s.className = cls;
    if (text !== undefined) s.textContent = text;
    return s;
  }

  // ctx: { course, publicHolidays, userHolidays, holidayKinds, holidays, view: {y, m}, today, periods, overdrawn, onPick(date, status) }
  function render(ctx) {
    const { course, userHolidays, holidayKinds, holidays, view, today, periods, overdrawn, onPick } = ctx;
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

      const cell = document.createElement(workday ? 'button' : 'div');
      cell.className = 'cell';
      if (workday) cell.type = 'button';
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
      if (key === today) top.append(span('today-tag', 'TODAY'));
      cell.append(top);
      if (holidays[key]) cell.append(span('hname', holidays[key]));
      if (isPeriodStart) cell.append(span('period', `${periodStarts.get(key) + 1}기간 시작`));
      if (status) {
        const b = span(`badge ${status}`);
        b.append(span('full', STATUS[status].label), span('short', STATUS[status].short));
        cell.append(b);
      }
      if (status === 'leave' && overdrawn.includes(key)) {
        cell.classList.add('overdrawn');
        cell.title = '이 날짜까지 적립된 연차가 부족합니다';
      }

      if (workday) {
        const label = status ? STATUS[status].label : '출석';
        cell.setAttribute('aria-label', `${view.m}월 ${d}일 ${WEEK[dow]}요일, ${label}`);
        cell.addEventListener('click', () => openMenu(cell, key, status || 'present', onPick));
      } else if (holidays[key]) {
        cell.title = holidays[key];
      }
      grid.append(cell);
    }
  }

  function openMenu(anchor, key, current, onPick) {
    const menu = $('status-menu');
    menu.replaceChildren();
    const { m, d } = Calc.parseKey(key);
    menu.append(span('menu-title', `${m}월 ${d}일 (${WEEK[Calc.dayOfWeek(key)]}) 출결`));
    for (const [value, label] of MENU_ITEMS) {
      const b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('role', 'menuitem');
      if (value === current) b.className = 'current';
      b.append(span(`dot ${value}`), document.createTextNode(label));
      b.addEventListener('click', () => { closeMenu(); onPick(key, value); });
      menu.append(b);
    }
    const r = anchor.getBoundingClientRect();
    const left = Math.max(8, Math.min(r.left, window.innerWidth - 176));
    menu.style.left = `${left + window.scrollX}px`;
    menu.style.top = `${r.bottom + window.scrollY + 4}px`;
    $('menu-backdrop').hidden = false;
    menu.hidden = false;
    menu.querySelector('button').focus({ preventScroll: true });
  }

  function closeMenu() {
    $('status-menu').hidden = true;
    $('menu-backdrop').hidden = true;
  }

  document.addEventListener('click', (e) => {
    const menu = $('status-menu');
    if (!menu.hidden && !menu.contains(e.target) && !e.target.closest('button.cell')) closeMenu();
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeMenu(); });

  root.CalendarView = { render, closeMenu };
})(window);
