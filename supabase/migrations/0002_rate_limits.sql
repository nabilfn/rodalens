-- 0002_rate_limits.sql
-- Durable, cross-instance rate limiting for abuse-prone routes.
-- Fixed-window counters in Postgres; atomic via single upsert with
-- count-increment. Scoped narrowly: table has no owner relationship to
-- private data (no PII beyond the hashed subject key).

create table if not exists rate_limit_windows (
  bucket_key text primary key,          -- e.g. 'upload|user|<sha256(userId)>|20261207T1030'
  window_start timestamptz not null,
  count integer not null default 0,
  updated_at timestamptz not null default now()
);

-- Expiry: rows are pruned opportunistically by the enforcement function.
create or replace function check_rate_limit(
  p_bucket text,          -- logical bucket: 'upload' | 'extract' | 'confirm'
  p_subject text,         -- 'user:<id>' or 'global'
  p_limit integer,
  p_window_minutes integer
) returns table (allowed boolean, retry_after_seconds integer, remaining integer)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_key text := p_bucket || '|' || p_subject;
  v_window_start timestamptz :=
    date_trunc('minute', now()) - make_interval(mins => (extract(minute from now())::int % p_window_minutes));
  v_now timestamptz := now();
  v_count integer;
  v_row rate_limit_windows;
begin
  -- Prune stale rows for this bucket occasionally (cheap, indexed by PK).
  delete from rate_limit_windows
   where bucket_key like p_bucket || '|%'
     and window_start < v_now - make_interval(mins => p_window_minutes * 4);

  -- Atomic increment-or-create.
  insert into rate_limit_windows (bucket_key, window_start, count, updated_at)
  values (v_key, v_window_start, 1, v_now)
  on conflict (bucket_key) do update
    set count = case
          when rate_limit_windows.window_start = excluded.window_start
            then rate_limit_windows.count + 1
          else 1
        end,
        window_start = excluded.window_start,
        updated_at = v_now
  returning * into v_row;

  v_count := v_row.count;

  if v_count > p_limit then
    return query select
      false,
      -- Seconds until the window rolls over (approximate: window boundary).
      greatest(1, (extract(epoch from (v_window_start + make_interval(mins => p_window_minutes)) - v_now))::int),
      0;
  else
    return query select true, 0::integer, p_limit - v_count;
  end if;
end;
$$;

-- Lock down: only the enforcement path may touch this table. Authenticated
-- users have no direct access; server uses the function (security definer,
-- narrowly scoped to the rate-limit table).
revoke all on table rate_limit_windows from authenticated, anon;
alter table rate_limit_windows enable row level security;
-- No policies: only service/function access (server uses anon-key client +
-- security definer function; the function itself performs no owner checks
-- because the table holds no private data).
