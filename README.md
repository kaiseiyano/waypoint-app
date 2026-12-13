# Waypoint

Waypoint fills the empty return trips of trucks with small rural loads. It has two users:

- **Driver:** sets up their truck and shifts, then sees their schedule: each planned trip on a map, with its stops in order and what to load or unload at each. The schedule updates by itself when the plan changes.
- **Shipper:** books loads, follows each booking until a truck is assigned, and keeps a list of their warehouses and when each has free space.

This is a hackathon prototype. Sign-in is real: Google through Supabase, or a mock when Supabase is not configured. Data comes from waypoint-backend when `VITE_API_URL` is set. Its OpenAPI spec, `waypoint-backend/openapi.yaml` (0.2.0), is the contract. Without `VITE_API_URL` the data comes from an in-memory mock that keeps the same contract.

Stack: Solid 2.0, Vite 8, TypeScript (strict), Tailwind CSS v4, Solid UI (Lyra style), Vitest, oxlint and Prettier. Bun is the package manager. Solid 2.0 differs a lot from Solid 1.x and React: read [`AGENTS.md`](AGENTS.md) before you write components.

## Run it

```bash
bun install
cp .env.example .env   # optional: fill in the Supabase values (see below)
bun run dev            # http://localhost:3000
```

With the Supabase vars empty the app uses mock auth, so it runs with no setup. To use real sign-in, see [Sign-in setup](#sign-in-setup). With `VITE_API_URL` empty it uses the mock API. To use the real backend, see [Run against the local backend](#run-against-the-local-backend).

| Command                     | What it does                                        |
| --------------------------- | --------------------------------------------------- |
| `bun run dev`               | Dev server on port 3000                             |
| `bunx vitest run`           | Run the tests once                                  |
| `bun run test`              | Tests in watch mode                                 |
| `bun run lint`              | oxlint (`src`, including `src/components/ui`)       |
| `bunx prettier --check src` | Formatting check (tabs, see `.prettierrc`)          |
| `bunx tsc --noEmit -p .`    | Type check                                          |
| `bun run build`             | Static production site in `dist/client`             |
| `bun run serve`             | Serve the production build locally (`vite preview`) |
| `bun run db:types`          | Regenerate `src/lib/supabase/database.types.ts`     |

Before you commit, run these and fix what fails:

```bash
bun run lint
bunx prettier --check src
bunx tsc --noEmit -p .
bunx vitest run
bun run build
```

### Run against the local backend

1. Set `VITE_API_URL=http://127.0.0.1:8080/api/v1` in this repo's `.env`.
2. For Google sign-in, follow [Sign-in setup](#sign-in-setup). Put the same project URL and publishable key in `waypoint-backend/.env` as `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`. For the offline demo, leave the frontend Supabase variables empty and omit both backend variables.
3. Run `cargo run --locked` from `waypoint-backend`. Check the startup line for `Supabase auth` or `local demo auth`. Run `bun run dev` from this repo and open `http://localhost:3000`.

With Google sign-in, the API verifies the Supabase access token and reads the caller's role from the same `user_access` row that `/welcome` updates. New users can start with their own records immediately. The backend keeps Supabase and demo data in separate files.

With mock auth, the app sends the backend's demo token for the role you choose: `shipper-demo` (shipper `S-01`) or `driver-demo` (driver `D-01`). Both tokens are in the backend's `local.json`. The mock session is per tab, so use one tab per role. Check the backend on its own with curl:

```bash
curl -i -H 'Authorization: Bearer driver-demo' 'http://127.0.0.1:8080/api/v1/drivers/me/schedule?after=0'
```

## Routes

Routes are files under `src/routes/` (file-system routing). Link with the typed `paths` helper from `src/router.ts`, never with hand-written URLs.

| URL                       | `paths` call                     | Shows today                                                                          |
| ------------------------- | -------------------------------- | ------------------------------------------------------------------------------------ |
| `/`                       | `paths()`                        | Redirect: signed out to `/login`, no role to `/welcome`, else your area.             |
| `/shipper`                | `paths.shipper()`                | "Your bookings": the shipper's bookings with status, and a "Book a load" link.       |
| `/shipper/new`            | `paths.shipper.new()`            | "Book a load": the booking form. On success: a toast, then the booking's page.       |
| `/shipper/bookings/:id`   | `paths.shipper.bookings(id)`     | One booking: planning status (updates by itself), then the load as booked.           |
| `/shipper/warehouses`     | `paths.shipper.warehouses()`     | The shipper's warehouses, each with its free space, and "Add a warehouse".           |
| `/shipper/warehouses/new` | `paths.shipper.warehouses.new()` | Add a warehouse: code, name, location, capacity and free space.                      |
| `/shipper/warehouses/:id` | `paths.shipper.warehouses(id)`   | Edit a warehouse. Saving replaces it and all its free space.                         |
| `/driver`                 | `paths.driver()`                 | "Your schedule": trip summary, route map and stops; a picker when there are several. |
| `/driver/profile`         | `paths.driver.profile()`         | "Truck & shifts": truck type, capacity and the shifts Waypoint plans around.         |
| `/login`                  | `paths.login()`                  | Google sign-in. Signed-in users are sent on (`?next=` or their home).                |
| `/auth/callback`          | `paths.auth.callback()`          | Google's return point. Spinner, then on to `?next=`; shows the error if any.         |
| `/welcome`                | `paths.welcome()`                | One-time shipper/driver choice for a user with no role yet.                          |
| `/account`                | `paths.account()`                | Edit display name and organisation; read-only email, role and account link.          |
| anything else             | (catch-all `[...404].tsx`)       | "Page Not Found"                                                                     |

Each area (`/shipper`, `/driver`) has a layout file that renders `AreaLayout`, which wraps the page in `RequireRole`. Without the right role in the session (a shipper opening `/driver`, or the reverse), the user sees "This page is for drivers." (or shippers) with a link to their own page. `AreaLayout` shows each area's `nav` list: "Your bookings", "Book a load" and "Warehouses" for shippers; "Schedule" and "Truck & shifts" for drivers. The "Simulated data" badge in the header shows only while the mock API is in use.

## Sign-in setup

Do this once if you are setting up from scratch. Skip it to stay on mock auth.

**1. `.env`.** Copy `.env.example` to `.env` and fill in the project URL and the **publishable** key (Supabase dashboard → Project Settings → API Keys). Never use the secret or `service_role` key: `VITE_` vars are shipped to the browser. Empty values mean mock auth.

**2. Supabase dashboard.**

- Authentication → Providers → Google: enable it and paste the Google client id and secret.
- Authentication → URL Configuration: set the Site URL, and add the redirect URLs `http://localhost:3000/**` and `https://<deployed-domain>/**`.

**3. Google Cloud.** Create an OAuth client of type Web application. Its authorized redirect URI is `https://<project-ref>.supabase.co/auth/v1/callback`. While the consent screen is in Testing, only listed test users can sign in (Google Auth Platform → Audience → Test users). Publish the app to open sign-in to everyone.

**4. Migrations.** With the Supabase CLI:

```bash
supabase link
supabase db push --remote   # CLI 3.x targets the local stack unless --remote is passed
bun run db:types
```

`supabase start` is only for running a local stack.

**5. Optional account links.** An admin can set `user_access.driver_id` or `user_access.shipper_id` for a user who should access an existing account. The matching link overrides their personal records. Changing a link switches the records they can access without moving data.

## Project layout

```text
docs/                Backend flow notes (waypoint-backend-flow.md)
supabase/            Supabase config and SQL migrations
src/
  App.tsx            App shell: providers, router, top-level <Errored>/<Loading>, toaster
  Document.tsx       HTML document wrapper
  router.ts          Router and the typed `paths` helper
  App.css            Our CSS: Tailwind import, Waypoint tokens, font fallbacks
  solid-ui.css       Generated Solid UI theme. Never edit.
  routes/            One file per route (see above)
  components/        Waypoint components (AppProviders, AreaLayout, RequireRole, UserMenu,
                     AuthCard, GoogleSignInButton, FormError, FormField, ErrorSummary,
                     BookingForm, BookingList, BookingDetail, WarehouseForm, WarehouseList,
                     DriverForm, PlaceSelect, StopList, TripMap, MapLegend, PageHeader,
                     states, Placeholder; NotDesignedYet is unused)
  components/ui/     Generated Solid UI components. We own this code, small edits are fine.
  lib/
    domain.ts        Wire types mirroring openapi.yaml (Booking, Warehouse, Driver, DriverSchedule, ...),
                     then the app's own (Session, Role, ...)
    constants.ts     App name, page titles; shared caps and limits go here
    format.ts        formatTimeJst, formatDateTimeJst, formatPercent, formatDistanceKm, formatDuration,
                     jstLocalToIso, isoToJstLocal
    places.ts        The known places offered wherever a place is chosen (no map picker yet)
    windows.ts       Time-window rows (shifts, free space): parsing and the backend's overlap rules
    booking.ts       Booking form values and validation (parseBookingForm, checkBookingInput)
    warehouse.ts     Warehouse form values and validation
    driver.ts        Truck and shifts form values and validation
    schedule.ts      toTripView: a scheduled trip as the driver page shows it (stop kinds, actions, totals)
    view.ts          Display text and badge variants (status labels, method labels, API error text)
    utils.ts         cn() class merger
    api/             Data seam: WaypointApi interface, REST client, mock, fixtures, polling streams, context
    auth/            Auth seam: AuthClient interface, mock, context, hooks
    supabase/        Lazy browser Supabase client (getSupabase) and generated DB types
    data/            The hooks views use to read and write data (useBookings, useSchedule, ...)
    map*.ts          Driver map: helpers, colours, deck.gl layers, base map style (see Driver map)
```

Tests sit next to the code as `*.test.ts` and `*.test.tsx`. Shared test helpers are in `src/test/`.

## Seams: swapping in a real backend and real auth

Views never talk to a backend or auth provider directly. Two interfaces sit in between. Replace each with a real implementation and the views stay as they are.

### Data

- Views read and write data only through the hooks in `src/lib/data`:
  - reads: `useBookings`, `useBooking(id)`, `useWarehouses`, `useDriver`, `useSchedule`
  - writes (Solid 2.0 `action`s): `useCreateBooking`, `useSaveWarehouse`, `useSaveDriver`

  Each read hook returns an async memo that the view reads under `<Loading>`. The token says who is calling, so no hook takes a shipper or driver id.

- The hooks call `useApi()`, which returns a `WaypointApi` ([`src/lib/api/types.ts`](src/lib/api/types.ts)) provided by `ApiProvider`. Its methods map one to one onto the spec's eight operations. Return values: a 404 from `GET /drivers/me` becomes `null`, a 204 from the schedule long-poll becomes `null`, and a `PUT` resolves to `"created"` (201) or `"replaced"` (204).
- `createApi(auth)` in `src/lib/api/index.ts` is the switch:
  - On the server (prerender): the mock, with no caller.
  - With `VITE_API_URL` set: `createRestApi` (`rest.ts`), which sends `auth.accessToken()` as the bearer token.
  - Otherwise: `createMockApi` with `fixtures.ts`. It uses the session's role and the matching linked id or personal user id. The fixtures are the spec's own examples.
- The mock keeps the backend's rules: the same shapes, ordering, 401 and 403 responses, 422 errors with `field`, and a new booking that stays `pending` for a moment before it is planned. Chilled loads stay unassigned.
- Live data streams through `src/lib/api/poll.ts`:
  - `pollWhile` polls a booking, with backoff, while its status is `pending`.
  - `watchSchedule` long-polls `GET /drivers/me/schedule?after=<revision>`.

  Each stream aborts its request when the view stops reading it. After the first answer, network and server errors are retried with backoff, while the last data stays on screen.

- Errors are `ApiError`s (`src/lib/api/errors.ts`), with the spec's `code`, the HTTP `status` (0 for no connection) and an optional `field` JSON pointer. A 422's `field` puts its message on the matching form field. `apiErrorMessage` in `src/lib/view.ts` gives 401 and 403 plain copy and shows any other `ApiError`'s message as it is.

How the backend plans trips is in [`docs/waypoint-backend-flow.md`](docs/waypoint-backend-flow.md).

### Auth

- `AuthClient` ([`src/lib/auth/types.ts`](src/lib/auth/types.ts)) has seven members: `session()`, `accessToken()`, `onChange(callback)`, `signInWithGoogle(next?)`, `chooseRole(role)`, `updateProfile(patch)` and `signOut()`. `accessToken()` is the bearer token for the API: Supabase's access token, or for the mock the backend's demo token for the session's role (`MOCK_API_TOKENS`). Every successful mutation fires `onChange`, and `AuthProvider` reloads the session, so callers never refresh by hand.
- `createAuthClient()` in `src/lib/auth/index.ts` is the one line to change. Today, without Supabase env vars, it returns `createMockAuth()`.
- Each account has one role (`Session.role`: `"driver"`, `"shipper"` or `null` until chosen). It is chosen once on `/welcome`. The database still stores a `roles` array on `user_access` (schema under redesign, see [`supabase/AUTH_CONTRACT.md`](supabase/AUTH_CONTRACT.md)); `toSession` uses its first driver or shipper entry and ignores anything else, such as a leftover `dispatcher`.
- Views read the session with `useSession()`, `useRole()` and `useHasRole()`. Data pages never pass the driver's or shipper's id: the API knows the caller from the token. The ids in the session (`driverId`, `shipperId`) are shown on `/account` and tell the mock API who is calling.
- `RequireRole` redirects (replace) a signed-out user to `/login?next=<this page>` and a user with no role to `/welcome?next=<this page>`. The other role sees "This page is for drivers." (or shippers) and a link home. Children render only when the role matches. Without a `role` prop it means "any signed-in user with a role" (used by `/account`).
- Sign-in is Google only. A new user has `role: null` and calls `chooseRole('shipper' | 'driver')` once. `updateProfile` edits only display name and org.
- Failures reject with `AuthError` (`src/lib/auth/errors.ts`) and a `code`. Its `message` is plain language, safe to show as is. Test with `isAuthError`.
- `safeNextPath` (`src/lib/auth/next.ts`) turns a `?next=` value into a same-site path, or `/`. Pass every redirect target through it to avoid open redirects.

`AppProviders` puts auth outside the API on purpose. A real API needs the signed-in user's token.

### Supabase auth

- `createAuthClient()` in `src/lib/auth/index.ts` is the switch. On the server (prerender) it returns a signed-out mock, so the static shell never shows the demo user. In the browser it returns `createSupabaseAuth(getSupabase())` when `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` are set, and `createMockAuth(undefined, { storage: sessionStorage })` (with a dev-only console note) when they are not. Tests pass a fake client, or `null` for the mock.
- `session()` uses `supabase.auth.getSession()`, which reads local storage and waits for the client's own init, including the PKCE `?code=` exchange. It does not re-verify the token on the server, which is fine for UI because row level security guards the data. It then reads the user's `profiles` and `user_access` rows and maps them to a `Session` (`toSession`).
- `onChange` forwards `onAuthStateChange`, filtered: `INITIAL_SESSION` and `TOKEN_REFRESHED` are ignored, `SIGNED_IN` only counts when the user id changed (supabase-js re-emits it for the same user, for example on tab focus), and `SIGNED_OUT` and `USER_UPDATED` always count. Notifications go out on `setTimeout(0)` because calling Supabase inside the callback deadlocks. `chooseRole` and `updateProfile` notify themselves, since no auth event fires for them.
- Google sign-in redirects to `<origin>/auth/callback?next=<safe path>` (`AUTH_CALLBACK_PATH`), with `prompt=select_account`. The callback page reads `next`, passes it through `safeNextPath` and navigates there.
- Dashboard settings it relies on are listed in [Sign-in setup](#sign-in-setup).
- Tests blank both env vars in `vite.config.ts`, so a real `.env` never leaks in.
- Firebase would fit the same `AuthClient` interface.

### Mock auth demo

Without Supabase the mock starts signed out, so the demo goes login, welcome, pick a role. "Continue with Google" signs in as `newGoogleUserSession` (no role). `chooseRole` also links the fixture id (driver `D-01`, shipper `S-01`; the `roleLinks` option changes them), so the area pages show data. The `storage` option saves the session under one key and restores it, so a reload keeps you signed in. `demoShipperSession` and `demoDriverSession` are ready-made sessions for tests.

### Testing with fakes

`AppProviders` takes optional `api` and `auth` props, so tests pass fakes and nothing else changes. Examples:

- `src/routes.test.tsx` renders the routes with the mock API, as the app builds it (caller from the session), and `createMockAuth(demoShipperSession, { latencyMs: 0 })`.
- `src/components/AppProviders.test.tsx` tests the wiring.
- `src/test/fake-api.ts` gives a `WaypointApi` whose every call fails unless the test supplies it. The form tests use it, and `src/lib/data/data.test.tsx` uses a hand-written fake the same way.
- `src/lib/api/rest.test.ts` checks the REST client against a fake `fetch`: methods, URLs, headers, bodies, status codes and the spec's example payloads.
- Toasts live in solid-sonner's global state. Page tests dismiss them after each test (`toast.dismiss()`).

`src/seams.test.ts` fails if any file under `src/routes/` or `src/components/` imports the mock, the fixtures, the REST client or the polling streams directly. Views must go through the hooks and providers.

## Conventions

- **Time** is a UTC ISO string ending in `Z` in data (the API rejects anything else) and shown in JST with `formatTimeJst`. Forms take JST in `datetime-local` inputs and convert with `jstLocalToIso`.
- **Loads** are in pallets, sizes in centimetres, distances in metres and durations in seconds, as the API sends them.
- **No hard-coded numbers in components.** Caps and limits go in `src/lib/constants.ts`. Display text (status labels and similar) comes from `src/lib/view.ts`.
- **Only what the API provides.** No prices and no trip status: the spec has neither.
- **Deterministic lists.** Sort stably and break ties by id, so the demo looks the same every run.
- **Driver location.** The app never sends one (live sharing is not built). The backend shows it only during a shift.
- **Each data panel gets its own** `<Errored>` and `<Loading>` (as in `src/routes/driver/index.tsx`), so one failure does not blank the page. Error text is plain language.
- **Solid 2.0, not React and not Solid 1.x.** Don't destructure props, `createEffect` takes two functions, stores are written through the draft. Details are in [`AGENTS.md`](AGENTS.md) and `node_modules/solid-js/CHEATSHEET.md`.

## Styling

### How Tailwind fits this stack

- The `tailwindcss()` Vite plugin (from `@tailwindcss/vite`, registered in `vite.config.ts`) scans your source files for class names and generates exactly that CSS. There is no `tailwind.config.js`: v4 is configured in CSS.
- `src/App.css` is the stylesheet: `@import "tailwindcss";` pulls in the preflight reset and the generated utilities, and it imports `solid-ui.css`. `src/App.tsx` imports it, so it flows into the prerendered document shell like any app CSS.
- Preflight resets element defaults, so styling lives in `class` attributes. Site-wide element rules can go in `src/App.css` with `@layer base`.
- If a class name doesn't apply, the scanner probably didn't see it. Class names must appear as complete strings in source (no runtime string-building).
- Use theme tokens (`bg-primary`, `text-muted-foreground`) and merge classes with `cn()` from `@/lib/utils`.

### Solid UI

`components.json` selects the Lyra style and maps `@/components/ui` to `src/components/ui`. Solid UI is not an npm dependency: its CLI copies component source into the repo. Add components by name:

```bash
bunx --bun solidui-cli@latest add card
```

Never run `solidui-cli init`: it would overwrite the theme. Installed so far: alert, avatar, badge, button, card, checkbox, dropdown-menu, field, input, label, native-select, radio-group, separator, sonner (toast), spinner, table. Primitives come from `@ui-sdk/solid`. Put Waypoint-specific UI in `src/components/`, composed from the `ui/` primitives.

### Theme

- We keep the Solid UI Lyra theme as generated.
- Waypoint additions live in `src/App.css`: the tokens `status-approved`, `status-proposed`, `added`, `focus-ring` and `field-border` (with `-foreground` pairs and dark-mode values), the Japanese font fallbacks, a visible focus outline, and the `data-field-border` / `data-field-text` attributes that give form controls a 3:1 border, 16px text and a 48px height.
- `src/solid-ui.css` is generated. Never edit it, or your change is lost on regeneration.

## Driver map

`/driver` shows the chosen trip on a map. It draws:

- the route, a line through the stops in order (straight lines for now, not roads)
- numbered stops: a square for the start and end, a blue circle for each stop on the way
- a legend under the map. "Stop on the way" appears only when the trip has such a stop.

The map, the legend and the stop list all read one `TripView` (`toTripView` in `src/lib/schedule.ts`) from `useSchedule`, so they never disagree. The map has a text summary for screen readers ("4 stops, Kanazawa depot to Niigata market, 2 on the way."). Drivers scroll the page with one finger and move the map with two. "Show whole route" appears after they move it.

### Modules

| Module                         | Owns                                                                                                                                     |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `src/lib/map.ts`               | Pure helpers: stop bounds, route summary text, stop-to-coordinate mapping, offline error check.                                          |
| `src/lib/map-colors.ts`        | The map's colours for the style and the layers. The legend's swatches are the `--map-*` variables in `src/App.css`, kept equal to these. |
| `src/lib/map-layers.ts`        | `buildTripLayers(stops)`: the deck.gl layers (route, numbered stop badges, place names).                                                 |
| `src/lib/map-style.ts`         | The MapLibre base map style (see below).                                                                                                 |
| `src/components/TripMap.tsx`   | Creates MapLibre and the deck.gl overlay once, then only pushes new layers and refits the view.                                          |
| `src/components/MapLegend.tsx` | The key: a list with a shape and text for each symbol, never colour alone.                                                               |

Numbers (default view, padding, timings) are in the "Driver map" section of `src/lib/constants.ts`.

### Base map

The base map is [OpenFreeMap](https://openfreemap.org) "Positron" vector tiles (OpenStreetMap data, OpenMapTiles schema). We restyled it to our neutral palette and keep the style in the repo, in `map-style.ts`, so it does not depend on a hosted style file. The header of that file lists the changes. Licence: style code BSD-3-Clause, design CC-BY 4.0, data ODbL. The attribution OpenFreeMap requires is shown on the map (`MAP_ATTRIBUTION_HTML` in `constants.ts`). Do not remove it.

Labels are in English. To change the language, change `MAP_LABEL_FIELD` in `map-style.ts`.

### Lazy loading

MapLibre, deck.gl, `map-layers` and `map-style` are loaded with dynamic `import()` inside `TripMap`, in `onSettled`. They load only when the driver page shows a map, and they never run during prerender. Other pages do not pay for them.

### Offline

The style starts with a plain background layer, and the route is drawn by deck.gl on top. With no network the tiles and labels fail quietly (those errors are ignored), and the driver still sees the route and the stops. If the map cannot start at all, it shows "Map unavailable. Every stop is in the list below."

### Two gotchas

- **MapLibre 6's worker needs `setWorkerUrl`.** MapLibre builds the worker's file name at runtime, which Vite cannot see, so it is neither bundled nor served. Vector tiles then never decode and the map stays blank. `TripMap` imports the worker with `?url` and passes it to `setWorkerUrl` before creating the map. Keep both.
- **Do not make the map container `absolute inset-0`.** `maplibre-gl.css` is unlayered, so its `.maplibregl-map { position: relative }` beats Tailwind's layered utilities. An absolutely positioned container then collapses to 0 px. Give it a height (`size-full` inside a sized parent) instead.

### Testing

jsdom has no WebGL, so tests mock MapLibre and the deck.gl overlay. `src/test/fake-maplibre.ts` holds one shared fake. Mock it with `vi.mock("maplibre-gl", async () => (await import("@/test/fake-maplibre")).maplibreModule)` (and `deckMapboxModule` for `@deck.gl/mapbox`), call `resetFakeMaplibre()` in `beforeEach`, and assert on `fake.instances`, `fake.overlays` and the rest. Page tests for `/driver` are in `src/routes.test.tsx`.

## Not built yet

- Live location sharing (`location` on `PUT /drivers/me`), road routes and changing ETAs on the map (see [Driver map](#driver-map))
- Choosing a place on a map: ends that are not warehouses, warehouse locations and shift start places come from a fixed list of known places (`src/lib/places.ts`)
- Pricing: the API has no price
- Snow mode
- Deleting an account (needs a Supabase Edge Function with the service-role key)

## Deployment

`bun run build` prerenders the app shell into a static site in `dist/client`. There is no server and no `start` script. Deploy `dist/client` to any static host.

- **SPA fallback is required.** The build emits one `index.html`. The host must serve it for every path, or deep links such as `/auth/callback` (where Google returns) and `/driver` give a 404. `vite preview` (`bun run serve`) already does this.
  - Netlify: `public/_redirects` containing `/* /index.html 200`.
  - Vercel: a `vercel.json` with a rewrite of `/(.*)` to `/index.html`.
  - Cloudflare Pages: automatic when there is no `404.html`.
- Add the deployed URL (`https://<deployed-domain>/**`) to Supabase's redirect URLs.
- Set the `VITE_SUPABASE_*` and `VITE_API_URL` env vars on the host at build time: Vite inlines them. The backend's CORS rules must allow the deployed origin (today they allow only `localhost` and `127.0.0.1`).
