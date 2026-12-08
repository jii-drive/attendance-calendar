# Supabase 준비하기

이 앱은 Supabase에 로그인 정보와 출결 데이터를 저장합니다. 처음 한 번만 아래 순서대로 준비하세요.

## 1. 프로젝트 만들기
1. https://supabase.com 에 가입하고 **New project**를 만듭니다. 지역은 `Northeast Asia (Seoul)`을 고릅니다.
2. 데이터베이스 비밀번호는 따로 보관합니다(앱에서는 쓰지 않습니다).

## 2. 테이블 만들기
1. 왼쪽 메뉴 **SQL Editor**에서 새 쿼리를 열고 `supabase/schema.sql` 내용을 붙여넣어 **Run** 합니다.
2. 새 쿼리에 `supabase/seed_holidays.sql`을 붙여넣어 **Run** 합니다.
3. 새 쿼리에 `supabase/migrations/002_admin_institution_holidays.sql`을 붙여넣어 **Run** 합니다(관리자·기관 휴일·실시간 알림).
4. **Table Editor**에서 `public_holidays`에 7개 행이 보이면 성공입니다.

## 3. 이메일 확인 끄기
이 앱은 아이디를 내부용 이메일로 바꿔 쓰므로 확인 메일을 보내면 안 됩니다.
1. **Authentication → Sign In / Providers → Email**로 갑니다.
2. **Confirm email**을 끄고 저장합니다.

## 4. 앱에 연결하기
1. **Project Settings → API Keys**(또는 **Data API**)에서 **Project URL**과 공개 키(`anon` 또는 `sb_publishable_...`)를 복사합니다.
2. `config.js`의 `SUPABASE_URL`, `SUPABASE_ANON_KEY`에 붙여넣습니다.
   - 공개 키는 브라우저에 노출돼도 되는 키입니다. 데이터 보호는 RLS 정책이 합니다.
   - `service_role`/`sb_secret_...` 키는 **절대** 넣지 마세요.

## 관리자 지정
SQL Editor에서 관리자로 지정할 계정의 아이디를 넣어 실행합니다.

```sql
update public.profiles set is_admin = true where login_id = '내아이디';
```

해제할 때는 `true`를 `false`로 바꿔 실행합니다. 관리자는 앱을 새로고침하면 설정 화면에 **기관 휴일** 칸이 보입니다.

## 공통 휴일 관리
- **기관 휴일(모든 수강생 공통)**: 관리자 계정으로 앱에 로그인 → **설정 → 기관 휴일**에서 추가·삭제합니다.
- **법정공휴일·임시공휴일**: Table Editor → `public_holidays` → **Insert row**. `date`(YYYY-MM-DD), `name`, `kind`(`legal`, `substitute`, `temporary`)를 입력합니다. 앱에서는 수정할 수 없습니다.
- 공통 휴일이 바뀌면 앱을 열어 둔 수강생 화면 상단에 "공통 휴일이 변경되었습니다 [반영하기]" 알림이 뜹니다. 다른 창에 있던 수강생은 앱으로 돌아올 때 자동으로 반영됩니다.

## 비밀번호를 잊은 사용자
**Authentication → Users**에서 해당 사용자(`아이디@도메인`)를 찾아 비밀번호를 새로 지정하고 알려줍니다.
