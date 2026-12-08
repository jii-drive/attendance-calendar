// 설정: 과정 기간, 내 휴일, 백업 내보내기
(function (root) {
  'use strict';
  const $ = (id) => document.getElementById(id);

  // data: app.data
  function render(data) {
    $('in-start').value = data.profile.courseStart || '';
    $('in-end').value = data.profile.courseEnd || '';
    const list = $('user-holiday-list');
    list.replaceChildren();
    const keys = Object.keys(data.userHolidays).sort();
    if (keys.length === 0) {
      const li = document.createElement('li');
      li.className = 'muted';
      li.textContent = '등록된 내 휴일이 없습니다.';
      list.append(li);
    }
    for (const key of keys) {
      const li = document.createElement('li');
      li.textContent = `${key} ${data.userHolidays[key]}`;
      const del = document.createElement('button');
      del.type = 'button';
      del.textContent = '삭제';
      del.dataset.date = key;
      li.append(del);
      list.append(li);
    }
  }

  // handlers: { saveCourse(start, end), addUserHoliday(date, name), deleteUserHoliday(date), exportBackup(), close() }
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
    $('btn-export').addEventListener('click', () => handlers.exportBackup());
    $('btn-close-settings').addEventListener('click', () => handlers.close());
  }

  root.SettingsView = { render, bind };
})(window);
