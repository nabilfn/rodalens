-- 0004_standard_grants.sql
-- Standard Postgres privileges for Supabase roles. RLS policies control row
-- access; without these table grants, authenticated clients get 42501 errors.

grant select, insert, update, delete on all tables in schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to anon;
grant usage on all sequences in schema public to authenticated, anon;
grant execute on function check_rate_limit(text,text,integer,integer) to authenticated, anon;
