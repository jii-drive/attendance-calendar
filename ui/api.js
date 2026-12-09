// Supabase 호출을 모두 이 파일에 모은다.
(function (root) {
  'use strict';
  const cfg = root.APP_CONFIG;

  // 로그인 상태 유지: 켜면 세션 토큰을 localStorage(브라우저를 닫아도 유지),
  // 끄면 sessionStorage(탭·브라우저를 닫으면 로그아웃)에 둔다. 비밀번호는 어디에도 저장하지 않는다.
  const REMEMBER_KEY = 'attendance-calendar:remember';
  function remembering() {
    try { return localStorage.getItem(REMEMBER_KEY) !== '0'; } catch (e) { return true; }
  }
  function setRemember(on) {
    try { localStorage.setItem(REMEMBER_KEY, on ? '1' : '0'); } catch (e) { /* 저장소 차단 시 기본값 */ }
  }
  const authStorage = {
    getItem: (k) => (remembering() ? localStorage : sessionStorage).getItem(k),
    setItem: (k, v) => (remembering() ? localStorage : sessionStorage).setItem(k, v),
    removeItem: (k) => { localStorage.removeItem(k); sessionStorage.removeItem(k); },
  };

  const client = root.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY, {
    auth: { storage: authStorage, persistSession: true, autoRefreshToken: true },
  });

  const LOGIN_ID_RE = /^[a-z0-9_]{3,20}$/;
  const toEmail = (loginId) => `${loginId}@${cfg.LOGIN_EMAIL_DOMAIN}`;

  function check({ data, error }) {
    if (error) throw error;
    return data;
  }

  function toMap(rows, valueKey) {
    const out = {};
    for (const r of rows) out[r.date] = r[valueKey];
    return out;
  }

  async function signUp(loginId, name, password, remember = true) {
    setRemember(remember);
    check(await client.auth.signUp({
      email: toEmail(loginId),
      password,
      options: { data: { login_id: loginId, name } },
    }));
  }

  async function signIn(loginId, password, remember = true) {
    setRemember(remember);
    check(await client.auth.signInWithPassword({ email: toEmail(loginId), password }));
  }

  async function signOut() {
    check(await client.auth.signOut());
  }

  async function currentUserId() {
    const { data } = await client.auth.getSession();
    return data.session ? data.session.user.id : null;
  }

  async function loadAll(userId) {
    const [profile, pub, mine, recs, notes] = await Promise.all([
      client.from('profiles').select('login_id, name, course_start, course_end, is_admin').eq('user_id', userId).single(),
      client.from('public_holidays').select('date, name, kind'),
      client.from('user_holidays').select('date, name').eq('user_id', userId),
      client.from('attendance_records').select('date, status').eq('user_id', userId),
      client.from('day_notes').select('date, body').eq('user_id', userId),
    ]);
    const p = check(profile);
    const pubRows = check(pub);
    return {
      profile: {
        loginId: p.login_id, name: p.name, courseStart: p.course_start, courseEnd: p.course_end,
        isAdmin: Boolean(p.is_admin),
      },
      publicHolidays: toMap(pubRows, 'name'),
      holidayKinds: toMap(pubRows, 'kind'),
      userHolidays: toMap(check(mine), 'name'),
      records: toMap(check(recs), 'status'),
      // 메모 테이블(003 마이그레이션)이 아직 없어도 출결 화면은 열리게 한다
      notes: notes.error ? {} : toMap(notes.data, 'body'),
      notesError: notes.error ? notes.error.message : null,
    };
  }

  async function saveCourse(userId, courseStart, courseEnd) {
    check(await client.from('profiles')
      .update({ course_start: courseStart, course_end: courseEnd })
      .eq('user_id', userId));
  }

  // status === 'present' 이면 행 삭제(기록 없음 = 출석)
  async function setRecord(userId, date, status) {
    if (status === 'present') {
      check(await client.from('attendance_records').delete().eq('user_id', userId).eq('date', date));
    } else {
      check(await client.from('attendance_records')
        .upsert({ user_id: userId, date, status, updated_at: new Date().toISOString() }));
    }
  }

  // 메모: 내용이 있으면 저장, 비어 있으면 삭제 (하루 1개)
  async function setNote(userId, date, body) {
    if (!body) {
      check(await client.from('day_notes').delete().eq('user_id', userId).eq('date', date));
    } else {
      check(await client.from('day_notes')
        .upsert({ user_id: userId, date, body, updated_at: new Date().toISOString() }));
    }
  }

  async function addUserHoliday(userId, date, name) {
    check(await client.from('user_holidays').upsert({ user_id: userId, date, name }));
  }

  async function deleteUserHoliday(userId, date) {
    check(await client.from('user_holidays').delete().eq('user_id', userId).eq('date', date));
  }

  // 관리자 전용: 모든 수강생에게 공통 적용되는 기관 휴일 (RLS가 관리자·institution 종류만 허용)
  async function addInstitutionHoliday(date, name) {
    check(await client.from('public_holidays').insert({ date, name, kind: 'institution' }));
  }

  async function deleteInstitutionHoliday(date) {
    check(await client.from('public_holidays').delete().eq('date', date).eq('kind', 'institution'));
  }

  // 공통 휴일이 추가·삭제되면 onChange 호출. 반환값을 unsubscribe에 넘겨 해제한다.
  function subscribeHolidayChanges(onChange) {
    return client.channel('public-holidays')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'public_holidays' }, onChange)
      .subscribe();
  }

  function unsubscribe(channel) {
    if (channel) client.removeChannel(channel);
  }

  root.Api = {
    LOGIN_ID_RE, client, remembering, signUp, signIn, signOut, currentUserId,
    loadAll, saveCourse, setRecord, setNote, addUserHoliday, deleteUserHoliday,
    addInstitutionHoliday, deleteInstitutionHoliday, subscribeHolidayChanges, unsubscribe,
  };
})(window);
