-- RodaLens initial schema (0001_init)
-- Matches docs/DATABASE_SCHEMA.md and docs/INTEGRATION_CONTRACT.md.
-- Money: integer sen, MYR only. UUID PKs, owner_id -> auth.users, UTC timestamps.
-- RLS on every private table; owner-scoped composite FKs; immutable rows protected.

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- Enums (explicit lifecycle values per INTEGRATION_CONTRACT)
-- ---------------------------------------------------------------------------

create type document_kind as enum ('quote', 'invoice', 'service_receipt');
create type processing_status as enum ('uploaded', 'processing', 'extracted', 'failed');
create type quote_state as enum ('draft', 'confirmed', 'superseded');
create type invoice_state as enum ('draft', 'confirmed', 'superseded');
create type quote_source as enum ('manual', 'extracted');
create type odometer_source as enum ('manual', 'service');
create type service_provenance as enum ('self_reported', 'document_supported');
create type reference_scope as enum ('parts_only', 'installed', 'labour_only');
create type reference_status as enum ('pending', 'eligible', 'rejected');
create type rule_verification as enum ('unverified', 'verified', 'rejected');
create type session_status as enum (
  'draft', 'quoted', 'approved', 'in_progress',
  'work_completed', 'reconciled', 'closed', 'cancelled'
);
create type operation_kind as enum ('accept', 'close');

-- ---------------------------------------------------------------------------
-- Private owner-scoped tables
-- ---------------------------------------------------------------------------

create table vehicles (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  make text not null check (length(btrim(make)) between 1 and 50),
  model text not null check (length(btrim(model)) between 1 and 80),
  variant text check (length(btrim(variant)) <= 80),
  year integer not null check (year between 1950 and extract(year from now())::int + 1),
  plate text check (length(btrim(plate)) <= 15),
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, owner_id)
);
create index vehicles_owner_idx on vehicles (owner_id, archived_at);

create table odometer_readings (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  vehicle_id uuid not null,
  km integer not null check (km >= 0),
  observed_at date not null,
  source odometer_source not null,
  note text,
  created_at timestamptz not null default now(),
  -- same-owner composite FK (DATABASE_SCHEMA: composite parent references)
  foreign key (vehicle_id, owner_id) references vehicles (id, owner_id) on delete cascade
);
create index odometer_vehicle_idx on odometer_readings (vehicle_id, observed_at);

create table documents (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  vehicle_id uuid not null,
  session_id uuid,
  kind document_kind not null,
  storage_key text not null unique,
  mime_type text not null,
  byte_size bigint not null check (byte_size > 0 and byte_size <= 10485760),
  processing_status processing_status not null default 'uploaded',
  consent_at timestamptz,
  created_at timestamptz not null default now(),
  unique (id, owner_id),
  foreign key (vehicle_id, owner_id) references vehicles (id, owner_id) on delete cascade
);
create index documents_owner_idx on documents (owner_id, created_at);
create index documents_session_idx on documents (session_id);

-- repair_sessions before quotes so quotes can reference it.
create table repair_sessions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  vehicle_id uuid not null,
  status session_status not null default 'draft',
  title text not null check (length(btrim(title)) between 1 and 120),
  workshop_label text check (length(btrim(workshop_label)) <= 120),
  active_quote_id uuid,
  accepted_quote_id uuid,
  accepted_snapshot_id uuid,
  close_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, owner_id),
  foreign key (vehicle_id, owner_id) references vehicles (id, owner_id) on delete cascade
);
create index sessions_owner_idx on repair_sessions (owner_id, status, created_at);

create table quotes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  session_id uuid not null,
  document_id uuid,
  version integer not null check (version >= 1),
  state quote_state not null default 'draft',
  total_sen bigint not null check (total_sen >= 0 and total_sen <= 2000000000),
  adjustment_sen bigint not null default 0 check (adjustment_sen between -100000000 and 100000000),
  currency text not null default 'MYR' check (currency = 'MYR'),
  source quote_source not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (session_id, version),
  unique (id, owner_id),
  foreign key (session_id, owner_id) references repair_sessions (id, owner_id) on delete cascade,
  foreign key (document_id, owner_id) references documents (id, owner_id) on delete set null
);

