-- Auth: profiles and access for Google sign-in.
--
-- Signing in with Google for the first time creates the auth.users row. The
-- trigger below then creates the user's profile (name taken from Google) and
-- an empty access row. The app turns these into its Session type:
--   profiles    -> displayName, org
--   user_access -> roles, driverId, shipperId
--
-- Security model (the site is static, so the browser is the only client and
-- RLS is the only real guard):
--   * profiles: a user reads and edits their own row, and only display_name and org.
--   * user_access: a user reads their own row and can never write it. Roles and
--     links to drivers and shippers are set by an admin in the dashboard, apart
--     from choose_role(), which lets a user without a role pick shipper or driver once.
--   * dispatcher is never self-assigned.

create type public.app_role as enum ('dispatcher', 'shipper', 'driver');

-- ---------------------------------------------------------------- profiles

create table public.profiles (
	id uuid primary key references auth.users (id) on delete cascade,
	display_name text not null default '',
	-- Carrier or farm name. Google does not provide it; the user fills it in on the account page.
	org text not null default '',
	created_at timestamptz not null default now()
);

comment on table public.profiles is
	'One row per user, created by handle_new_user(). Users edit display_name and org only.';

alter table public.profiles enable row level security;

create policy "Users read their own profile"
	on public.profiles for select
	to authenticated
	using ((select auth.uid()) = id);

create policy "Users update their own profile"
	on public.profiles for update
	to authenticated
	using ((select auth.uid()) = id)
	with check ((select auth.uid()) = id);

-- Supabase grants every table privilege to anon and authenticated by default.
-- Rows are created by the trigger only, and only two columns are editable.
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (display_name, org) on public.profiles to authenticated;

-- ------------------------------------------------------------- user_access

create table public.user_access (
	user_id uuid primary key references auth.users (id) on delete cascade,
	roles public.app_role[] not null default '{}',
	-- Links to the simulated fixtures for now (e.g. 'D-01', 'S-01'); set by an admin.
	driver_id text,
	shipper_id text,
	created_at timestamptz not null default now()
);

comment on table public.user_access is
	'Roles and driver/shipper links. Admin-managed: users can read their own row but never write it.';

alter table public.user_access enable row level security;

create policy "Users read their own access"
	on public.user_access for select
	to authenticated
	using ((select auth.uid()) = user_id);

-- No insert, update or delete policy, and no write privileges: only the
-- trigger, choose_role() (both security definer) and the dashboard write here.
revoke all on public.user_access from anon, authenticated;
grant select on public.user_access to authenticated;

-- ------------------------------------------------- new user -> profile + access

create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
	insert into public.profiles (id, display_name)
	values (
		new.id,
		coalesce(
			nullif(new.raw_user_meta_data ->> 'full_name', ''),
			nullif(new.raw_user_meta_data ->> 'name', ''),
			split_part(coalesce(new.email, ''), '@', 1)
		)
	);
	insert into public.user_access (user_id) values (new.id);
	return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
	after insert on auth.users
	for each row execute function public.handle_new_user();

-- ------------------------------------------------------------- choose_role

-- Called from the app after the first sign-in: supabase.rpc('choose_role', { chosen: 'shipper' }).
-- Works once, only for a user with no roles yet, and only for shipper or driver.
create function public.choose_role(chosen public.app_role)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
	if auth.uid() is null then
		raise exception 'You need to sign in first.' using errcode = '42501';
	end if;
	if chosen is null or chosen not in ('shipper', 'driver') then
		raise exception 'You can only choose shipper or driver.' using errcode = '42501';
	end if;

	update public.user_access
	set roles = array[chosen]
	where user_id = auth.uid() and roles = '{}';

	if not found then
		raise exception 'Your account already has a role.' using errcode = 'P0001';
	end if;
end;
$$;

revoke execute on function public.choose_role(public.app_role) from public, anon;
grant execute on function public.choose_role(public.app_role) to authenticated;
