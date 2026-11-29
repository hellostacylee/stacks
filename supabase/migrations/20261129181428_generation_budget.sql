-- Development-only quota and idempotency infrastructure; settings are admin-controlled.
create schema if not exists stacks_private;
revoke all on schema stacks_private from public, anon, authenticated;
grant usage on schema stacks_private to authenticated;
create table stacks_private.generation_limits (
  singleton boolean primary key default true check (singleton),
  user_monthly_requests integer not null check (user_monthly_requests > 0),
  global_monthly_requests integer not null check (global_monthly_requests > 0)
);
insert into stacks_private.generation_limits values (true,100,500);
create table stacks_private.generation_requests (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 cache_key text not null check (length(cache_key)=64),
 status text not null check (status in ('processing','ready','failed')),
 result jsonb,
 created_at timestamptz not null default now(),
 completed_at timestamptz
);
create index generation_requests_user_key on stacks_private.generation_requests(user_id,cache_key,created_at desc);
create index generation_requests_created on stacks_private.generation_requests(created_at);
alter table stacks_private.generation_limits enable row level security;
alter table stacks_private.generation_requests enable row level security;
revoke all on all tables in schema stacks_private from public,anon,authenticated;

-- The function derives the caller from their verified Supabase session; it never accepts a user ID.
create function stacks_private.claim_generation(p_cache_key text,p_force boolean default false)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_user uuid := auth.uid(); v_existing stacks_private.generation_requests%rowtype; v_user_count integer; v_global_count integer; v_user_limit integer; v_global_limit integer; v_id uuid; v_month timestamptz := date_trunc('month',now() at time zone 'UTC') at time zone 'UTC';
begin
 if v_user is null or p_cache_key !~ '^[0-9a-f]{64}$' then raise exception 'Unauthorized or invalid request'; end if;
 perform pg_catalog.pg_advisory_xact_lock(193740127);
 select * into v_existing from stacks_private.generation_requests where user_id=v_user and cache_key=p_cache_key and status in ('ready','processing') order by created_at desc limit 1;
 if found and v_existing.status='processing' and v_existing.created_at > now()-interval '3 minutes' then return jsonb_build_object('status','processing'); end if;
 if found and v_existing.status='ready' and not p_force then return jsonb_build_object('status','cached','result',v_existing.result); end if;
 select user_monthly_requests,global_monthly_requests into v_user_limit,v_global_limit from stacks_private.generation_limits where singleton;
 select count(*) filter (where user_id=v_user),count(*) into v_user_count,v_global_count from stacks_private.generation_requests where created_at>=v_month;
 if v_user_count>=v_user_limit or v_global_count>=v_global_limit then return jsonb_build_object('status','limit'); end if;
 insert into stacks_private.generation_requests(user_id,cache_key,status) values(v_user,p_cache_key,'processing') returning id into v_id;
 return jsonb_build_object('status','claimed','id',v_id);
end $$;
create function stacks_private.finish_generation(p_id uuid,p_result jsonb,p_success boolean)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_user uuid := auth.uid();
begin
 if v_user is null or (p_result is not null and length(p_result::text)>100000) then raise exception 'Unauthorized or invalid result'; end if;
 update stacks_private.generation_requests set status=case when p_success then 'ready' else 'failed' end,result=case when p_success then p_result else null end,completed_at=now() where id=p_id and user_id=v_user and status='processing';
 return found;
end $$;
revoke all on function stacks_private.claim_generation(text,boolean) from public,anon;
revoke all on function stacks_private.finish_generation(uuid,jsonb,boolean) from public,anon;
grant execute on function stacks_private.claim_generation(text,boolean),stacks_private.finish_generation(uuid,jsonb,boolean) to authenticated;
-- Public entry points run as the caller; privileged functions are in an unexposed schema.
create function public.claim_stacks_generation(p_cache_key text,p_force boolean default false)
returns jsonb language sql security invoker set search_path = '' as $$ select stacks_private.claim_generation(p_cache_key,p_force) $$;
create function public.finish_stacks_generation(p_id uuid,p_result jsonb,p_success boolean)
returns boolean language sql security invoker set search_path = '' as $$ select stacks_private.finish_generation(p_id,p_result,p_success) $$;
revoke all on function public.claim_stacks_generation(text,boolean) from public,anon;
revoke all on function public.finish_stacks_generation(uuid,jsonb,boolean) from public,anon;
grant execute on function public.claim_stacks_generation(text,boolean),public.finish_stacks_generation(uuid,jsonb,boolean) to authenticated;
