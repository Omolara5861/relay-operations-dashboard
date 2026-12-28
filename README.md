# Relay | Service Request Operations Dashboard

FE-ASMT-001 · Local evaluation project. All names, accounts and locations are synthetic.

## Run locally

Use Node.js 24 and npm. From the directory containing package.json run:

    npm ci
    npm run dev

Open http://localhost:3000. No environment variables, database or external map keys are needed.

| Select role | Demo password | Access |
| --- | --- | --- |
| Operations Admin | admin-demo | View and cancel pending requests |
| Read-only Viewer | viewer-demo | View only |

Filter by Pending, open SR-1048 and confirm cancellation. Check the updated totals and try the viewer account. Pause the feed, wait 20 seconds and reconnect to see stale markers recover. Restart the server to reset the in-memory data.

## Verify

Stop the development server first. Run these commands in order:

    npm run typecheck
    npm test
    npm run build
    npx playwright install chromium
    npm run e2e

On Linux, Playwright may also need system dependencies (npx playwright install --with-deps chromium). Optionally set CHROMIUM_PATH to an installed Chromium executable. Playwright starts a fresh production server on port 3100. For a manual production run use npm run start after the build.

Vitest covers filtering, pagination, authorisation, status conflicts and event ordering. Playwright exercises the sign-in and cancellation flow, a simulated failed list request and retry, feed controls, sign-out, API permissions and concurrent cancellations.

## Design

- Next.js App Router renders the session gate in app/page.tsx. React components in app/client.tsx use Tailwind and app/style.css. TanStack Table handles the table UI. TanStack Query owns server state. Search, status, sort and page form the list cache key.
- app/api/[...path]/route.ts implements POST /api/auth/login and /api/auth/logout, GET /api/auth/me, GET /api/requests, GET /api/requests/{id}, POST /api/requests/{id}/cancel and GET /api/providers. List parameters are q, status, sort, desc and page. Pages contain eight rows. Totals cover all 48 requests regardless of filtering.
- app/core.ts contains the shared types and testable business rules. The server checks role and current status synchronously before mutating a request. The client disables the action while pending and invalidates list and detail queries after either outcome. An expired session returns 401 and clears the client cache. Forbidden, missing and conflicting requests return 403, 404 and 409 respectively.
- app/store.ts advances the simulation on API reads and actions. The four-second provider poll returns a complete six-provider coordinate snapshot plus the latest event per entity. One provider deliberately stops reporting periodically. After 16 seconds its location is marked stale. A request can change every third tick. The simulator recycles completed records for demonstration. Cancelled records stay cancelled.
- Each event carries an ID and a sequence. The client remembers the highest sequence per entity and ignores repeats and older events. New request events invalidate cached requests. Markers use the authoritative snapshot. After a pause, feed error or server restart, the client refreshes request data alongside the snapshot. The feed recovers current state, not a history of intermediate events.

## Boundaries and production changes

This is a single-process mock. It has no durable storage, true GPS, socket transport or distributed locking. The coordinate view is schematic. Use a transactional conditional update in production so concurrent servers cannot both confirm the same cancellation.

Demo credentials are public. The server issues a random opaque HttpOnly, SameSite=Strict session cookie with a 30-minute lifetime and sets Secure over HTTPS. All POST requests require a custom header with cross-origin access disabled. In production enforce HTTPS and Secure cookies, use a real identity provider, rotate and revoke sessions in a shared store, validate Origin and session-bound CSRF tokens on mutations, and enforce user and organisation permissions on every backend operation.

## AI assistance

OpenAI ChatGPT and Codex were used to interpret the requirements, design and generate the implementation, create synthetic data, write and run tests, troubleshoot the local test environment and prepare this documentation.
