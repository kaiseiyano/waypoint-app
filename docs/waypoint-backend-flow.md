# Waypoint backend flow

How data moves from the two apps, through the backend, to a driver's schedule. The flow follows the team's architecture diagram from 13 December 2026.

The backend now exists as `waypoint-backend`. Its contract is `waypoint-backend/openapi.yaml` (0.2.0), which is the source of truth for every request and response below. The web app talks to it when `VITE_API_URL` is set. Otherwise it uses an in-memory mock with the same contract. Today the backend replans synchronously on every write. The spatio-temporal stages in the diagram describe where the planner is heading.

## The flow

```mermaid
flowchart TD
	subgraph frontend [Frontend]
		shipper[Shipper]
		driver[Driver]
	end
	subgraph backend [Backend]
		api[REST API]
		driverData["Driver data<br/>availability, location"]
		warehouseData["Warehouse data<br/>capacity, location"]
		packageData["Package data<br/>time, origin, destination, dimensions"]
		roadData[Road data]
		riskData[Risk data]
		convert[Convert to spatio-temporal IDs with values]
		merge[Merge and query spatio-temporal IDs]
		schedule[Optimal schedule generation]
	end
	shipper --> api
	driver --> api
	api --> driverData
	api --> warehouseData
	api --> packageData
	driverData --> convert
	warehouseData --> convert
	packageData --> convert
	roadData --> convert
	riskData --> convert
	convert --> merge --> schedule
	schedule -- notify --> driver
```

1. **The apps send data to one REST API.** Shippers send packages with the booking form. Drivers send their availability and location. Warehouse data also comes in through the API.
2. **Five kinds of data feed the planner.** Road and risk data don't come from the apps. Their sources are still to be decided.
3. **Everything becomes spatio-temporal IDs.** Each record is converted to IDs in the spatio-temporal ID standard, each ID carrying a value. Our reading of what each ID would carry: free capacity for a truck or warehouse, the space a package takes up, and a risk level for a stretch of road.
4. **The IDs are merged and queried** to find what fits together. For example: a package whose pick-up area and time window meet a driver's route with room to spare, away from risky roads.
5. **An optimal schedule is generated, and the driver is notified.**

## The data

| Data      | Fields in the diagram                 | Comes from                      | In the web app today                                                                             |
| --------- | ------------------------------------- | ------------------------------- | ------------------------------------------------------------------------------------------------ |
| Package   | time, origin, destination, dimensions | Shippers, through "Book a load" | Built: `POST /bookings` (below). The booking's page follows it until it is planned.              |
| Driver    | availability, location                | Drivers, on "Truck & shifts"    | Truck type, capacity and shifts: built (`PUT /drivers/me`). Location: never sent yet.            |
| Warehouse | capacity, location                    | Shippers, on "Warehouses"       | Built: each shipper's warehouses, with capacity and free-space windows (`PUT /warehouses/{id}`). |
| Road      | not specified                         | Undecided                       | None                                                                                             |
| Risk      | not specified                         | Undecided                       | None                                                                                             |

### What the booking form sends

One `BookingInput` per submit:

| Field          | Example                                                     | Diagram field | Rule                                                                                                       |
| -------------- | ----------------------------------------------------------- | ------------- | ---------------------------------------------------------------------------------------------------------- |
| `cargo`        | `"Peaches"`                                                 | none          | Free text. The app allows 1 to 120 characters.                                                             |
| `pallets`      | `1`                                                         | dimensions    | More than 0. The app also caps it at 16, with at most one decimal place.                                   |
| `dimensionsCm` | `{ "length": 110, "width": 110, "height": 95 }`             | dimensions    | Each more than 0.                                                                                          |
| `pickup`       | `{ "warehouseId": "WH-hakusan" }`                           | origin        | One of the shipper's warehouses, or a place: `{ "name", "lngLat": [lng, lat] }`.                           |
| `dropoff`      | `{ "name": "Niigata market", "lngLat": [139.036, 37.916] }` | destination   | The same choice. The app refuses the pick-up place.                                                        |
| `readyAt`      | `"2026-12-12T05:00:00Z"`                                    | time          | Earliest pick-up, UTC ending in `Z`. The app allows at most 15 minutes in the past, at most 30 days ahead. |
| `deliverBy`    | `"2026-12-12T12:00:00Z"`                                    | time          | After `readyAt`. The app allows at most 30 days ahead.                                                     |
| `chilled`      | `false`                                                     | none          | Needs a chilled truck.                                                                                     |

- The shipper enters times in Japan time, and the app sends them in UTC.
- The shipper is taken from the token, never from the form.
- Places that aren't warehouses come from a fixed list of known places in the app (`src/lib/places.ts`). There is no map picker yet.
- The server sets the booking id and the status: `pending`, then `scheduled` (with a delivery method and pick-up and drop-off times) or `unassigned` (with a reason). The shipper sees "Planning", "Scheduled" or "No truck yet".
- In the code, the shape is `BookingInput` in `src/lib/domain.ts`, and the app's own limits are in `src/lib/constants.ts`.

## Where the web app connects

