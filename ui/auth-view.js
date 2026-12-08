// 로그인/회원가입 폼. 실제 호출은 app이 넘겨준 콜백으로 한다.
(function (root) {
  'use strict';
  const $ = (id) => document.getElementById(id);
  let signupMode = false;

  function translate(err) {
    const msg = (err && err.message) || String(err);
    if (/invalid login credentials/i.test(msg)) return '아이디 또는 비밀번호가 올바르지 않습니다.';
    if (/already registered|already exists/i.test(msg)) return '이미 사용 중인 아이디입니다.';
    if (/password should be at least/i.test(msg)) return '비밀번호는 6자 이상이어야 합니다.';
    if (/database error saving new user/i.test(msg)) return '가입 정보를 저장하지 못했습니다. 아이디와 이름 형식을 확인하세요.';
    if (/failed to fetch|network/i.test(msg)) return '서버에 연결할 수 없습니다. 인터넷 연결과 config.js 설정을 확인하세요.';
    return msg;
  }

  function setMode(signup) {
    signupMode = signup;
    $('auth-title').textContent = signup ? '회원가입' : '로그인';
    $('auth-submit').textContent = signup ? '가입하기' : '로그인';
    $('auth-toggle').textContent = signup ? '이미 계정이 있나요? 로그인' : '처음이신가요? 회원가입';
    $('name-row').hidden = !signup;
    $('in-name').required = signup;
    $('in-password').autocomplete = signup ? 'new-password' : 'current-password';
    $('auth-error').textContent = '';
  }

  // handlers: { signIn(loginId, password), signUp(loginId, name, password) } — 둘 다 Promise
  function bind(handlers) {
    $('auth-toggle').addEventListener('click', () => setMode(!signupMode));
    $('auth-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const loginId = $('in-login').value.trim().toLowerCase();
      const name = $('in-name').value.trim();
      const password = $('in-password').value;
      const errEl = $('auth-error');
      errEl.textContent = '';
      $('auth-submit').disabled = true;
      try {
        if (signupMode) await handlers.signUp(loginId, name, password);
        else await handlers.signIn(loginId, password);
        $('auth-form').reset();
        setMode(false);
      } catch (err) {
        errEl.textContent = translate(err);
      } finally {
        $('auth-submit').disabled = false;
      }
    });
    setMode(false);
  }

  root.AuthView = { bind };
})(window);
