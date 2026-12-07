-- 0006_comparisons.sql
-- F02: persisted comparisons. Owner/vehicle-scoped, immutable after creation
-- (result_json is the reviewed snapshot). Additive; RLS per conventions.

create table comparisons (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  vehicle_id uuid not null,
  purpose text not null check (length(btrim(purpose)) between 1 and 120),
  quote_ids jsonb not null,
  input_hash text not null,
  result_json jsonb not null,
  created_at timestamptz not null default now(),
  unique (id, owner_id),
  foreign key (vehicle_id, owner_id) references vehicles (id, owner_id) on delete cascade
);
create index comparisons_owner_idx on comparisons (owner_id, created_at);

alter table comparisons enable row level security;

create policy comparisons_owner_all on comparisons
  for all to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

grant select, insert, update, delete on table comparisons to authenticated;
grant select, insert, update, delete on table comparisons to anon;
