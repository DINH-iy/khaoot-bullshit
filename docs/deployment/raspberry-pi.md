# Home-server deployment target

## Updating the existing Pi

The installed `sudo party update` command lives on the Pi, outside this repository. It checks mounts and the database, makes a backup, pulls the branch with a fast-forward, builds, applies migrations and checks the service after restarting. Avoid releasing during play. A rollback of the code does not reverse database migrations.

The first update with new code after installing the caching updater runs a clean dependency install. Later updates reuse dependencies when the Node and npm versions, architecture, project manifests, lockfiles and project npm configuration match the recorded install. Missing build tools, changed install inputs, rollback and `sudo party update --force` take the clean-install path. The updater prints elapsed install and build time. An ordinary update with no new commits skips the build.

In this checkout, `npm run build` checks the backend sources, generated Prisma files, schema, build configuration, packages, runtime and emitted files against a saved digest in `.local/tsc`. When they match, a web-only update avoids running Prisma generation and compiling the contracts and server again. When only backend code changed, the Prisma client is reused if the schema, Prisma configuration, lockfile and generated files match their own digest, and the contracts and server compile incrementally. A type error stops the backend build before it writes any JavaScript, so the emitted server stays as it was. Web type checking still runs incrementally, with its cache outside `node_modules`. Type checking and the contracts and server builds use the native TypeScript 7 compiler (development dependency `typescript-native`, about ten times faster and half the memory of TypeScript 5.9); TypeScript 5.9 stays installed as `typescript` for editors, Prisma and the two scripts that read source files with its API (`apps/web/tooling/source-tags.ts`, `apps/web/test/i18n/texts.test.ts`). Vite always bundles the frontend so the current commit's patch notes are included; the Brotli and gzip copies of files that did not change are reused from `.local/compress` after being checked against their file. Vite writes the new frontend to `apps/web/dist-next` while the running server keeps serving `apps/web/dist`; only a finished build replaces it, by two renames (`apps/web/tooling/publish-dist.mjs`). The hashed files of the release before stay under `assets/`, so a page opened before the update keeps loading its parts. A failed frontend build leaves the served files as they were. Set `PARTY_CLEAN_BUILD=1` to bypass backend reuse. `npm run check` independently checks all workspaces, tests and builds.

## Hardware and capacity

The user's candidate is a Raspberry Pi 4 with 8 GB RAM, alternatively a NUC/mini PC. A single 20-player quiz is a plausible target for that Pi, subject to actual-device testing. This is an engineering estimate, not a benchmark or player-cap guarantee. Do not buy replacement hardware solely on this estimate.

Recommended setup:

- Supported 64-bit Linux; ARM64 on the Pi.
- SSD for the database and uploaded media; microSD need not hold write-heavy game data/logs.
- Wired Ethernet, adequate cooling, reliable power, and optional UPS for power-loss resilience.
- Backups on a different device/location, with restore testing.
- Built production frontend, one Node backend, PostgreSQL, and a reverse proxy.

A NUC can offer more headroom depending on the model and disk, while retaining the same application/database architecture. Verify target OS/runtime support. Architecture-specific dependencies must be installed/built for their destination; do not transfer macOS node_modules.

The laptop/TV browser renders the game and plays videos. Avoid server-side transcoding, large builds, or a full self-hosted observability cluster during play. Uploaded video traffic can exceed gameplay traffic; test it together with the quiz.

## Database decision

Keep PostgreSQL, a relational SQL database. Players, memberships, game versions, submissions, score operations, and audit/outbox records fit relational constraints and transactional updates. Run it locally/private to the server, not as a publicly exposed database.

SQLite is a valid lighter-weight alternative for a small single-server app; 20 connected phones alone do not make it unsuitable. Its single-writer model and simpler operations are a different tradeoff. We prefer PostgreSQL for the selected concurrency/transaction design and future multiple-room headroom. Do not maintain two database implementations in the initial release.

