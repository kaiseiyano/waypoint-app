# Waypoint backend flow

How data moves from the two apps, through the backend, to a driver's schedule. This follows the team's architecture diagram from 13 December 2026. The backend isn't built yet: the web app runs on simulated data, and this note shows where it will connect.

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

| Data      | Fields in the diagram                 | Comes from                                   | In the web app today                                                                             |
| --------- | ------------------------------------- | -------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Package   | time, origin, destination, dimensions | Shippers, through the booking form           | Built: "Book a load" sends one booking (below). Stored in browser memory for now.                |
| Driver    | availability, location                | Drivers                                      | Availability and location: not built. The driver page shows the trip on a map plus the schedule. |
| Warehouse | capacity, location                    | Through the API (who enters it is undecided) | A list of places (id, name, location) for pick-up and drop-off. No capacity.                     |
| Road      | not specified                         | Undecided                                    | None                                                                                             |
| Risk      | not specified                         | Undecided                                    | None                                                                                             |

### What the booking form sends

One booking per submit:

| Field       | Example                  | Diagram field | Rule                                                                                       |
| ----------- | ------------------------ | ------------- | ------------------------------------------------------------------------------------------ |
| `cargo`     | `"Peaches, 40 boxes"`    | none          | Free text, 1 to 120 characters.                                                            |
| `pallets`   | `2.5`                    | dimensions    | More than 0, at most 16, at most one decimal place. Stands in for dimensions (question 1). |
| `pickupId`  | `"P-hakusan"`            | origin        | A place from the list.                                                                     |
| `dropoffId` | `"P-niigata"`            | destination   | A place from the list, not the pick-up place.                                              |
| `readyAt`   | `"2026-12-12T05:00:00Z"` | time          | Earliest pick-up, in UTC. At most 15 minutes in the past, at most 30 days ahead.           |
| `deliverBy` | `"2026-12-12T09:00:00Z"` | time          | After `readyAt`, at most 30 days ahead.                                                    |
| `chilled`   | `false`                  | none          | Needs a chilled truck.                                                                     |
| `priority`  | `false`                  | none          | Medical priority.                                                                          |

- The shipper enters times in Japan time, and the app sends them in UTC.
- The shipper is taken from the sign-in, never from the form.
- The server sets the booking id, the price and the status. Status is `open`, then `matched`, then `confirmed`, which the shipper sees as "Finding a truck", "Truck proposed" and "Confirmed".
- In the code, the shape is `BookingInput` in `src/lib/domain.ts`, and the limits are in `src/lib/constants.ts`.

## Where the web app connects

Pages never call a backend directly. They go through one interface, `WaypointApi` (`src/lib/api/types.ts`), which an in-memory mock implements today. Connecting to the REST API means writing one more implementation, for example `src/lib/api/rest.ts`, and changing one line in `createApi()` (`src/lib/api/index.ts`).

| App call               | Used by                 | Suggested endpoint                                   | Flow stage                         |
| ---------------------- | ----------------------- | ---------------------------------------------------- | ---------------------------------- |
| `listPlaces()`         | Book a load             | `GET /places`                                        | Warehouse data (locations)         |
| `createBooking(input)` | Book a load             | `POST /bookings`                                     | Package data                       |
| `listBookings()`       | Your bookings           | `GET /bookings`                                      | Package data, with schedule status |
| `getCurrentTrip()`     | Driver map and schedule | `GET /driver/trip`                                   | Schedule output                    |
| `listStops(tripId)`    | Driver map and schedule | `GET /trips/{id}/stops`                              | Schedule output                    |
| Not built yet          | Driver page             | `POST /driver/availability`, `POST /driver/location` | Driver data                        |

The endpoint names are only suggestions. The app's client maps whatever the API uses.

- **Sign-in.** Users sign in with Google through Supabase Auth in the browser. The app sends the Supabase access token as `Authorization: Bearer <token>`. The API verifies it, then looks up the user's role and their driver or shipper link (see `supabase/AUTH_CONTRACT.md`).
- **Who the user is.** The app passes driver and shipper ids to the mock today. The API should take them from the token instead, and never trust ids sent in a request.
- **Errors.** Return a JSON body such as `{ "code": "invalid_booking", "message": "Deliver by must be after Ready from." }`. The app shows `message` to the user as is, so write it in plain language. The app already knows the codes `invalid_booking`, `unknown_place` and `unknown_shipper`. A 401 sends the user back to sign in, and anything else shows "Your booking wasn't saved. Please try again."
- **Supabase keys.** The publishable key ships to every browser. If the API stores data in Supabase using the secret key, keep row level security on those tables, so a browser can't skip the API and read or write them directly.

## Open questions

1. **Dimensions or pallets?** Converting a package to spatio-temporal IDs probably needs its size. Either the backend treats one pallet as a standard size (about 1.1 × 1.1 m and a fixed height), or the form asks for length, width and height, and maybe weight. This changes the form.
2. **Are pick-up and drop-off always warehouses?** If so, `GET /places` returns the warehouses and the form stays as it is. If shippers can enter any address, such as a farm gate, the form needs address search and geocoding.
3. **Cargo, chilled, priority and price.** The diagram doesn't show these fields. Chilled probably matters for the truck type and priority for the schedule. Who sets the price, and when? The app shows it as soon as a booking is made.
4. **How shippers hear about status changes.** The diagram notifies drivers only. Today the bookings list reloads when its page opens. Polling may be enough, or shippers could be notified too.
5. **How drivers are notified.** Web push, an in-app message on the next visit, Supabase Realtime or LINE.
6. **Who supplies warehouse, road and risk data, and how often.**
7. **Where the API runs.** For example Supabase Edge Functions or a separate server. The app needs its base URL as an environment variable (for example `VITE_API_URL`), and the API must allow requests from the site's address (CORS).
8. **Linking users without an admin.** Today an admin links each account to a driver or shipper record by hand. Proposed instead: when a user picks a role, the backend creates their own shipper or driver record and links it to them. Users can only create a record for themselves, so they can't claim someone else's.
9. **Will the schedule include the road route?** The map draws straight lines between stops. A polyline per trip (the road route, for example as GeoJSON or an encoded line) would let it draw the real road. Who computes it, and does it come with the stops or from its own call?
10. **Will stop times be ETAs that change?** Today each stop has one fixed `arrivesAt`. If the backend updates them (traffic, delays, a newly added stop), the app needs to know how often to reload, or to be told.
11. **How is the driver's live location shared?** The map could show the truck. The app may show a driver's location only while that driver is on shift, so the API needs a shift state, or it must stop returning the location off shift.
