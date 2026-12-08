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

  // 아이디 자체의 문제(중복·형식)는 아이디 칸 바로 아래에 보여 준다
  const ID_ERRORS = ['이미 사용 중인 아이디입니다.', '아이디는 영문 소문자, 숫자, 밑줄(_) 3~20자입니다.'];

  function setLoginError(text) {
    $('login-error').textContent = text;
    $('in-login').classList.toggle('invalid', Boolean(text));
    $('in-login').setAttribute('aria-invalid', String(Boolean(text)));
  }

  function showError(text) {
    if (ID_ERRORS.includes(text)) {
      setLoginError(text);
      $('in-login').focus();
      $('in-login').select();
    } else {
      $('auth-error').textContent = text;
    }
  }

  function setMode(signup) {
    signupMode = signup;
    $('auth-title').textContent = signup ? '회원가입' : '로그인';
    $('auth-submit').textContent = signup ? '가입하기' : '로그인';
    $('auth-subtitle').textContent = signup
      ? '새 수강생 계정을 등록하고 과정 기간을 설정하세요'
      : '수강생 출결·연차 기록 열람을 위해 로그인하세요';
    $('auth-toggle-hint').textContent = signup ? '이미 계정이 있나요?' : '처음이신가요?';
    $('auth-toggle').textContent = signup ? '로그인' : '회원가입';
    $('name-row').hidden = !signup;
    $('in-name').required = signup;
    $('in-password').autocomplete = signup ? 'new-password' : 'current-password';
    $('auth-error').textContent = '';
    setLoginError('');
  }

  // handlers: { signIn(loginId, password, remember), signUp(loginId, name, password, remember) } — 둘 다 Promise
  function bind(handlers) {
    $('auth-toggle').addEventListener('click', () => setMode(!signupMode));
    $('in-login').addEventListener('input', () => setLoginError(''));
    $('auth-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const loginId = $('in-login').value.trim().toLowerCase();
      const name = $('in-name').value.trim();
      const password = $('in-password').value;
      const remember = $('in-remember').checked;
      const errEl = $('auth-error');
      errEl.textContent = '';
      setLoginError('');
      $('auth-submit').disabled = true;
      try {
        if (signupMode) await handlers.signUp(loginId, name, password, remember);
        else await handlers.signIn(loginId, password, remember);
        $('auth-form').reset();
        $('in-remember').checked = remember;
        setMode(false);
      } catch (err) {
        showError(translate(err)); // 실패해도 입력값은 지우지 않는다
      } finally {
        $('auth-submit').disabled = false;
      }
    });
    $('in-remember').checked = Api.remembering();
    setMode(false);
  }

  root.AuthView = { bind };
})(window);
