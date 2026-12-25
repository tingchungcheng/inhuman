-- The online leaderboard. Paste all of it into the SQL Editor of the Supabase
-- project and press Run. Running it again is safe: scores stay.
-- Only the game's server (api/scores.ts, with the secret key) may use any of it.

create table if not exists public.leaderboard (
  player uuid primary key,
  name text not null check (char_length(name) between 1 and 16),
  kills integer not null check (kills >= 0),
  -- 210 = got to 2-1; the last digit is 1 when every level was cleared
  depth integer not null check (depth > 0),
  -- score of the run that got furthest: decides between players at the same level
  depth_score integer not null check (depth_score >= 0),
  -- fastest full clear, and how many levels the game had at that time
  clear_ms integer check (clear_ms > 0),
  clear_levels integer not null default 0,
  score integer not null check (score >= 0),
  updated_at timestamptz not null default now()
);
alter table public.leaderboard enable row level security;

-- Fastest clears of one level ("2-1") or one big stage ("2").
create table if not exists public.leaderboard_times (
  player uuid not null references public.leaderboard on delete cascade,
  course text not null check (char_length(course) between 1 and 8),
  ms integer not null check (ms > 0),
  updated_at timestamptz not null default now(),
  primary key (player, course)
);
create index if not exists leaderboard_times_course on public.leaderboard_times (course, ms);
alter table public.leaderboard_times enable row level security;

create or replace view public.leaderboard_ranked with (security_invoker = true) as
select
  *,
  rank() over (order by kills desc) as kills_rank,
  rank() over (order by depth desc, depth_score desc) as level_rank,
  case when clear_ms is not null then rank() over (order by clear_levels desc, clear_ms asc nulls last) end as time_rank,
  rank() over (order by score desc) as score_rank
from public.leaderboard;

-- The version from before levels were timed; calls without p_times still work
drop function if exists public.leaderboard_submit(uuid, text, integer, integer, integer, integer, integer);

-- Keeps the best of every kind, so sending the same run twice changes nothing.
create or replace function public.leaderboard_submit(
  p_player uuid, p_name text, p_kills integer, p_depth integer, p_score integer, p_clear_ms integer, p_clear_levels integer,
  p_times jsonb default '{}'
) returns json language plpgsql set search_path = '' as $$
begin
  insert into public.leaderboard as l (player, name, kills, depth, depth_score, clear_ms, clear_levels, score)
  values (p_player, p_name, p_kills, p_depth, p_score, p_clear_ms, p_clear_levels, p_score)
  on conflict (player) do update set
    name = excluded.name,
    kills = greatest(l.kills, excluded.kills),
    depth = greatest(l.depth, excluded.depth),
    depth_score = case
      when excluded.depth > l.depth then excluded.depth_score
      when excluded.depth = l.depth then greatest(l.depth_score, excluded.depth_score)
      else l.depth_score end,
    clear_ms = case
      when excluded.clear_levels > l.clear_levels then excluded.clear_ms
      when excluded.clear_levels = l.clear_levels then least(l.clear_ms, excluded.clear_ms)
      else l.clear_ms end,
    clear_levels = greatest(l.clear_levels, excluded.clear_levels),
    score = greatest(l.score, excluded.score),
    updated_at = now();
  insert into public.leaderboard_times as t (player, course, ms)
  select p_player, key, value::integer from jsonb_each_text(p_times)
  on conflict (player, course) do update set ms = excluded.ms, updated_at = now() where excluded.ms < t.ms;
  return (
    select json_build_object('kills', kills_rank, 'level', level_rank, 'time', time_rank, 'score', score_rank)
    from public.leaderboard_ranked where player = p_player
  );
end $$;

-- The best players of one board, and the asking player's own row wherever it is.
create or replace function public.leaderboard_top(p_board text, p_player uuid, p_limit integer)
returns json language sql stable set search_path = '' as $$
  with board as (
    select
      name,
      case p_board when 'kills' then kills when 'level' then depth when 'time' then clear_ms when 'score' then score end as value,
      case p_board when 'kills' then kills_rank when 'level' then level_rank when 'time' then time_rank when 'score' then score_rank end as rank,
      coalesce(player = p_player, false) as me,
      updated_at
    from public.leaderboard_ranked
    where p_board in ('kills', 'level', 'time', 'score')
    union all
    select l.name, t.ms, rank() over (order by t.ms), coalesce(t.player = p_player, false), t.updated_at
    from public.leaderboard_times t join public.leaderboard l using (player)
    where t.course = p_board
  ), shown as (
    select row_number() over (order by rank, updated_at) as place, rank, name, value, me, updated_at from board where rank is not null
  )
  select json_build_object(
    'rows', coalesce((select json_agg(json_build_object('rank', rank, 'name', name, 'value', value, 'me', me) order by place) from shown where place <= p_limit), '[]'::json),
    'me', (select json_build_object('rank', rank, 'name', name, 'value', value, 'me', true) from shown where me)
  )
$$;

-- Supabase may open new things to browsers: close all of it, then let the server in.
revoke all on public.leaderboard, public.leaderboard_ranked, public.leaderboard_times from public, anon, authenticated;
revoke all on function public.leaderboard_submit(uuid, text, integer, integer, integer, integer, integer, jsonb) from public, anon, authenticated;
revoke all on function public.leaderboard_top(text, uuid, integer) from public, anon, authenticated;
grant select, insert, update on public.leaderboard to service_role;
grant select, insert, update on public.leaderboard_times to service_role;
grant select on public.leaderboard_ranked to service_role;
grant execute on function public.leaderboard_submit(uuid, text, integer, integer, integer, integer, integer, jsonb) to service_role;
grant execute on function public.leaderboard_top(text, uuid, integer) to service_role;
notify pgrst, 'reload schema';