Prisma 7.10.1 is the installed access/migration layer, not the database itself. PostgreSQL 18.6 containers are configured locally. Verify the full deployment on the target Pi before claiming ARM64 production readiness.

Start with a small bounded pool (for example, 5 connections as a candidate to measure) shared by the backend. Tune pool size, shared buffers, per-query work memory, maintenance, and connection limits together. Defaults or dedicated-database-server percentage rules must not be applied blindly to a shared Pi. Keep durability settings enabled. Store media as files on a dedicated persistent path rather than database blobs; an S3-compatible backend can be added later if needed.

## Deployment responsibilities

| Service | Role |
| --- | --- |
| Reverse proxy | Serve compiled frontend/media, HTTPS, and API/WebSocket forwarding |
| Node backend | Rules, identity, state transitions, commands, scoring, persistence |
| PostgreSQL | Durable authoritative records and transactions |
| Supervisor | Start services on boot and restart failures |
| Lightweight monitoring | Bounded logs, resource checks, optional remote telemetry |

Caddy is one reverse-proxy candidate. Select the final service/container setup when deployment begins; neither Docker nor a specific proxy is required yet. When using Docker, verify ARM64 image support, pin supported versions, and persist data in explicit volumes. Proxy trust must be configured narrowly to match the chosen topology.

Internet access is required: players may connect over Wi-Fi or 5G independently of the host network. Use one public HTTPS/WSS origin with a deliberate tunnel/reverse proxy and stable hostname for production. The [temporary test link](../guides/running.md#option-b-play-with-phones-using-a-temporary-test-link) uses an ephemeral Cloudflare tunnel to the development machine; it is not a Pi deployment. PostgreSQL remains private. External sign-in and YouTube require their own internet availability; fully offline play requires additional design.

## Cloudflare tunnel and visitor addresses

With cloudflared running on the same machine as the backend, every visitor reaches the backend from `127.0.0.1`, so per-address rate limits are shared by everyone. Set `TRUST_CLOUDFLARE_LOCAL=true` in that machine's `.env` and restart: for connections from `127.0.0.1`/`::1` only, the backend then uses Cloudflare's `CF-Connecting-IP` header as the visitor's address. Keep `HOST=127.0.0.1` so only the tunnel (and the machine itself) can connect; anything running on the machine could send that header. Leave the setting off without such a tunnel.

## Target-device acceptance checks

- 20 players plus host/display, simultaneous deadline submissions and reconnects.
- Multi-hour memory, temperature, CPU/event-loop, queue and disk-space trends.
- Media playback/file traffic alongside gameplay and database writes.
- Reboot/process kill, persistence interruption, power-loss assumptions, and restore drills.
- Auth/provider reachability and private versus public access configuration.
- Performance budgets from APP_PLAN.md, measured on the actual home hardware.
- How many rooms can play at once: run the [capacity load test](../testing/load-test.md) (`npm run load`) on the device.
- One full game night against the running Pi (40 phones, answer bursts, Next, reconnects): run the [game-night load test](../testing/load-test.md#game-night-on-a-running-server-npm-run-loadroom) (`npm run load:room`).

## References

- [Pi 4 hardware specifications](https://www.raspberrypi.com/products/raspberry-pi-4-model-b/)
- [Node 24 platform support](https://github.com/nodejs/node/blob/v24.x/BUILDING.md)
- [PostgreSQL resource configuration](https://www.postgresql.org/docs/current/runtime-config-resource.html)
- [SQLite deployment tradeoffs](https://www.sqlite.org/whentouse.html)
- [Prisma system requirements](https://www.prisma.io/docs/orm/v7/reference/system-requirements)
- [Official PostgreSQL container images](https://hub.docker.com/_/postgres)
- [Caddy reverse proxy](https://caddyserver.com/docs/caddyfile/directives/reverse_proxy)
- [Caddy HTTPS behavior](https://caddyserver.com/docs/automatic-https)
