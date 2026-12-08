# Supabase 준비하기

이 앱은 Supabase에 로그인 정보와 출결 데이터를 저장합니다. 처음 한 번만 아래 순서대로 준비하세요.

## 1. 프로젝트 만들기
1. https://supabase.com 에 가입하고 **New project**를 만듭니다. 지역은 `Northeast Asia (Seoul)`을 고릅니다.
2. 데이터베이스 비밀번호는 따로 보관합니다(앱에서는 쓰지 않습니다).

## 2. 테이블 만들기
1. 왼쪽 메뉴 **SQL Editor**에서 새 쿼리를 열고 `supabase/schema.sql` 내용을 붙여넣어 **Run** 합니다.
2. 새 쿼리에 `supabase/seed_holidays.sql`을 붙여넣어 **Run** 합니다.
3. **Table Editor**에서 `public_holidays`에 7개 행이 보이면 성공입니다.

## 3. 이메일 확인 끄기
이 앱은 아이디를 내부용 이메일로 바꿔 쓰므로 확인 메일을 보내면 안 됩니다.
1. **Authentication → Sign In / Providers → Email**로 갑니다.
2. **Confirm email**을 끄고 저장합니다.

## 4. 앱에 연결하기
1. **Project Settings → API Keys**(또는 **Data API**)에서 **Project URL**과 공개 키(`anon` 또는 `sb_publishable_...`)를 복사합니다.
2. `config.js`의 `SUPABASE_URL`, `SUPABASE_ANON_KEY`에 붙여넣습니다.
   - 공개 키는 브라우저에 노출돼도 되는 키입니다. 데이터 보호는 RLS 정책이 합니다.
   - `service_role`/`sb_secret_...` 키는 **절대** 넣지 마세요.

## 공휴일 관리 (관리자)
- **추가**: Table Editor → `public_holidays` → **Insert row**. `date`(YYYY-MM-DD), `name`, `kind`(`legal`, `substitute`, `temporary` 중 하나)를 입력합니다.
- **수정·삭제**: 같은 화면에서 행을 고치거나 지웁니다.
- 변경 사항은 사용자가 앱을 새로고침하면 반영됩니다.

## 비밀번호를 잊은 사용자
**Authentication → Users**에서 해당 사용자(`아이디@도메인`)를 찾아 비밀번호를 새로 지정하고 알려줍니다.
