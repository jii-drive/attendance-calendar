-- 002: 관리자 지정 + 기관 휴일(모든 수강생 공통) + 실시간 변경 알림
-- schema.sql 을 이미 실행한 프로젝트에서 한 번 실행한다. 기존 데이터는 그대로 둔다.

-- 1) 관리자 표시. 사용자는 앱에서 바꿀 수 없다(profiles 수정 권한은 과정 기간 컬럼뿐).
alter table public.profiles add column is_admin boolean not null default false;

-- 2) 휴일 종류에 기관 휴일 추가
alter table public.public_holidays drop constraint public_holidays_kind_check;
alter table public.public_holidays add constraint public_holidays_kind_check
  check (kind in ('legal', 'substitute', 'temporary', 'institution'));

-- 3) 현재 로그인 사용자가 관리자인지
create function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select p.is_admin from public.profiles p where p.user_id = (select auth.uid())),
    false
  );
$$;
revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- 4) 관리자는 앱에서 기관 휴일만 추가·삭제할 수 있다. 법정공휴일은 계속 대시보드에서만 관리한다.
grant insert, delete on public.public_holidays to authenticated;
create policy public_holidays_admin_insert on public.public_holidays
  for insert to authenticated
  with check ((select public.is_admin()) and kind = 'institution');
create policy public_holidays_admin_delete on public.public_holidays
  for delete to authenticated
  using ((select public.is_admin()) and kind = 'institution');

-- 5) 공통 휴일 변경을 열려 있는 화면에 실시간으로 알린다
alter publication supabase_realtime add table public.public_holidays;
