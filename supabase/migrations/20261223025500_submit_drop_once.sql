-- Server-only drop creation. Serialize retries per creator, including older Android clients.
create function public.apex_submit_drop_once(p_drop jsonb, p_storage_root text)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare
 d public.films;
 prior public.films;
 saved_id uuid;
begin
 d := jsonb_populate_record(null::public.films,p_drop);
 if d.user_id is null or d.requested_tier not in ('free','boost','featured','pro')
    or d.requested_tier is null then raise exception 'Invalid submission'; end if;
 perform pg_advisory_xact_lock(hashtextextended('apex-drop:'||d.user_id::text,0));
 if d.requested_tier='pro' and d.payment_status is distinct from 'founder_bypass' and exists(
   select from public.profiles where id=d.user_id and (subscription_tier='pro' or
     (stripe_subscription_id is not null and subscription_status is distinct from 'canceled'))
 ) then return jsonb_build_object('blocked','subscription'); end if;

 -- Compare all creative fields. For reuploads, match the actual stored object tags
 -- within this project's media bucket. A title alone never identifies a retry.
 for prior in select f.* from public.films f
   where f.user_id=d.user_id and f.title=d.title and f.genre=d.genre
     and f.creator_name=d.creator_name and f.content_rating=d.content_rating
     and f.description is not distinct from d.description
     and f.requested_tier=d.requested_tier
     and (f.created_at >= now() - case when d.requested_tier='free' then interval '10 seconds' else interval '10 minutes' end
          or exists(select from public.apex_checkout_orders o where o.film_id=f.id
            and o.user_id=d.user_id and o.tier=d.requested_tier and o.state='open'))
   order by (f.payment_status='paid') desc nulls last, f.created_at desc
 loop
   if not exists (
     select from (values (prior.video_url,d.video_url),(prior.artwork_url,d.artwork_url)) as pair(old_url,new_url)
     where old_url is distinct from new_url and not exists (
       select from storage.objects a join storage.objects b on b.bucket_id=a.bucket_id
         and b.metadata->>'eTag'=a.metadata->>'eTag' and b.metadata->>'size'=a.metadata->>'size'
       where a.bucket_id='apex-media' and nullif(a.metadata->>'eTag','') is not null
         and starts_with(old_url,p_storage_root) and starts_with(new_url,p_storage_root)
         and a.name=substr(old_url,length(p_storage_root)+1)
         and b.name=substr(new_url,length(p_storage_root)+1)
     )
   ) then
     if prior.payment_status='paid' then return jsonb_build_object('blocked','paid'); end if;
     return jsonb_build_object('id',prior.id,'reused',true);
   end if;
 end loop;

 if d.requested_tier='pro' and d.payment_status is distinct from 'founder_bypass' and exists(
   select from public.apex_checkout_orders where user_id=d.user_id and tier='pro' and state='open'
 ) then return jsonb_build_object('blocked','checkout'); end if;

 insert into public.films(user_id,title,creator_name,artist_name,genre,content_rating,description,
   tier,requested_tier,payment_status,is_featured,video_url,artwork_url)
 values(d.user_id,d.title,d.creator_name,d.artist_name,d.genre,d.content_rating,d.description,
   d.tier,d.requested_tier,d.payment_status,d.is_featured,d.video_url,d.artwork_url)
 returning id into saved_id;
 return jsonb_build_object('id',saved_id,'reused',false);
end $$;
revoke all on function public.apex_submit_drop_once(jsonb,text) from public,anon,authenticated;
grant execute on function public.apex_submit_drop_once(jsonb,text) to service_role;
