-- 법정공휴일 2026-11-01 ~ 2027-04-30 (정부 월력요항 기준). 여러 번 실행해도 안전하다.
insert into public.public_holidays (date, name, kind) values
  ('2026-12-25', '기독탄신일',         'legal'),
  ('2027-01-01', '1월 1일',            'legal'),
  ('2027-02-06', '설 연휴',            'legal'),
  ('2027-02-07', '설날',               'legal'),
  ('2027-02-08', '설 연휴',            'legal'),
  ('2027-02-09', '설 연휴 대체공휴일', 'substitute'),
  ('2027-03-01', '3·1절',              'legal')
on conflict (date) do update set name = excluded.name, kind = excluded.kind;
