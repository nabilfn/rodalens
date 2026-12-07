-- 0005_conditional_immutability.sql
-- Refine immutability triggers: drafts must remain editable (state ->
-- confirmed transition), while confirmed/superseded quotes/invoices and ALL
-- snapshots/audit rows stay immutable. The blanket triggers in 0001 blocked
-- the app's own draft→confirmed transition (found during live e2e).

drop trigger if exists quotes_immutable on quotes;
drop trigger if exists invoices_immutable on invoices;

create trigger quotes_immutable
  before update or delete on quotes
  for each row
  when (old.state <> 'draft')
  execute function reject_mutation();

create trigger invoices_immutable
  before update or delete on invoices
  for each row
  when (old.state <> 'draft')
  execute function reject_mutation();

-- approval_snapshots, audit_events keep full immutability (no change needed).
