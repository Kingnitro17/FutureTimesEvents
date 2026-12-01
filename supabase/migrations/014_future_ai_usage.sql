-- REVIEW REQUIRED. Apply manually after review; never run automatically.
begin;
create table public.future_ai_usage (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default clock_timestamp(),
  reserved_tokens integer not null check (reserved_tokens between 1 and 18000)
);
create index future_ai_usage_time on public.future_ai_usage(created_at);
create index future_ai_usage_user_time on public.future_ai_usage(user_id, created_at);
alter table public.future_ai_usage enable row level security;
revoke all on public.future_ai_usage from public, anon, authenticated;

create function public.reserve_future_ai_request(p_user_id uuid, p_tokens integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_now timestamptz;
  v_day timestamptz;
  v_total integer;
  v_user integer;
  v_minute integer;
  v_tokens bigint;
begin
  if p_user_id is null or p_tokens is null or p_tokens < 1 or p_tokens > 18000 then
    raise exception 'Invalid reservation';
  end if;
  -- One lock serializes all reservations, including concurrent users/Edge workers.
  perform pg_advisory_xact_lock(707230014);
  v_now := clock_timestamp();
  v_day := date_trunc('day', v_now at time zone 'Africa/Harare') at time zone 'Africa/Harare';
  select count(*), count(*) filter (where user_id = p_user_id), coalesce(sum(reserved_tokens),0)
    into v_total,v_user,v_tokens from public.future_ai_usage where created_at >= v_day;
  select count(*) into v_minute from public.future_ai_usage where created_at > v_now - interval '60 seconds';
  if v_user >= 5 or v_total >= 100 or v_tokens + p_tokens > 500000 then
    return jsonb_build_object('allowed',false,'retry_after',ceil(extract(epoch from (v_day + interval '1 day' - v_now))));
  end if;
  if v_minute >= 4 then
    return jsonb_build_object('allowed',false,'retry_after',60);
  end if;
  insert into public.future_ai_usage(user_id,created_at,reserved_tokens) values(p_user_id,v_now,p_tokens);
  return jsonb_build_object('allowed',true,'remaining',4-v_user);
end;
$$;
revoke all on function public.reserve_future_ai_request(uuid,integer) from public,anon,authenticated;
grant execute on function public.reserve_future_ai_request(uuid,integer) to service_role;
commit;
