// 설정: 과정 기간, 내 휴일, 백업 내보내기
(function (root) {
  'use strict';
  const $ = (id) => document.getElementById(id);

  function holidayItem(date, name, dataKey) {
    const li = document.createElement('li');
    li.textContent = `${date} ${name}`;
    const del = document.createElement('button');
    del.type = 'button';
    del.textContent = '삭제';
    del.dataset[dataKey] = date;
    li.append(del);
    return li;
  }

  function emptyItem(text) {
    const li = document.createElement('li');
    li.className = 'muted';
    li.textContent = text;
    return li;
  }

  // data: app.data
  function render(data) {
    $('in-start').value = data.profile.courseStart || '';
    $('in-end').value = data.profile.courseEnd || '';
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

  // handlers: { saveCourse(start, end), addUserHoliday(date, name), deleteUserHoliday(date),
  //             addInstitutionHoliday(date, name), deleteInstitutionHoliday(date), exportBackup(), close() }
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
    $('inst-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const date = $('in-iday').value;
      const name = $('in-iname').value.trim();
      if (!date || !name) return;
      handlers.addInstitutionHoliday(date, name);
      $('inst-form').reset();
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

  root.SettingsView = { render, bind };
})(window);
