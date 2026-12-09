-- 003: 일자별 메모 (출결 기록과 별개, 하루 1개, 본인만)
-- schema.sql·002 를 실행한 프로젝트에서 한 번 실행한다. 기존 데이터는 그대로 둔다.

create table public.day_notes (
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  date       date not null,
  body       text not null check (char_length(body) between 1 and 500),
  updated_at timestamptz not null default now(),
  primary key (user_id, date)
);

grant select, insert, update, delete on public.day_notes to authenticated;
alter table public.day_notes enable row level security;
create policy day_notes_own on public.day_notes
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
