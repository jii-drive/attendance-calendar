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
