// 상태 보관, 저장 조율, 화면 갱신
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);

  let toastTimer = null;
  function showToast(message) {
    const el = $('toast');
    el.textContent = message;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, 5000);
  }

  const app = {
    userId: null,
    data: null,
    today: Calc.todayKey(),
    view: null,
    settingsOpen: false,

    async start() {
      try {
        this.userId = await Api.currentUserId();
        if (this.userId) await this.reload();
      } catch (e) {
        showToast(`시작 중 오류: ${e.message}`);
      }
      this.render();
    },

    async reload() {
      try {
        this.data = await Api.loadAll(this.userId);
      } catch (e) {
        showToast(`데이터를 불러오지 못했습니다: ${e.message}`);
      }
      this.render();
    },

    async signIn(loginId, password) {
      await Api.signIn(loginId, password);
      this.userId = await Api.currentUserId();
      this.view = null;
      await this.reload();
    },

    async signUp(loginId, name, password) {
      if (!Api.LOGIN_ID_RE.test(loginId)) throw new Error('아이디는 영문 소문자, 숫자, 밑줄(_) 3~20자입니다.');
      if (!name) throw new Error('이름을 입력하세요.');
      await Api.signUp(loginId, name, password);
      this.userId = await Api.currentUserId();
      if (!this.userId) await Api.signIn(loginId, password);
      this.userId = await Api.currentUserId();
      this.view = null;
      await this.reload();
    },

    async signOut() {
      try { await Api.signOut(); } catch (e) { showToast(`로그아웃 오류: ${e.message}`); }
      this.userId = null;
      this.data = null;
      this.settingsOpen = false;
      this.render();
    },

    // 화면 먼저 반영 → 저장. 실패하면 서버 상태로 되돌린다.
    async persist(applyLocal, remoteCall) {
      applyLocal(this.data);
      this.render();
      try {
        await remoteCall();
      } catch (e) {
        showToast(`저장 실패: ${e.message} — 서버 데이터를 다시 불러옵니다.`);
        await this.reload();
      }
    },

    setStatus(date, status) {
      return this.persist(
        (d) => { if (status === 'present') delete d.records[date]; else d.records[date] = status; },
        () => Api.setRecord(this.userId, date, status));
    },

    saveCourse(start, end) {
      this.settingsOpen = false;
      this.view = null;
      return this.persist(
        (d) => { d.profile.courseStart = start; d.profile.courseEnd = end; },
        () => Api.saveCourse(this.userId, start, end));
    },

    addUserHoliday(date, name) {
      return this.persist(
        (d) => { d.userHolidays[date] = name; },
        () => Api.addUserHoliday(this.userId, date, name));
    },

    deleteUserHoliday(date) {
      return this.persist(
        (d) => { delete d.userHolidays[date]; },
        () => Api.deleteUserHoliday(this.userId, date));
    },

    exportBackup() {
      const payload = {
        exportedAt: new Date().toISOString(),
        profile: this.data.profile,
        userHolidays: this.data.userHolidays,
        records: this.data.records,
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `attendance-${this.data.profile.loginId}-${this.today}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    },

    initialView() {
      const p = this.data.profile;
      const ref = this.today >= p.courseStart && this.today <= p.courseEnd ? this.today : p.courseStart;
      const { y, m } = Calc.parseKey(ref);
      return { y, m };
    },

    shiftMonth(delta) {
      const t = this.view.y * 12 + (this.view.m - 1) + delta;
      this.view = { y: Math.floor(t / 12), m: (t % 12) + 1 };
      this.render();
    },

    render() {
      const loggedIn = Boolean(this.userId && this.data);
      const configured = loggedIn && Boolean(this.data.profile.courseStart && this.data.profile.courseEnd);
      const showSettings = loggedIn && (!configured || this.settingsOpen);

      $('auth').hidden = loggedIn;
      $('settings').hidden = !showSettings;
      $('main').hidden = !configured || showSettings;
      $('cert-strip').hidden = !configured || showSettings;
      $('btn-settings').hidden = !configured;
      $('btn-logout').hidden = !loggedIn;
      $('btn-close-settings').hidden = !configured;
      $('user-name').textContent = loggedIn ? `${this.data.profile.name} (${this.data.profile.loginId})` : '';
      CalendarView.closeMenu();

      if (!loggedIn) return;
      SettingsView.render(this.data);
      if (!configured) return;

      if (!this.view) this.view = this.initialView();
      const p = this.data.profile;
      const course = { courseStart: p.courseStart, courseEnd: p.courseEnd, records: this.data.records };
      const holidays = Calc.mergeHolidays(this.data.publicHolidays, this.data.userHolidays);
      const stats = Calc.courseStats(course, holidays);
      const leave = Calc.leaveSummary(course, holidays, this.today);

      CalendarView.render({
        course,
        publicHolidays: this.data.publicHolidays,
        userHolidays: this.data.userHolidays,
        holidays,
        view: this.view,
        today: this.today,
        periods: stats.periods,
        overdrawn: leave.overdrawn,
        onPick: (date, status) => this.setStatus(date, status),
      });
      SummaryView.renderStrip($('cert-strip'), { profile: p, course: stats });
      SummaryView.render($('summary'), {
        course: stats,
        leave,
        upcoming: Calc.upcomingHolidays(course, holidays, this.today),
        userHolidays: this.data.userHolidays,
        today: this.today,
      });
    },
  };

  AuthView.bind({
    signIn: (id, pw) => app.signIn(id, pw),
    signUp: (id, name, pw) => app.signUp(id, name, pw),
  });
  SettingsView.bind({
    saveCourse: (s, e) => app.saveCourse(s, e),
    addUserHoliday: (d, n) => app.addUserHoliday(d, n),
    deleteUserHoliday: (d) => app.deleteUserHoliday(d),
    exportBackup: () => app.exportBackup(),
    close: () => { app.settingsOpen = false; app.render(); },
  });
  $('btn-prev').addEventListener('click', () => app.shiftMonth(-1));
  $('btn-next').addEventListener('click', () => app.shiftMonth(1));
  $('btn-today').addEventListener('click', () => { app.view = null; app.render(); });
  $('btn-settings').addEventListener('click', () => { app.settingsOpen = true; app.render(); });
  $('btn-logout').addEventListener('click', () => app.signOut());

  // 창을 켜둔 채 날짜가 바뀌면 오늘 기준 값을 다시 계산
  window.addEventListener('focus', () => {
    const t = Calc.todayKey();
    if (t !== app.today) { app.today = t; app.render(); }
  });

  window.app = app; // 디버깅용
  app.start();
})();
