-- Activation draft: do not run until the Gmail bridge, signing key and Vercel worker are verified.
-- The signing key must be stored in Supabase Vault as apex_helpdesk_dispatch_signing_key.
-- A matching HELPDESK_DISPATCH_SIGNING_KEY must be configured server-side in Vercel.
create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pgcrypto with schema extensions;
alter table public.support_tickets
  add column if not exists helpdesk_alert_claim_id uuid,
  add column if not exists helpdesk_alert_claim_until timestamptz;
create schema if not exists apex_helpdesk_internal;
revoke all on schema apex_helpdesk_internal from public, anon, authenticated;
create or replace function apex_helpdesk_internal.dispatch_ticket(p_ticket_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  signing_key text;
  stamp text := floor(extract(epoch from clock_timestamp()))::bigint::text;
  signature text;
begin
  select decrypted_secret into signing_key from vault.decrypted_secrets
  where name='apex_helpdesk_dispatch_signing_key';
  if signing_key is null or length(signing_key)<32 then return; end if;
  signature := encode(extensions.hmac(coalesce(p_ticket_id::text,'sweep')||':'||stamp,signing_key,'sha256'),'hex');
  perform net.http_post(
    url:='https://projectapexlive.com/api/helpdesk-notifications',
    headers:=jsonb_build_object('Content-Type','application/json','X-Apex-Signature',signature),
    body:=jsonb_build_object('ticketId',p_ticket_id,'sentAt',stamp),
    timeout_milliseconds:=60000
  );
exception when others then
  -- A failed notification must never prevent the ticket from being saved.
  raise warning 'Help Desk notification dispatch deferred';
end;
$$;
revoke all on function apex_helpdesk_internal.dispatch_ticket(uuid) from public, anon, authenticated;
create or replace function apex_helpdesk_internal.on_ticket_insert()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform apex_helpdesk_internal.dispatch_ticket(new.id);
  return new;
end;
$$;
revoke all on function apex_helpdesk_internal.on_ticket_insert() from public, anon, authenticated;
create trigger apex_helpdesk_immediate_after_insert after insert on public.support_tickets
for each row execute function apex_helpdesk_internal.on_ticket_insert();
select cron.schedule('apex-helpdesk-notification-retry','*/2 * * * *',
  $$select apex_helpdesk_internal.dispatch_ticket(null::uuid);$$);
