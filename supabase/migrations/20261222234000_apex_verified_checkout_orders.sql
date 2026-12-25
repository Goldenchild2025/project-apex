create table public.apex_checkout_orders (
 id uuid primary key default gen_random_uuid(),
 film_id uuid not null, user_id uuid not null,
 tier text not null check (tier in ('boost','featured','pro')),
 session_id text unique, state text not null default 'open' check (state in ('open','paid','expired')),
 created_at timestamptz not null default now()
);
alter table public.apex_checkout_orders enable row level security;
revoke all on public.apex_checkout_orders from public, anon, authenticated;
grant select,insert,update on public.apex_checkout_orders to service_role;
create unique index apex_one_open_checkout on public.apex_checkout_orders(film_id) where state='open';
create unique index apex_one_open_pro on public.apex_checkout_orders(user_id) where state='open' and tier='pro';

-- Called only by the verified webhook. Lock the order so duplicate deliveries are harmless.
create function public.apex_settle_checkout(p_order uuid,p_session text,p_film uuid,p_user uuid,p_tier text,
 p_expired boolean,p_customer text,p_subscription text)
returns text language plpgsql security invoker set search_path='' as $$
declare o public.apex_checkout_orders;
begin
 select * into o from public.apex_checkout_orders where id=p_order and session_id=p_session
 and user_id=p_user and film_id=p_film and tier=p_tier for update;
 if not found then raise exception 'Unmatched checkout'; end if;
 if o.state <> 'open' then return o.state; end if;
 if p_expired then
   update public.films set payment_status='expired' where id=p_film and user_id=p_user and payment_status='pending' and requested_tier=p_tier;
   update public.apex_checkout_orders set state='expired' where id=p_order;
   return 'expired';
 end if;
 if p_tier='pro' then
   if p_customer is null or p_subscription is null then raise exception 'Missing subscription'; end if;
   insert into public.profiles(id,stripe_customer_id,stripe_subscription_id,subscription_status,subscription_tier)
   values(p_user,p_customer,p_subscription,'active','pro')
   on conflict(id) do update set stripe_customer_id=p_customer,stripe_subscription_id=p_subscription,subscription_status='active',subscription_tier='pro'
   where profiles.stripe_subscription_id is null or profiles.stripe_subscription_id=p_subscription or profiles.subscription_status='canceled';
   if not found then raise exception 'Another subscription exists'; end if;
 end if;
 update public.films set payment_status='paid',requested_tier=p_tier,tier=p_tier,is_featured=(p_tier <> 'boost')
 where id=p_film and user_id=p_user;
 if not found then raise exception 'Drop owner mismatch'; end if;
 update public.apex_checkout_orders set state='paid' where id=p_order;
 return 'paid';
end $$;
revoke all on function public.apex_settle_checkout(uuid,text,uuid,uuid,text,boolean,text,text) from public, anon, authenticated;
grant execute on function public.apex_settle_checkout(uuid,text,uuid,uuid,text,boolean,text,text) to service_role;

-- Keep unpaid premium movies visible only to their creator. Also cover direct genre edits.
create policy apex_movie_visibility on public.films as restrictive for select to anon,authenticated
 using (genre is distinct from 'AI Movies' or user_id=auth.uid() or (tier in ('featured','pro') and payment_status in ('paid','founder_bypass')));
create policy apex_movie_edit on public.films as restrictive for update to authenticated
 with check (genre is distinct from 'AI Movies' or (tier in ('featured','pro') and payment_status in ('paid','founder_bypass')) or (payment_status in ('pending','expired') and requested_tier in ('featured','pro')));
