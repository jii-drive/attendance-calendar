// 설정: 과정 기간, 내 휴일, (관리자) 기관 휴일, 백업 내보내기
(function (root) {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const WEEK = ['일', '월', '화', '수', '목', '금', '토'];
  const dotted = (key) => key.replace(/-/g, '.');

  function holidayItem(date, name, dataKey) {
    const li = document.createElement('li');
    const main = document.createElement('div');
    main.className = 'hl-main';
    const d = document.createElement('span');
    d.className = 'date tnum';
    d.textContent = `${date} (${WEEK[Calc.dayOfWeek(date)]})`;
    const n = document.createElement('span');
    n.className = 'name';
    n.textContent = name;
    main.append(d, n);
    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'danger-sm';
    del.textContent = '삭제';
    del.dataset[dataKey] = date;
    del.setAttribute('aria-label', `${date} ${name} 삭제`);
    li.append(main, del);
    return li;
  }

  function emptyItem(text) {
    const li = document.createElement('li');
    li.className = 'empty';
    li.textContent = text;
    return li;
  }

  // 과정 기간 배지: "6개 단위기간 · 2026.11.02 — 2027.04.30"
  function renderBadge() {
    const start = $('in-start').value;
    const end = $('in-end').value;
    const badge = $('course-badge');
    if (!start || !end || end < start) { badge.hidden = true; return; }
    badge.textContent = `${Calc.unitPeriods(start, end).length}개 단위기간 · ${dotted(start)} — ${dotted(end)}`;
    badge.hidden = false;
  }

  // 저장된 과정 기간이 바뀌었을 때만 입력값을 덮어쓴다 (휴일 추가 등으로 다시 그려져도 고르던 날짜 유지)
  let shownCourse = null;
  function discardEdits() { shownCourse = null; }

  // data: app.data
  function render(data) {
    const saved = `${data.profile.courseStart}|${data.profile.courseEnd}`;
    if (saved !== shownCourse) {
      DatePicker.set('in-start', data.profile.courseStart);
      DatePicker.set('in-end', data.profile.courseEnd);
      $('course-error').textContent = '';
      shownCourse = saved;
    }
    renderBadge();

    const list = $('user-holiday-list');
    list.replaceChildren();
    const keys = Object.keys(data.userHolidays).sort();
    if (keys.length === 0) list.append(emptyItem('등록된 내 휴일이 없습니다.'));
    for (const key of keys) list.append(holidayItem(key, data.userHolidays[key], 'date'));

    // 관리자 전용: 기관 휴일 (모든 수강생 공통)
    $('admin-holidays').hidden = !data.profile.isAdmin;
    const inst = $('inst-holiday-list');
    inst.replaceChildren();
    if (data.profile.isAdmin) {
      const instKeys = Object.keys(data.holidayKinds).filter((k) => data.holidayKinds[k] === 'institution').sort();
      if (instKeys.length === 0) inst.append(emptyItem('등록된 기관 휴일이 없습니다.'));
      for (const key of instKeys) inst.append(holidayItem(key, data.publicHolidays[key], 'instDate'));
    }
  }

  // 날짜를 고르지 않고 추가를 누르면 날짜 선택 팝업을 연다
  function requireDate(inputId) {
    if ($(inputId).value) return true;
    document.querySelector(`[data-date-target="${inputId}"]`).click();
    return false;
  }

  // handlers: { saveCourse(start, end), addUserHoliday(date, name), deleteUserHoliday(date),
  //             addInstitutionHoliday(date, name), deleteInstitutionHoliday(date), exportBackup(), close() }
  function bind(handlers) {
    $('course-form').addEventListener('datechange', renderBadge);
    $('course-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const start = $('in-start').value;
      const end = $('in-end').value;
      let error = '';
      if (!start || !end) error = '개강일과 종강일을 모두 선택하세요.';
      else if (end < start) error = '종강일이 개강일보다 빠릅니다.';
      $('course-error').textContent = error;
      if (!error) handlers.saveCourse(start, end);
    });
    $('holiday-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const name = $('in-hname').value.trim();
      if (!requireDate('in-hday') || !name) return;
      handlers.addUserHoliday($('in-hday').value, name);
      $('holiday-form').reset();
      DatePicker.set('in-hday', '');
    });
    $('user-holiday-list').addEventListener('click', (e) => {
      const date = e.target.dataset && e.target.dataset.date;
      if (date) handlers.deleteUserHoliday(date);
    });
    $('inst-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const name = $('in-iname').value.trim();
      if (!requireDate('in-iday') || !name) return;
      handlers.addInstitutionHoliday($('in-iday').value, name);
      $('inst-form').reset();
      DatePicker.set('in-iday', '');
    });
    $('inst-holiday-list').addEventListener('click', (e) => {
      const date = e.target.dataset && e.target.dataset.instDate;
      if (date && window.confirm(`${date} 기관 휴일을 삭제할까요? 모든 수강생의 달력에서 사라집니다.`)) {
        handlers.deleteInstitutionHoliday(date);
      }
    });
    $('btn-export').addEventListener('click', () => handlers.exportBackup());
    $('btn-close-settings').addEventListener('click', () => handlers.close());
  }

  root.SettingsView = { render, bind, discardEdits };
})(window);
