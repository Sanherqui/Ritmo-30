-- Ritmo 30: shared household challenge for two invited accounts.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'Participante',
  created_at timestamptz not null default now()
);

create table if not exists public.challenges (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'Ritmo 30',
  starts_on date not null,
  created_by uuid not null references auth.users(id),
  invite_code text unique not null default upper(substr(encode(gen_random_bytes(8), 'hex'), 1, 8)),
  created_at timestamptz not null default now()
);

create table if not exists public.challenge_members (
  challenge_id uuid not null references public.challenges(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (challenge_id, user_id)
);

create table if not exists public.habit_logs (
  id uuid primary key default gen_random_uuid(),
  challenge_id uuid not null references public.challenges(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  habit_key text not null,
  log_date date not null,
  completed boolean not null default false,
  minutes integer not null default 0 check (minutes >= 0),
  metadata jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  unique (challenge_id, user_id, habit_key, log_date)
);

create table if not exists public.workout_logs (
  id uuid primary key default gen_random_uuid(),
  challenge_id uuid not null references public.challenges(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  workout_type text not null check (workout_type in ('cardio-light','cardio-aerobic','hiit','strength')),
  workout_date date not null,
  minutes integer not null default 0 check (minutes >= 0),
  note text,
  created_at timestamptz not null default now()
);

create table if not exists public.timer_sessions (
  id uuid primary key default gen_random_uuid(),
  challenge_id uuid not null references public.challenges(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  timer_key text not null check (timer_key in ('devotional','reading','typing','stretching')),
  started_at timestamptz not null,
  ended_at timestamptz not null,
  duration_seconds integer not null check (duration_seconds > 0),
  log_date date not null
);

create table if not exists public.push_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  expo_push_token text unique not null,
  platform text not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.activity_events (
  id uuid primary key default gen_random_uuid(),
  challenge_id uuid not null references public.challenges(id) on delete cascade,
  actor_id uuid not null references auth.users(id) on delete cascade,
  event_type text not null,
  message text not null,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create or replace function public.is_challenge_member(target_challenge uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.challenge_members cm where cm.challenge_id = target_challenge and cm.user_id = auth.uid());
$$;

alter table public.profiles enable row level security;
alter table public.challenges enable row level security;
alter table public.challenge_members enable row level security;
alter table public.habit_logs enable row level security;
alter table public.workout_logs enable row level security;
alter table public.timer_sessions enable row level security;
alter table public.push_tokens enable row level security;
alter table public.activity_events enable row level security;

create policy "profiles visible to challenge partners" on public.profiles for select using (
  id = auth.uid() or exists (
    select 1 from public.challenge_members mine join public.challenge_members theirs using (challenge_id)
    where mine.user_id = auth.uid() and theirs.user_id = profiles.id
  )
);
create policy "profile owner manages profile" on public.profiles for all using (id = auth.uid()) with check (id = auth.uid());
create policy "members see challenges" on public.challenges for select using (public.is_challenge_member(id));
create policy "creator creates challenge" on public.challenges for insert with check (created_by = auth.uid());
create policy "members see membership" on public.challenge_members for select using (public.is_challenge_member(challenge_id));
-- Membership is added only through the invite-code RPC below, never by guessing a challenge UUID.
create or replace function public.add_challenge_creator_as_member()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.challenge_members(challenge_id, user_id) values (new.id, new.created_by);
  return new;
end;
$$;
create trigger challenge_creator_membership after insert on public.challenges
for each row execute function public.add_challenge_creator_as_member();

create or replace function public.join_challenge_by_code(code text)
returns uuid language plpgsql security definer set search_path = public as $$
declare target_id uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  select id into target_id from public.challenges where invite_code = upper(trim(code));
  if target_id is null then raise exception 'Invalid invitation code'; end if;
  if (select count(*) from public.challenge_members where challenge_id = target_id) >= 2
     and not exists(select 1 from public.challenge_members where challenge_id = target_id and user_id = auth.uid()) then
    raise exception 'This challenge already has two participants';
  end if;
  insert into public.challenge_members(challenge_id, user_id) values (target_id, auth.uid()) on conflict do nothing;
  return target_id;
end;
$$;
revoke all on function public.join_challenge_by_code(text) from public;
grant execute on function public.join_challenge_by_code(text) to authenticated;
create policy "members see shared habit logs" on public.habit_logs for select using (public.is_challenge_member(challenge_id));
create policy "users manage own habit logs" on public.habit_logs for insert with check (user_id = auth.uid() and public.is_challenge_member(challenge_id));
create policy "users update own habit logs" on public.habit_logs for update using (user_id = auth.uid() and public.is_challenge_member(challenge_id)) with check (user_id = auth.uid());
create policy "members see shared workouts" on public.workout_logs for select using (public.is_challenge_member(challenge_id));
create policy "users manage own workouts" on public.workout_logs for all using (user_id = auth.uid() and public.is_challenge_member(challenge_id)) with check (user_id = auth.uid() and public.is_challenge_member(challenge_id));
create policy "members see timer sessions" on public.timer_sessions for select using (public.is_challenge_member(challenge_id));
create policy "users manage own timer sessions" on public.timer_sessions for all using (user_id = auth.uid() and public.is_challenge_member(challenge_id)) with check (user_id = auth.uid() and public.is_challenge_member(challenge_id));
create policy "users manage own push tokens" on public.push_tokens for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "members see shared activity" on public.activity_events for select using (public.is_challenge_member(challenge_id));
create policy "members create own activity" on public.activity_events for insert with check (actor_id = auth.uid() and public.is_challenge_member(challenge_id));

alter publication supabase_realtime add table public.habit_logs;
alter publication supabase_realtime add table public.workout_logs;
alter publication supabase_realtime add table public.activity_events;