create table quote_lines (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  quote_id uuid not null,
  label text not null check (length(btrim(label)) between 1 and 200),
  category_code text check (length(btrim(category_code)) <= 50),
  quantity numeric not null check (quantity > 0),
  unit_sen bigint check (unit_sen >= 0 and unit_sen <= 2000000000),
  line_total_sen bigint not null check (line_total_sen >= 0 and line_total_sen <= 2000000000),
  part_brand text check (length(btrim(part_brand)) <= 100),
  part_number text check (length(btrim(part_number)) <= 100),
  part_grade text check (length(btrim(part_grade)) <= 50),
  labour_scope text check (length(btrim(labour_scope)) <= 50),
  region text check (length(btrim(region)) <= 50),
  confidence numeric check (confidence between 0 and 1),
  source_locator text check (length(btrim(source_locator)) <= 300),
  created_at timestamptz not null default now(),
  foreign key (quote_id, owner_id) references quotes (id, owner_id) on delete cascade
);
create index quote_lines_quote_idx on quote_lines (quote_id);

create table invoices (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  session_id uuid not null,
  document_id uuid,
  version integer not null check (version >= 1),
  state invoice_state not null default 'draft',
  total_sen bigint not null check (total_sen >= 0 and total_sen <= 2000000000),
  adjustment_sen bigint not null default 0 check (adjustment_sen between -100000000 and 100000000),
  currency text not null default 'MYR' check (currency = 'MYR'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (session_id, version),
  unique (id, owner_id),
  foreign key (session_id, owner_id) references repair_sessions (id, owner_id) on delete cascade,
  foreign key (document_id, owner_id) references documents (id, owner_id) on delete set null
);

create table invoice_lines (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  invoice_id uuid not null,
  label text not null check (length(btrim(label)) between 1 and 200),
  category_code text check (length(btrim(category_code)) <= 50),
  quantity numeric not null check (quantity > 0),
  unit_sen bigint check (unit_sen >= 0 and unit_sen <= 2000000000),
  line_total_sen bigint not null check (line_total_sen >= 0 and line_total_sen <= 2000000000),
  part_brand text check (length(btrim(part_brand)) <= 100),
  part_number text check (length(btrim(part_number)) <= 100),
  part_grade text check (length(btrim(part_grade)) <= 50),
  labour_scope text check (length(btrim(labour_scope)) <= 50),
  region text check (length(btrim(region)) <= 50),
  confidence numeric check (confidence between 0 and 1),
  source_locator text check (length(btrim(source_locator)) <= 300),
  created_at timestamptz not null default now(),
  foreign key (invoice_id, owner_id) references invoices (id, owner_id) on delete cascade
);
create index invoice_lines_invoice_idx on invoice_lines (invoice_id);

create table service_records (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  vehicle_id uuid not null,
  service_date date not null,
  odometer_km integer check (odometer_km >= 0),
  category_code text not null check (length(btrim(category_code)) between 1 and 50),
  description text not null check (length(btrim(description)) between 1 and 500),
  part_brand text check (length(btrim(part_brand)) <= 100),
  part_number text check (length(btrim(part_number)) <= 100),
  cost_sen bigint check (cost_sen >= 0 and cost_sen <= 2000000000),
  provenance service_provenance not null default 'self_reported',
  -- unique writeback target: one service record per invoice line, ever
  source_invoice_line_id uuid unique,
  document_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (vehicle_id, owner_id) references vehicles (id, owner_id) on delete cascade,
  foreign key (document_id, owner_id) references documents (id, owner_id) on delete set null
);
create index service_records_vehicle_idx on service_records (vehicle_id, service_date);

create table approval_snapshots (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  session_id uuid not null,
  quote_id uuid not null,
  accepted_at timestamptz not null default now(),
  -- immutable copy of selected confirmed lines; JSON never mutated after insert
  accepted_lines_json jsonb not null,
  accepted_total_sen bigint not null check (accepted_total_sen >= 0 and accepted_total_sen <= 2000000000),
  adjustment_sen bigint not null default 0 check (adjustment_sen between -100000000 and 100000000),
  recorded_by_owner boolean not null default true,
  supersedes_snapshot_id uuid references approval_snapshots (id),
  created_at timestamptz not null default now(),
  unique (id, owner_id),
  foreign key (session_id, owner_id) references repair_sessions (id, owner_id) on delete cascade
);
create index snapshots_session_idx on approval_snapshots (session_id, accepted_at);

create table quote_analyses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  quote_id uuid not null,
  input_hash text not null,
  generated_at timestamptz not null default now(),
  result_json jsonb not null,
  provider text,
  model text,
  policy_version text not null,
  created_at timestamptz not null default now(),
  foreign key (quote_id, owner_id) references quotes (id, owner_id) on delete cascade
);
create index analyses_quote_idx on quote_analyses (quote_id, generated_at);