Pages never call the backend directly. They use the hooks in `src/lib/data`, which go through one interface, `WaypointApi` (`src/lib/api/types.ts`). Two classes implement it: `createRestApi` (`src/lib/api/rest.ts`) for the real API and `createMockApi` for the mock. `createApi()` (`src/lib/api/index.ts`) picks one of them.

| App call                  | Used by                               | Endpoint                                    | Notes                                                              |
| ------------------------- | ------------------------------------- | ------------------------------------------- | ------------------------------------------------------------------ |
| `listBookings()`          | Your bookings                         | `GET /bookings`                             | Summaries, newest first. Polled while any is `pending`.            |
| `getBooking(id)`          | A booking's page                      | `GET /bookings/{bookingId}`                 | 404 shows "We couldn't find that booking." Polled while `pending`. |
| `createBooking(input)`    | Book a load                           | `POST /bookings`                            | 201 with the summary. A 422's `field` lands on its form field.     |
| `listWarehouses()`        | Warehouses, Book a load, booking page | `GET /warehouses`                           | Sorted by id. The edit page finds its warehouse in this list.      |
| `putWarehouse(id, input)` | Add or edit a warehouse               | `PUT /warehouses/{warehouseId}`             | 201 created, 204 replaced.                                         |
| `getDriver()`             | Schedule, Truck & shifts              | `GET /drivers/me`                           | 404 means not set up yet: the app asks the driver to set up.       |
| `updateDriver(driver)`    | Truck & shifts                        | `PUT /drivers/me`                           | 201 created, 204 replaced. Sent without `location`.                |
| `getSchedule({ after })`  | Schedule                              | `GET /drivers/me/schedule?after=<revision>` | Long-poll: 200 with a new revision, or 204 after about 25 s.       |

All paths are under `/api/v1`, so a local backend is `VITE_API_URL=http://127.0.0.1:8080/api/v1`.

- **Sign-in.** The app sends `Authorization: Bearer <token>` from `AuthClient.accessToken()`. With mock auth that is the backend's demo token for the role (`shipper-demo`, `driver-demo`, from the backend's `local.json`). With Supabase sign-in it is the Supabase access token, which the backend does not verify yet.
- **Who the user is.** The backend takes the shipper or driver from the token. The app never sends an id for the caller.
- **Errors.** The body is `{ "code", "message", "field"? }`. The app shows `message` as is, except for 401 ("Waypoint doesn't recognise your account yet…") and 403 ("Your account's role can't do this."). A 422 with `field` (a JSON pointer such as `/dimensionsCm/height`) shows on that form field. A failed connection shows "We couldn't reach Waypoint…"
- **Live updates.** Bookings: the app polls the booking with backoff (1, 2, 4, 8, then every 15 seconds) while it is `pending`. Driver: the schedule page long-polls with the last revision, replaces the plan when a new revision arrives, and shows "Your schedule changed."
- **Supabase keys.** The publishable key ships to every browser. If the API stores data in Supabase using the secret key, keep row level security on those tables, so a browser can't skip the API and read or write them directly.

## Answered by the spec

These were open questions before `openapi.yaml` 0.2.0.

- **Dimensions or pallets?** Both: `pallets` and `dimensionsCm` (length, width and height). The form asks for both.
- **Are pick-up and drop-off always warehouses?** No. Each end is a warehouse id or a place with a name and coordinates. The app offers the shipper's warehouses and a list of known places.
- **Cargo, chilled, priority and price.** `cargo` and `chilled` are in the spec. Priority and price are not, so the app no longer has them.
- **How shippers hear about status changes.** By polling `GET /bookings/{bookingId}` while the booking is `pending`. Because planning runs on every write, a new booking is often planned already when `POST` returns.
- **How drivers are notified.** By long-polling `GET /drivers/me/schedule?after=<revision>`.

## Open questions

1. **Who supplies road and risk data, and how often.**
2. **Where the API runs.** Today it runs locally on `127.0.0.1:8080`, and its CORS rules allow only `localhost` and `127.0.0.1`. A deployed site needs the API at a public address and its origin allowed.
3. **Verifying real sign-in.** The backend knows only static demo tokens. To serve Supabase users it must verify the Supabase access token, then find the user's role and their driver or shipper record (see `supabase/AUTH_CONTRACT.md`).
4. **Linking users without an admin.** Today an admin links each account to a driver or shipper record by hand. Proposed instead: when a user picks a role, the backend creates their own shipper or driver record and links it to them. Users can only create a record for themselves, so they can't claim someone else's.
5. **Will the schedule include the road route?** The map draws straight lines between stops. A polyline per trip (the road route, for example as GeoJSON or an encoded line) would let it draw the real road. The spec gives each leg a distance and a duration, but no geometry.
6. **How is the driver's live location shared?** `PUT /drivers/me` takes an optional `location`, and the backend returns it only during a shift. The app doesn't send it yet: it would need to replace the whole driver record on each update, so a small location endpoint may suit it better.
7. **Choosing any place.** Ends that aren't warehouses come from a fixed list. Address search or a map picker would let shippers book from anywhere.
