// Supabase 연결 정보. docs/supabase-setup.md 4단계를 따라 채운다.
// 공개 키(anon / sb_publishable_)만 넣는다. service_role / sb_secret_ 키는 절대 넣지 않는다.
window.APP_CONFIG = {
  SUPABASE_URL: 'https://hafjzpppkgjigvwvkxtn.supabase.co',
  SUPABASE_ANON_KEY: 'sb_publishable_wZQzCSAdZ0eJ0jV5FCEeoQ_6gIRkrvz',
  // 아이디를 Supabase 인증용 이메일로 바꿀 때 쓰는 도메인. 메일은 발송되지 않는다.
  LOGIN_EMAIL_DOMAIN: 'attendance-calendar.dev',
};
