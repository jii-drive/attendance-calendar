-- 교육 출결 달력 스키마. Supabase SQL Editor에서 한 번 실행한다.

create table public.profiles (
  user_id      uuid primary key references auth.users (id) on delete cascade,
  login_id     text not null unique check (login_id ~ '^[a-z0-9_]{3,20}$'),
  name         text not null check (char_length(name) between 1 and 30),
  course_start date,
  course_end   date,
  check (course_start is null or course_end is null or course_end >= course_start)
);

create table public.public_holidays (
  date date primary key,
  name text not null,
  kind text not null check (kind in ('legal', 'substitute', 'temporary'))
);

create table public.user_holidays (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  date    date not null,
  name    text not null check (char_length(name) between 1 and 30),
  primary key (user_id, date)
);

create table public.attendance_records (
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  date       date not null,
  status     text not null check (status in ('absent', 'late', 'early', 'leave')),
  updated_at timestamptz not null default now(),
  primary key (user_id, date)
);

-- 일자별 메모: 출결과 별개, 하루 1개 (003 마이그레이션과 같다)
create table public.day_notes (
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  date       date not null,
  body       text not null check (char_length(body) between 1 and 500),
  updated_at timestamptz not null default now(),
  primary key (user_id, date)
);

-- Data API 권한. 2026-05-30 이후 새 프로젝트는 public 테이블 권한이 자동 부여되지 않으므로 명시한다.
-- anon(비로그인)에는 아무 권한도 주지 않는다.
grant select on public.profiles to authenticated;
grant select on public.public_holidays to authenticated;
grant select, insert, update, delete on public.user_holidays to authenticated;
grant select, insert, update, delete on public.attendance_records to authenticated;
grant select, insert, update, delete on public.day_notes to authenticated;

alter table public.profiles           enable row level security;
alter table public.public_holidays    enable row level security;
alter table public.user_holidays      enable row level security;
alter table public.attendance_records enable row level security;
alter table public.day_notes          enable row level security;

-- profiles: 본인 행만 읽기, 과정 기간 컬럼만 수정. 행 생성은 아래 트리거가 한다.
create policy profiles_select_own on public.profiles
  for select to authenticated using (user_id = (select auth.uid()));
create policy profiles_update_own on public.profiles
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke update on public.profiles from authenticated;
grant update (course_start, course_end) on public.profiles to authenticated;

-- public_holidays: 로그인 사용자 모두 읽기. 쓰기 정책 없음 → 대시보드(관리자)에서만 수정.
create policy public_holidays_read on public.public_holidays
  for select to authenticated using (true);

-- user_holidays, attendance_records, day_notes: 본인 행만
create policy user_holidays_own on public.user_holidays
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy attendance_records_own on public.attendance_records
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy day_notes_own on public.day_notes
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- 가입 시 profiles 행 생성 (메타데이터 login_id, name 사용)
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (user_id, login_id, name)
  values (new.id, new.raw_user_meta_data ->> 'login_id', new.raw_user_meta_data ->> 'name');
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
