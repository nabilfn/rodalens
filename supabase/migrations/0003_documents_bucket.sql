-- 0003_documents_bucket.sql
-- Ensure the private documents bucket exists. The insert in 0001 runs before
-- storage schema extensions are guaranteed in some environments; this
-- idempotent statement is the durable fix.

insert into storage.buckets (id, name, public)
  values ('documents', 'documents', false)
  on conflict (id) do nothing;

-- Grant standard privileges: policies alone are not sufficient when default
-- privileges were altered; without these, authenticated roles get 42501.
grant select, insert, update, delete on all tables in schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to anon;
grant usage on all sequences in schema public to authenticated, anon;
grant execute on function check_rate_limit(text,text,integer,integer) to authenticated, anon;
