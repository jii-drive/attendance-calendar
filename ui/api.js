// Supabase 호출을 모두 이 파일에 모은다.
(function (root) {
  'use strict';
  const cfg = root.APP_CONFIG;
  const client = root.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);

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

  async function signUp(loginId, name, password) {
    check(await client.auth.signUp({
      email: toEmail(loginId),
      password,
      options: { data: { login_id: loginId, name } },
    }));
  }

  async function signIn(loginId, password) {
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
    const [profile, pub, mine, recs] = await Promise.all([
      client.from('profiles').select('login_id, name, course_start, course_end').eq('user_id', userId).single(),
      client.from('public_holidays').select('date, name'),
      client.from('user_holidays').select('date, name').eq('user_id', userId),
      client.from('attendance_records').select('date, status').eq('user_id', userId),
    ]);
    const p = check(profile);
    return {
      profile: { loginId: p.login_id, name: p.name, courseStart: p.course_start, courseEnd: p.course_end },
      publicHolidays: toMap(check(pub), 'name'),
      userHolidays: toMap(check(mine), 'name'),
      records: toMap(check(recs), 'status'),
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

  async function addUserHoliday(userId, date, name) {
    check(await client.from('user_holidays').upsert({ user_id: userId, date, name }));
  }

  async function deleteUserHoliday(userId, date) {
    check(await client.from('user_holidays').delete().eq('user_id', userId).eq('date', date));
  }

  root.Api = {
    LOGIN_ID_RE, client, signUp, signIn, signOut, currentUserId,
    loadAll, saveCourse, setRecord, addUserHoliday, deleteUserHoliday,
  };
})(window);
