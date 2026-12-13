# What sign-in needs from the database

The frontend and waypoint-backend share the following Supabase auth contract.

## How sign-in works

- Users sign in with **Google only**, through Supabase Auth. The first sign-in creates the `auth.users` row.
- There are two roles, `driver` and `shipper`. **Each account has exactly one**, or none yet. A new user picks one once on a welcome page and can't change it later.
- The browser reads its own profile and access row under row-level security (RLS). For delivery requests, waypoint-backend verifies the bearer token at `/auth/v1/user`, then reads the verified user's `user_access` row with that token and the publishable key. RLS applies to both clients.

## What the app reads

When a user signs in, and again whenever their session changes, the app reads these values for `auth.uid()`:

| Value         | Today                              | Notes                                                                                                                                                                |
| ------------- | ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| display name  | `profiles.display_name`            | Prefilled from the Google name by the new-user trigger. The app falls back to the Google name if it's empty.                                                         |
| org           | `profiles.org`                     | Farm or carrier name. Empty until the user fills it in.                                                                                                              |
| role          | `user_access.roles` (`app_role[]`) | The app uses the first `driver` or `shipper` entry and ignores anything else, including the old `dispatcher` value. **One nullable `role` column would fit better.** |
| driver link   | `user_access.driver_id` (text)     | Which driver this account is. Today it holds simulated ids like `D-01`, set by hand.                                                                                 |
| shipper link  | `user_access.shipper_id` (text)    | Which shipper this account is, e.g. `S-01`. Set by hand.                                                                                                             |
| email, avatar | `auth.users`                       | From Google, read through Supabase Auth. Nothing needed in your schema.                                                                                              |

Missing rows are fine: the app shows the Google name, an empty org and no role. A user without a role is sent to the welcome page.

## What the app writes

| Action                | Today                                                         | Rules that must hold                                                                                                                                                                        |
| --------------------- | ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Choose a role (once)  | `rpc('choose_role', { chosen })`                              | Only for a signed-in user with no role yet, and only `driver` or `shipper`. Raise SQLSTATE `P0001` if the user already has a role: the app turns it into "Your account already has a role." |
| Edit own name and org | `update profiles set display_name, org where id = auth.uid()` | Only these two columns, and only the user's own row.                                                                                                                                        |

## Security rules to keep

1. A user can read only their own profile, role and links.
2. A user can never write their own role or links directly. The role goes through the one-time function, and links are set by an admin, or later by the backend. If a user could write the column, any user could make themselves a driver of any truck.
3. A user can update only their own `display_name` and `org`.
4. Signed-out visitors (`anon`) get nothing.
5. Something creates the per-user rows on first sign-in. Today that's the `on_auth_user_created` trigger calling `handle_new_user()`. If you drop the trigger, the role function must create the row itself: today's `choose_role` only updates an existing row and would report "already has a role" when the row is missing.

## Links to real drivers and shippers

The API uses the link matching the first supported role. A user without that link owns records under `user:<verified UUID>` immediately after choosing a role. An admin can switch the user to a linked account later. Personal records remain separate.

`driver_id` and `shipper_id` are plain text today because the data is still simulated. Once your schema has real `drivers` and `shippers` tables, make them foreign keys, or move the link onto those tables (for example `drivers.user_id`). Either works. The app only needs "this user's driver id" and "this user's shipper id" as strings. RLS on trips, stops and bookings can then check them, for example "a driver sees only their own trips".

## The migration that's already applied

`supabase/migrations/20261213120000_auth_profiles_and_access.sql` is applied to the hosted project. Please don't edit it. Add new migrations after it that alter or replace these objects. If you'd rather start from a clean schema, coordinate a reset with the team, because sign-in stops working until the replacement objects exist.

## If you rename or reshape things

Tell the frontend the new names. On our side the changes are:

- `src/lib/auth/supabase.ts`: the `session()` queries, the `toSession()` mapping, `chooseRole` and `updateProfile`.
- `bun run db:types` to regenerate `src/lib/supabase/database.types.ts`.

Coordinate any changes to `user_access` with the backend's `src/auth.rs` as well.
