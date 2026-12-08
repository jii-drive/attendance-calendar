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
    channel: null,          // 공통 휴일 실시간 구독
    lastLoadedAt: 0,
    suppressBannerUntil: 0, // 관리자 본인 변경 직후에는 알림을 띄우지 않는다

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
        this.lastLoadedAt = Date.now();
        $('update-banner').hidden = true;
        this.watchHolidays();
      } catch (e) {
        showToast(`데이터를 불러오지 못했습니다: ${e.message}`);
      }
      this.render();
    },

    // 공통 휴일이 바뀌면 상단에 알림 띠를 띄운다
    watchHolidays() {
      if (this.channel) return;
      this.channel = Api.subscribeHolidayChanges(() => {
        if (!this.data || Date.now() < this.suppressBannerUntil) return;
        $('update-banner').hidden = false;
      });
    },

    // 다른 창에 있다가 돌아오면 최신 데이터를 조용히 다시 불러온다
    async refreshOnReturn() {
      const t = Calc.todayKey();
      if (t !== this.today) { this.today = t; this.view = null; }
      if (this.refreshing) return;
      this.refreshing = true;
      try {
        if (this.userId && this.data && Date.now() - this.lastLoadedAt > 30 * 1000) await this.reload();
        else this.render();
      } finally {
        this.refreshing = false;
      }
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
      Api.unsubscribe(this.channel);
      this.channel = null;
      $('update-banner').hidden = true;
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

    addInstitutionHoliday(date, name) {
      if (this.data.publicHolidays[date]) {
        showToast(`${date}에는 이미 공통 휴일(${this.data.publicHolidays[date]})이 있습니다.`);
        return Promise.resolve();
      }
      this.suppressBannerUntil = Date.now() + 5000;
      return this.persist(
        (d) => { d.publicHolidays[date] = name; d.holidayKinds[date] = 'institution'; },
        () => Api.addInstitutionHoliday(date, name));
    },

    deleteInstitutionHoliday(date) {
      this.suppressBannerUntil = Date.now() + 5000;
      return this.persist(
        (d) => { delete d.publicHolidays[date]; delete d.holidayKinds[date]; },
        () => Api.deleteInstitutionHoliday(date));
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
        holidayKinds: this.data.holidayKinds,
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
        holidayKinds: this.data.holidayKinds,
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
    addInstitutionHoliday: (d, n) => app.addInstitutionHoliday(d, n),
    deleteInstitutionHoliday: (d) => app.deleteInstitutionHoliday(d),
    exportBackup: () => app.exportBackup(),
    close: () => { app.settingsOpen = false; app.render(); },
  });
  $('btn-prev').addEventListener('click', () => app.shiftMonth(-1));
  $('btn-next').addEventListener('click', () => app.shiftMonth(1));
  $('btn-today').addEventListener('click', () => { app.view = null; app.render(); });
  $('btn-settings').addEventListener('click', () => { app.settingsOpen = true; app.render(); });
  $('btn-logout').addEventListener('click', () => app.signOut());

  $('btn-apply-update').addEventListener('click', () => app.reload());
  // 창으로 돌아오면 날짜와 데이터를 갱신
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') app.refreshOnReturn();
  });
  window.addEventListener('focus', () => app.refreshOnReturn());

  window.app = app; // 디버깅용
  app.start();
})();
