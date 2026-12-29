# Relay | Service Request Operations Dashboard

FE-ASMT-001 · Local evaluation project. All names, accounts and locations are synthetic.

## Dashboard Preview

![Operations Dashboard](./screenshots/dashboard.png)

### Request Details

![Request Details](./screenshots/request-details.png)

### Mobile View

<img src="./screenshots/mobile.png" width="350" alt="Mobile dashboard" />

## Run locally

Use Node.js 24 and npm. From the directory containing package.json run:

    npm ci
    npm run dev

Open http://localhost:3000. No environment variables, database or external map keys are needed.

| Select role | Demo password | Access |
| --- | --- | --- |
| Operations Admin | admin-demo | View requests, export CSV and cancel pending requests |
| Read-only Viewer | viewer-demo | View only |

Filter by Pending, open SR-1048 and confirm cancellation. Check the updated totals and try the viewer account. Pause the feed, wait 20 seconds and reconnect to see stale markers recover. Restart the server to reset the in-memory data.

## Verify

Stop the development server first. Run these commands in order:

    npm run typecheck
    npm run test
    npm run build
    npx playwright install chromium
    npm run e2e

On Linux, Playwright may also need system dependencies (npx playwright install --with-deps chromium). Optionally set CHROMIUM_PATH to an installed Chromium executable. Playwright starts a fresh production server on port 3100. For a manual production run use npm run start after the build.

Vitest covers filtering, pagination, authorisation, status conflicts and event ordering. Playwright exercises the sign-in and cancellation flow, a simulated failed list request and retry, feed controls, sign-out, API permissions and concurrent cancellations.

## Architecture and Design Decisions

- Next.js App Router handles the initial session check in `app/page.tsx`.
- `app/client.tsx` manages authentication, session expiration and the React Query provider.
- `app/components/` contains reusable UI components and individual dashboard features, including the request table, filters, summary cards, provider map and request details modal.
- `app/hooks/useRequests.ts` manages request fetching, filtering, sorting and pagination using TanStack Query.
- `app/hooks/useLiveFeed.ts` handles live updates, event deduplication, reconnection and data synchronisation.
- `app/lib/requests.ts` centralises API requests, CSV downloads and timestamp formatting.
- TanStack Table manages the request table, while Tailwind CSS and custom styles handle responsive layouts and presentation.
- app/api/[...path]/route.ts implements POST /api/auth/login and /api/auth/logout, GET /api/auth/me, GET /api/requests, GET /api/requests/{id}, POST /api/requests/{id}/cancel and GET /api/providers. List parameters are q, status, sort, desc and page. Pages contain eight rows. Totals cover all 48 requests regardless of filtering.
- app/core.ts contains the shared types and testable business rules. The server checks role and current status synchronously before mutating a request. The client disables the action while pending and invalidates list and detail queries after either outcome. An expired session returns 401 and clears the client cache. Forbidden, missing and conflicting requests return 403, 404 and 409 respectively.
- app/store.ts advances the simulation on API reads and actions. The four-second provider feed returns a complete six-provider coordinate snapshot plus the latest event per entity. One provider deliberately stops reporting periodically. After 16 seconds its location is marked stale. A request can change every third tick. The simulator recycles completed records for demonstration. Cancelled records stay cancelled.
- Each event carries an ID and a sequence. The client remembers the highest sequence per entity and ignores repeats and older events. New request events invalidate cached requests. Markers use the authoritative snapshot. After a pause, feed error or server restart, the client refreshes request data alongside the snapshot. The feed recovers current state, not a history of intermediate events.

## Boundaries and production changes

This is a single-process mock. It has no durable storage, true GPS or distributed locking. The coordinate view is schematic. Use a transactional conditional update in production so concurrent servers cannot both confirm the same cancellation.

Demo credentials are public. The server issues a random opaque HttpOnly, SameSite=Strict session cookie with a 30-minute lifetime and sets Secure over HTTPS. All POST requests require a custom header with cross-origin access disabled. In production enforce HTTPS and Secure cookies, use a real identity provider, rotate and revoke sessions in a shared store, validate Origin and session-bound CSRF tokens on mutations, and enforce user and organisation permissions on every backend operation.

## AI assistance

I used ChatGPT and Codex throughout the development process to help interpret requirements, explore implementation approaches, generate code and automated tests, troubleshoot issues and prepare documentation. I directed the design and implementation process, reviewed the generated work, requested improvements and independently tested the application locally to verify its functionality against the assessment requirements. ChatGPT and Codex also generated the WebSocket integration, clustering logic, Docker configuration and additional tests.

## Running with Docker

With Docker Compose v2 installed, run `docker compose up --build` from the project root, then open http://localhost:3000. Stop any local server using port 3000 first. Use the same demo accounts as above. Run `docker compose down` to remove the container. The multi-stage image runs as a non-root user. A separate GitHub Actions workflow checks the container, login and first WebSocket snapshot.

## Optional enhancements

- The custom Node server (server.cjs) serves Next.js and a read-only WebSocket at /live. It checks the browser origin and reads the authenticated provider API on the server for each connection every four seconds. This keeps both transports on one simulation and rechecks sessions. A larger deployment should share a publisher across subscribers. Run via npm run dev or npm start after building so the socket server is included.
- The browser switches to HTTP polling if the stream closes, retries the socket with exponential backoff from 1 to 30 seconds and refreshes request data on recovery. A 12-second silence triggers a reconnect. Use Pause live feed and Reconnect to test manual recovery. Playwright also simulates an interrupted connection and checks fallback, recovery and unauthorised access.
- The map groups providers within 0.011 coordinate degrees of each group's first marker. This is a visual approximation for the fixed demo map. Select a numbered marker to show the group, then select a name to inspect coordinates. The full list remains available. Positions are synthetic.


- Each status card shows its share of all requests as a progress ring with a text percentage. Table filters leave the global totals unchanged.
- Operations Admin can select **Export CSV** to download all matching requests across pages in the active sort order. GET /api/requests/export.csv reads the same filters and sorting as the list, using one current server snapshot. Live changes between loading the table and downloading can change the results. The export includes six table fields with UTC timestamps. Exporting is disabled for empty results. Retry a failed download with the same button.
- Bulk downloads are restricted to admins in both the UI and the API. A viewer can still inspect individual records. CSV fields are quoted and formula-like prefixes are escaped for spreadsheet use.
- GitHub Actions runs type checking, Vitest, a production build and Playwright on pushes and pull requests. Commit package-lock.json at the repository root alongside package.json. No secrets are required.

Demo market: New York City. All positions are simulated on an illustrative map. Times use Eastern Time (including daylight saving), with UTC retained for exports. Click a summary card to filter or All requests to clear the status filter.