create table reconciliations (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  session_id uuid not null,
  invoice_id uuid not null,
  snapshot_id uuid not null,
  input_hash text not null,
  result_json jsonb not null,
  reviewed_at timestamptz,
  reviewed_mappings_json jsonb,
  created_at timestamptz not null default now(),
  foreign key (session_id, owner_id) references repair_sessions (id, owner_id) on delete cascade,
  foreign key (invoice_id, owner_id) references invoices (id, owner_id) on delete cascade,
  foreign key (snapshot_id, owner_id) references approval_snapshots (id, owner_id) on delete cascade
);

create table operation_requests (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  operation operation_kind not null,
  session_id uuid not null,
  idempotency_key text not null check (length(btrim(idempotency_key)) between 1 and 120),
  request_hash text not null,
  result_entity_id uuid,
  created_at timestamptz not null default now(),
  unique (owner_id, operation, session_id, idempotency_key),
  foreign key (session_id, owner_id) references repair_sessions (id, owner_id) on delete cascade
);

create table audit_events (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references auth.users (id) on delete cascade,
  session_id uuid,
  action text not null check (length(btrim(action)) between 1 and 80),
  entity_type text not null check (length(btrim(entity_type)) between 1 and 40),
  entity_id uuid,
  details_json jsonb not null default '{}'::jsonb,
  occurred_at timestamptz not null default now()
);
create index audit_owner_idx on audit_events (owner_id, occurred_at);

-- ---------------------------------------------------------------------------
-- Shared curated reference tables (NOT owner-scoped; authenticated read of
-- eligible/verified rows only, no client writes; lead-managed import)
-- ---------------------------------------------------------------------------

create table price_references (
  id uuid primary key default gen_random_uuid(),
  category_code text not null check (length(btrim(category_code)) between 1 and 50),
  make text not null check (length(btrim(make)) between 1 and 50),
  model text check (length(btrim(model)) <= 80),
  variant text check (length(btrim(variant)) <= 80),
  year_from integer,
  year_to integer,
  part_brand text check (length(btrim(part_brand)) <= 100),
  part_number text check (length(btrim(part_number)) <= 100),
  part_grade text check (length(btrim(part_grade)) <= 50),
  scope reference_scope not null,
  region text not null check (length(btrim(region)) between 1 and 50),
  observed_on date not null,
  amount_sen bigint not null check (amount_sen >= 0 and amount_sen <= 2000000000),
  quantity numeric not null check (quantity > 0),
  source_group text not null check (length(btrim(source_group)) between 1 and 80),
  source_title text not null check (length(btrim(source_title)) between 1 and 200),
  source_url text,
  evidence_note text not null check (length(btrim(evidence_note)) between 1 and 500),
  status reference_status not null default 'pending',
  duplicate_key text not null,
  reviewer_id uuid references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (duplicate_key)
);
create index price_refs_lookup_idx on price_references
  (category_code, make, model, status, observed_on);

create table maintenance_rules (
  id uuid primary key default gen_random_uuid(),
  make text not null check (length(btrim(make)) between 1 and 50),
  model text not null check (length(btrim(model)) between 1 and 80),
  variant text check (length(btrim(variant)) <= 80),
  year_from integer,
  year_to integer,
  category_code text not null check (length(btrim(category_code)) between 1 and 50),
  interval_km integer check (interval_km > 0),
  interval_months integer check (interval_months > 0),
  source_title text not null check (length(btrim(source_title)) between 1 and 200),
  source_url text,
  source_date date,
  verification_status rule_verification not null default 'unverified',
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (interval_km is not null or interval_months is not null)
);
create index rules_lookup_idx on maintenance_rules (make, model, category_code, verification_status);

-- ---------------------------------------------------------------------------
-- updated_at trigger
-- ---------------------------------------------------------------------------

create or replace function set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger vehicles_set_updated_at before update on vehicles
  for each row execute function set_updated_at();
create trigger sessions_set_updated_at before update on repair_sessions
  for each row execute function set_updated_at();
create trigger quotes_set_updated_at before update on quotes
  for each row execute function set_updated_at();
create trigger invoices_set_updated_at before update on invoices
  for each row execute function set_updated_at();
create trigger service_records_set_updated_at before update on service_records
  for each row execute function set_updated_at();

-- ---------------------------------------------------------------------------
-- Immutability: confirmed/superseded quotes & invoices and approval snapshots
-- cannot be updated or deleted by any role through normal table access.
-- New versions must be inserted instead (INTEGRATION_CONTRACT lifecycle).
-- ---------------------------------------------------------------------------

create or replace function reject_mutation() returns trigger
language plpgsql as $$
begin
  raise exception 'rows of % are immutable; create a new version instead', tg_table_name;
