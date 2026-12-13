# What the booking form needs from the database

> **Superseded by `waypoint-backend/openapi.yaml` (0.2.0).** Bookings now go through waypoint-backend's REST API, and that spec defines the fields, statuses and errors. It differs from this note in several ways: dimensions are added, each end is a warehouse or a place, there is no priority or price, and the statuses are `pending`, `scheduled` and `unassigned`. See [`docs/waypoint-backend-flow.md`](../docs/waypoint-backend-flow.md). This note is kept for the history of the Supabase design.

Shippers book loads with a form, built on `feat/booking-form`. It runs on simulated data for now. This note lists what it will read and write once it moves to Supabase, so the new schema can support it. The names are yours to choose. Tell the frontend what you picked, and only one file needs remapping.

## How booking works

- A signed-in **shipper** whose account is linked to a shipper record (`user_access.shipper_id` today, see [AUTH_CONTRACT.md](AUTH_CONTRACT.md)) fills in the form. Each submit creates one booking.
- The app checks the form before it sends it, but **the database must check the same rules again**. The site is static and the publishable key ships to every browser, so anyone can call the API directly. RLS and database checks are the only real guard.
- A new booking starts as **open**. Matching it to a trip, and every status change after that, is the backend's job. The app only shows the status.
- Not part of this yet: editing or cancelling a booking, drafts, notes for the driver, and what drivers see.

## What the app sends

One booking per call:

| Value          | Type          | Rule                                                                  |
| -------------- | ------------- | --------------------------------------------------------------------- |
| cargo          | text          | Trimmed, 1 to 120 characters. Free text, e.g. "Peaches, 40 boxes".    |
| pallets        | number        | More than 0, at most 16, at most one decimal place (2.5, not 2.55).   |
| pick-up place  | place id      | Must exist.                                                           |
| drop-off place | place id      | Must exist and differ from the pick-up place.                         |
| ready at       | `timestamptz` | No earlier than now minus 15 minutes, no later than now plus 30 days. |
| deliver by     | `timestamptz` | After ready at, no later than now plus 30 days.                       |
| chilled        | boolean       | Needs a chilled truck.                                                |
| priority       | boolean       | Medical priority.                                                     |

- Times arrive as ISO 8601 in UTC, e.g. `2026-12-12T05:00:00Z`. The shipper enters JST and the app converts.
- Check the two rules that use "now" **when the booking is created**, in the function below or an insert trigger. Don't make them `CHECK` constraints: Postgres expects those to be immutable, and one that reads `now()` will reject old rows on a later update or restore.
- The other rules fit `CHECK` constraints as a backstop. One trap: a `numeric(3,1)` column silently rounds 2.55 to 2.6, so reject extra decimals before the insert rather than relying on the column type.
- The limits live in `src/lib/constants.ts` (the `BOOKING_*` values). If you change one, tell us and we'll change the constant to match.

## What the server sets

| Value        | Notes                                                                                                                                                         |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| booking id   | Text. The app shows it to the shipper ("Booked B-0468"), so a short reference reads better than a UUID. If the key is a UUID, add a short reference as well.  |
| shipper      | From the signed-in user: `auth.uid()` → their shipper link. **Never from the request.** The app won't send one.                                               |
| shipper name | From the shipper record.                                                                                                                                      |
| price        | Integer yen, set at creation. The app shows it straight after booking. If pricing has to happen later, tell us: the app would need a "price to follow" state. |
| status       | `open` at creation.                                                                                                                                           |
| created at   | Not used by the app yet.                                                                                                                                      |

The mock's price is a placeholder, not a requirement: ¥1,000 plus pallets × straight-line km × ¥30, ×1.2 if chilled, ×1.1 if priority, rounded to ¥10 (`src/lib/api/pricing.ts`). Use your own.

## What the app reads

**Places**, for the pick-up and drop-off lists: id, name, longitude and latitude as plain numbers (PostGIS is fine if a view gives the numbers). Any signed-in user can read every place. The app shows them sorted by name.

**The shipper's bookings**, for "Your bookings" and as the result of creating one: every value in the two tables above, with both places expanded to id, name, longitude and latitude. The app shows them sorted by ready at, then id.

Status is one of three values:

| Value       | The shipper sees |
| ----------- | ---------------- |
| `open`      | Finding a truck  |
| `matched`   | Truck proposed   |
| `confirmed` | Confirmed        |

If you need more states, such as cancelled or delivered, tell us: the app needs a label for each.

## Suggested: one function to create a booking

A `security definer` function keeps the server-set values out of the browser's reach in one place. With a plain insert you would need column grants plus triggers for the shipper, price and status. Either works as long as the security rules below hold.

```sql
create function public.create_booking(
	p_cargo text,
	p_pallets numeric,
	p_pickup_place_id text,
	p_dropoff_place_id text,
	p_ready_at timestamptz,
	p_deliver_by timestamptz,
	p_chilled boolean,
	p_priority boolean
) returns ... -- the new booking, with both places expanded
```

It would:

1. Raise if the caller isn't signed in, isn't a shipper, or has no shipper link.
2. Check every rule in "What the app sends".
3. Look up both places, work out the price, and insert the booking with status `open` and the caller's shipper.
4. Return the new booking, so the app needs no second query.

## Errors

The app shows the error message to the shipper as is, so write it in plain language. These SQLSTATEs let the app tell the cases apart:

| Situation                                   | SQLSTATE | Example message                                                   |
| ------------------------------------------- | -------- | ----------------------------------------------------------------- |
| Not signed in, not a shipper, or not linked | `42501`  | "Your account isn't linked to a shipper yet."                     |
| A rule is broken                            | `22023`  | "Deliver by must be after Ready from."                            |
| Unknown place id                            | `23503`  | "That pick-up or delivery place isn't available. Choose another." |

Anything else, including a `CHECK` constraint firing with its technical message, gets a generic "Your booking wasn't saved. Please try again." So check the rules in the function first and keep the constraints as a backstop.

## Security rules to keep

1. A shipper reads only their own bookings: those whose shipper is the one linked to `auth.uid()`.
2. A shipper creates bookings only for their own shipper, taken from `auth.uid()`.
3. A shipper can't set or change a booking's id, shipper, price or status. For now they can't update or delete bookings at all.
4. Any signed-in user can read places. Only admins write them.
5. Drivers and users without a role can't create bookings.
6. Signed-out visitors (`anon`) get nothing.

Drivers will need to see the bookings matched to their trips. That belongs with the trips schema and isn't covered here.

## Demo data

The simulated data in `src/lib/api/fixtures.ts` has eight places (ids like `P-kanazawa`), two shippers (`S-01`, `S-02`) and four bookings. `user_access.shipper_id` holds `S-01` for the demo shipper today. Seeding the same places and shippers keeps the demo working on real data. If your ids differ, relink the accounts in `user_access`.

## If you rename or reshape things

Tell the frontend the names. On our side:

- `src/lib/api/supabase.ts` (still to be written): the only file that will know table, column and function names. It maps rows to the app's `Place` and `Booking` types (`src/lib/domain.ts`).
- `bun run db:types` to regenerate `src/lib/supabase/database.types.ts`.
- `src/lib/constants.ts` if a limit changes.

Nothing else changes: the form and the bookings list only talk to the `WaypointApi` interface (`src/lib/api/types.ts`).
