# Running the party game: start, check, stop

How to launch everything on this computer, with a temporary public test link for phones, how to see what is running, and how to take it all down. Nothing here deletes games, players, pictures or database data.

## What you need

- Node.js 24 and Docker Desktop (running).
- Once, in the project folder:

```sh
npm ci                      # install
npm run db:env              # creates the private .env with generated secrets (only if it does not exist)
npm run db:up               # starts the game database (Docker)
npm run db:migrate:deploy   # brings the database up to date (safe to repeat)
```

Run `npm run db:migrate:deploy` again after pulling new code: it only adds what is new and never resets data.

## Option A: play on this computer only

```sh
npm run host
```

Builds the app, starts it and opens the host menu in your browser, signed in as the owner. Phones cannot reach it in this mode (it listens on this computer only). Stop it with Ctrl+C in that window, or `npm run stop`.

## Option B: play with phones, using a temporary test link

```sh
npm run build
npm run network:public
```

It needs the official [cloudflared](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/downloads/) program for your computer, in `.local/tools/cloudflared` or named by `CLOUDFLARED_BIN` (never copy the Mac one to the Pi).

This starts the app and a temporary Cloudflare test link, prints `PUBLIC ADDRESS: https://….trycloudflare.com` and opens the host menu signed in. Phones (on any Wi-Fi or mobile data) open that address and join with the room code or the QR code.

Good to know:

- The test link is temporary: it changes every start and can expire after some hours. When it stops working, stop and start again; never reuse an old link.
- Keep the window running. Do **not** also run `npm run host` while it runs (it refuses now, with a message).
- Lost the host tab, or it says "not signed in"? Run `npm run host:link`: it opens the host menu again, signed in, on the running link.
- Your Mac says it cannot find the brand-new address for a few minutes (it looked it up too early)? Wait, or clear the Mac's lookup cache: `sudo dscacheutil -flushcache; sudo killall -HUP mDNSResponder`. Phones are not affected.
- The host key is part of the host link (after `#owner=`). Do not share that link or screenshots of it; players only need the room code.

### Updating the app while the test link runs

```sh
npm run build
npm run network:restart
```

The server restarts on the new version and the public address stays the same. Rooms that were running are paused; the host continues them. Rebuilding without the restart leaves the running server with a blank page, so always do both.

## Option C: the home server with your own domain (planned)

The final setup runs on the home server under `dinnyvanhuizen.com`, with a fixed address, HTTPS and sign-in for creators. It is not built yet; this guide gets that section when it is.

## Checking what runs

```sh
npm run status
```

Shows the app servers and public link of this project (with process numbers), whether the app answers on this computer and on the public link, and the database containers.

Other checks:

| Check | Command |
| --- | --- |
| Is the app healthy? | open `http://127.0.0.1:3001/api/health/live` (or the public address + `/api/health/live`) |
| Code checks and unit tests | `npm run check` |
| Database tests | `npm run db:test:up` once, then `npm run db:test` |
| Browser tests (desktop and phone) | `npm run test:e2e` (needs the test database) |
| Database up to date? | `npm run db:status`; `npm run db:drift` must say "No difference detected" |

The browser tests use their own server and database; they do not disturb a running test link.

## Taking everything down

```sh
npm run stop                 # app servers and the public link; the databases keep running
npm run stop -- --databases  # also stops both database containers (their data is kept)
```

Or press Ctrl+C in the window of `npm run host` / `npm run network:public`. `npm run stop` only touches this project's own processes and tells you what it stopped. After stopping the public link, its address is gone for good; the next start gives a new one.

Starting again later: `npm run db:up` (if you stopped the databases), then option A or B.

## When something looks wrong

| You see | Do this |
| --- | --- |
| A blank page on the test link | `npm run network:restart` (the app was rebuilt underneath the running server) |
| "This browser is not signed in as the owner" | `npm run host:link` |
| The test link does not open at all | `npm run status`; if it says "not reachable", `npm run stop` and start option B again |
| "address already in use" | Something is already running: `npm run status`, then `npm run stop` |
| Database errors when starting | Is Docker running? `npm run db:up`, then `npm run db:migrate:deploy` |

## On Windows

- Docker Desktop must be running. `npm run db:env` makes the ignored `.env` with new local credentials; an older local database may need them.
- After pulling: `npm run db:migrate:deploy` applies pending migrations.
- Run tests from an uppercase `C:\Projects\khaoot-bullshit` path. From `c:\…` Vitest loads twice and every database suite fails with "failed to find the current suite".

## Sign-in, logs and health (for developers)

**Sign-in.** Creator sign-in through a provider is not chosen yet, and there is no development login bypass, password store or token endpoint. The backend can verify API access tokens from an OIDC provider (HTTPS JWKS, RS256, issuer, audience, subject, expiry, issue time, at most one hour old): set `AUTH_ISSUER`, `AUTH_AUDIENCE` and `AUTH_JWKS_URL` together and send tokens as an Authorization Bearer header. `/api/me` needs a verified identity; `/api/ops/metrics` also needs the issuer's `ops:read` scope. Without a provider in development, protected endpoints and readiness answer 503; production refuses to start without one, and refuses `LOCAL_OWNER_TOKEN` and the local rehearsal grants that owner hosting uses. Rooms check their own expiring, revocable host, display and player credentials (HttpOnly cookies), roles and origins.

**Logs and health.**
- Fastify/Pino JSON logs carry a request id, version, route, status, duration and errors; headers, query strings and bodies are left out and sensitive fields redacted. Never put `.env` values, credentials or answers in logs.
- `Server-Timing` measures server work only (not phone, network or rendering time).
- `/api/health/live` says the process responds; `/api/health/ready` checks the sign-in configuration and the database.
- `/api/ops/metrics` (operators): duration buckets, error and request counts, event-loop delay, memory, uptime and database pool figures. They reset on restart.
- Optional request spans go out over OTLP/HTTP when `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT` is set; nothing is sent by default.
- SIGTERM/SIGINT shut down within a time limit; restarts need an outside supervisor.
- The owner's device logs and Admin → Health are described in [Using the app](using-the-app.md#9-admin).

**Tests.** `npm run check` runs type checks, the offline tests and the builds (CI runs the same). Browser tests: `npm run db:test:up`, `npx playwright install chromium`, `npm run build`, then `npm run test:e2e` (a disposable `_test` database each run). Database tests: see [database](../architecture/database.md). Emulated phones are not a real-phone check.