end;
$$;

create trigger quotes_immutable before update or delete on quotes
  for each row execute function reject_mutation();
create trigger invoices_immutable before update or delete on invoices
  for each row execute function reject_mutation();
create trigger snapshots_immutable before update or delete on approval_snapshots
  for each row execute function reject_mutation();
create trigger audit_immutable before update or delete on audit_events
  for each row execute function reject_mutation();

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------

alter table vehicles enable row level security;
alter table odometer_readings enable row level security;
alter table documents enable row level security;
alter table repair_sessions enable row level security;
alter table quotes enable row level security;
alter table quote_lines enable row level security;
alter table invoices enable row level security;
alter table invoice_lines enable row level security;
alter table service_records enable row level security;
alter table approval_snapshots enable row level security;
alter table quote_analyses enable row level security;
alter table reconciliations enable row level security;
alter table operation_requests enable row level security;
alter table audit_events enable row level security;
alter table price_references enable row level security;
alter table maintenance_rules enable row level security;

-- Private tables: owner-only CRUD. `using` and `with check` both present so
-- cross-owner writes are rejected, not merely hidden.
do $$
declare t text;
begin
  foreach t in array array[
    'vehicles', 'odometer_readings', 'documents', 'repair_sessions',
    'quotes', 'quote_lines', 'invoices', 'invoice_lines',
    'service_records', 'approval_snapshots', 'quote_analyses',
    'reconciliations', 'operation_requests'
  ]
  loop
    execute format($f$
      create policy %I_owner_all on %I
        for all to authenticated
        using (owner_id = auth.uid())
        with check (owner_id = auth.uid());
    $f$, t, t);
  end loop;
end;
$$;

-- Audit events: owner can read own events; inserts happen via server code
-- running as the owner; no client updates/deletes (trigger also blocks).
create policy audit_owner_select on audit_events
  for select to authenticated using (owner_id = auth.uid());
create policy audit_owner_insert on audit_events
  for insert to authenticated with check (owner_id = auth.uid());

-- Curated references: authenticated users read eligible/verified rows only;
-- no client writes at all (import via authorised server/admin process).
create policy price_refs_read on price_references
  for select to authenticated using (status = 'eligible');
create policy rules_read on maintenance_rules
  for select to authenticated using (verification_status = 'verified');

-- ---------------------------------------------------------------------------
-- Pointer integrity: active/accepted quote and snapshot must belong to the
-- session's owner and same session. Enforced with helper functions so these
-- can be added after the referenced tables exist.
-- ---------------------------------------------------------------------------

create or replace function check_session_pointer() returns trigger
language plpgsql as $$
declare bad boolean;
begin
  if new.active_quote_id is not null then
    select not exists (
      select 1 from quotes q
      where q.id = new.active_quote_id
        and q.owner_id = new.owner_id
        and q.session_id = new.id
        and q.state = 'confirmed'
    ) into bad;
    if bad then
      raise exception 'active_quote_id must be a confirmed quote of the same session';
    end if;
  end if;
  if new.accepted_quote_id is not null and new.accepted_quote_id <> new.active_quote_id then
    raise exception 'accepted_quote_id must reference the accepted (active) quote';
  end if;
  if new.accepted_snapshot_id is not null then
    select not exists (
      select 1 from approval_snapshots s
      where s.id = new.accepted_snapshot_id
        and s.owner_id = new.owner_id
        and s.session_id = new.id
    ) into bad;
    if bad then
      raise exception 'accepted_snapshot_id must reference a snapshot of the same session';
    end if;
  end if;
  return new;
end;
$$;

create trigger sessions_pointer_check before insert or update on repair_sessions
  for each row execute function check_session_pointer();

-- ---------------------------------------------------------------------------
-- Private storage bucket 'documents': owner-scoped object policies.
-- Object keys must follow 'owner/<ownerId>/...' for any access.
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public)
  values ('documents', 'documents', false)
  on conflict (id) do nothing;

create policy documents_owner_read on storage.objects
  for select to authenticated
  using (
    bucket_id = 'documents'
    and auth.uid()::text = (storage.foldername(name))[2]
    and (storage.foldername(name))[1] = 'owner'
  );

create policy documents_owner_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'documents'
    and auth.uid()::text = (storage.foldername(name))[2]
    and (storage.foldername(name))[1] = 'owner'
  );

create policy documents_owner_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'documents'
    and auth.uid()::text = (storage.foldername(name))[2]
    and (storage.foldername(name))[1] = 'owner'
  );

-- No update policy: uploaded objects are immutable; replace = delete + re-upload
-- through the guardrailed path.
