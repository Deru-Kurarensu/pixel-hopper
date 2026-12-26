create table public.scores (
  id bigint generated always as identity primary key,
  nickname text not null check (nickname ~ '^[A-Za-z0-9 _-]{1,20}$'),
  score integer not null check (score between 0 and 100000),
  level smallint not null check (level between 1 and 3),
  created_at timestamptz not null default now()
);

-- Finish time, only for runs that cleared every level.
alter table public.scores add column time_ms integer
  check (time_ms is null or (level = 3 and time_ms between 27000 and 3600000));
create index scores_fastest_idx on public.scores (time_ms, created_at) where time_ms is not null;

create index scores_top_idx on public.scores (score desc, created_at);

alter table public.scores enable row level security;

revoke all on public.scores from anon, authenticated;
grant select on public.scores to anon;
grant insert (nickname, score, level, time_ms) on public.scores to anon;

create policy "Anyone can read scores" on public.scores
  for select to anon using (true);

create policy "Anyone can add a score" on public.scores
  for insert to anon
  with check (score between 0 and 100000 and level between 1 and 3);
