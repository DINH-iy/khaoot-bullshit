# Capacity load test

`npm run load` measures how many rooms can play at the same time on the machine it runs on. It is meant for the Pi (or NUC) itself; a laptop result says nothing about the Pi.

## What it does

- Starts its own copy of the built server on port 3101 (`--port`), with its own room secret and no owner access. A server you already have running is not touched, but it does compete for CPU: stop it first (`npm run stop`).
- For each level in `--rooms` (default `1,2,4,6,8,10,12,15,20`), opens that many synthetic rehearsal rooms. Each room gets a host and `--players` simulated phones (default 20).
- Each phone behaves like the web app: it re-reads the room on every change (debounced, one read at a time) and sends a heartbeat plus a re-read every 10 seconds. Each phone has its own visitor address, as real phones behind the Cloudflare tunnel do, so per-address limits apply per phone.
- Every room plays a quiz of `--questions` (default 6), with every third one a written answer. All rooms run at the same moment, which is the worst case; `--spread 60` starts them at random within a minute instead. Each phone answers after a random 0–`--think` seconds (default 3). The host closes and advances once everyone has answered.
- Stops at the first level that fails (`--keep-going` runs all levels). Closes every room it opened and revokes its credentials, also after Ctrl+C.

A level **passes** when:

- every phone joined,
- there were no errors,
- every acknowledged answer is stored exactly once,
- 95% of answers are confirmed within 500 ms (`--max-answer-p95`),
- 95% of phones show a new question within 1500 ms of the host pressing next (`--max-screen-p95`).

## Columns

| Column | Meaning |
| --- | --- |
| answer ms | Time from tapping an answer until the server confirms it (p50/p95/max) |
| screen ms | Time from the host pressing next until a phone shows the new question. Includes the 150 ms client debounce and the server's 250 ms notification tick |
| server cpu | Backend process; 100% = one core fully busy (avg/peak). The backend is single-threaded, so a peak near 100% means it is the bottleneck |
| srv RAM | Backend peak resident memory |
| pg cpu | All PostgreSQL processes together, peak (Linux only; macOS hides Docker processes) |
| mem free | Lowest MemAvailable during the level (Linux only) |
| temp | Peak SoC temperature (Pi). Around 80 °C the Pi 4 starts throttling |

The full numbers, including sync and heartbeat times, the generator's own CPU and the error codes, are saved in `.local/load-results/` (ignored by git).

## Running it on the Pi

It refuses to run unless `DATABASE_URL` is a local database whose name ends in `_dev` or `_load`. It also refuses while any room is running in that database, because a starting server pauses running rooms. Use a separate load database so test rooms never mix with real ones:

```sh
npm run build
docker exec party-game-builder-postgres-1 psql -U party_dev -d party_dev -c "CREATE DATABASE party_load"
export DATABASE_URL=postgresql://party_dev:<password>@127.0.0.1:55432/party_load   # the password from .env
npm run db:migrate:deploy
npm run load
npm run load -- --rooms 1,2,3,4,5 --players 30 --spread 30
```

The simulated phones run on the Pi too and use some of its CPU (shown as `generatorCpuPct` in the saved file), so the Pi's real capacity is a little higher than measured.

## What it does not cover

- Real phones, Wi-Fi/5G and the Cloudflare tunnel. Those are in the [open points](../design/redesign/OPEN_POINTS.md#5-checks-on-real-devices-and-loose-ends-from-before-the-redesign).
- Videos and songs: only photos and drawings are sent and loaded (see below).
- Minigames with live taps, multi-hour soak and reconnect storms.

## Game night on a running server (`npm run load:room`)

`npm run load:room` plays one realistic evening against a server that is already running: the Pi with its own database and settings, or this machine. It changes nothing on that server except one imported quiz and one practice room, which it removes at the end. The tool shares its client code with `npm run load` ([scripts/load/client.mjs](../../scripts/load/client.mjs)).

It needs owner access, because it opens a practice room the way the editor's Game preview does. The server must run with `LOCAL_OWNER_TOKEN` and without `NODE_ENV=production`. The token comes from `--owner-token`, `LOAD_OWNER_TOKEN`, or the `.env` of the checkout it runs from.

What it does:

- Signs in as the owner and imports a game (60-second clocks):
  - `--game mix` (the default): a game night with the scene types that work differently on the server, in the app's import format ([client.mjs](../../scripts/load/client.mjs) `mixedGame`): a round intro, a quiz, a poll, a number guess, an order question, a writing round and a vote on it, a photo upload round and a vote on it, a drawing round and a vote on it, a second writing round and Who wrote this? on it, Most likely to… with two statements, Pick teams with captains, a team quiz only the captains answer, End teams, a scoreboard, a quiz with points by speed, and three minigames: a tap race (live tap counts four times a second), heads or tails and where in the world, then two Jeopardy boards (buzzers, and everybody answers);
  - `--game board`: the two Jeopardy boards only ([quiz-board.mjs](../../scripts/load/quiz-board.mjs)): the host picks and opens squares; with buzzers every phone taps 150–600 ms after it sees them open, the first answer is wrong so everybody buzzes again; with everybody answering each phone picks a choice. All phones run in one process on one clock, so the report says how often the first tap answered (the buzzers' fairness under load).
  - `--game minigames`: every minigame once ([minigames.mjs](../../scripts/load/minigames.mjs)), each played as the app plays it: the solo games, then Pick teams (teams of about five) with Pass the pencil (live strokes, parts, the vote), Draw together, Drive the bus and Undercover. Step games send their moves; the host presses what Draw together and Undercover need. It takes about 10 minutes with 40 phones. Where in the world only drops a pin, and Speed run's maze and Pass the pencil's animation are not played.
  - `--game all`: the mixed game, then every minigame it does not have yet.
  - `--game quiz`: `--questions` (default 3) choice questions, the test used before 1 Jan 2027, to compare with older figures.
- Opens a practice room of the quiz, then opens the shared screen with the host's link.
- Lets `--phones` phones (default 40) join four at a time, each with its own cookies. Every screen behaves like the web app ([use-room.ts](../../apps/web/src/room/use-room.ts)):
  - it connects like the app: a WebSocket first, polling if that fails (`--polling`: polling first, then an upgrade, as the app did before 1 Jan 2027);
  - it sends the app's origin and `x-party-request` headers;
  - it reads the room after each change notice, with the app's own wait: phones wait the random delay from use-room.ts, read from the source, and the host and screen wait 150 ms;
  - it sends a heartbeat and re-reads the room every 10 s, and reconnects the way the app does;
  - it re-sends a command that got no answer with the same ID, and re-sends a host command that was one revision late (as the app does).
- For each scene:
  - every phone that can answer answers within `--burst-ms` (default 1500), what a player would: a random choice, number or order, a text, a photo (a 350 KB JPEG, the size the app sends after shrinking, sent at `--upload-mbps`, default 4 Mbit/s, a phone's upload speed; 0 sends it at once) or a drawing (30 strokes) sent first as the app does, a vote for someone else's entry, a player for Most likely to or Who wrote this?; in the team quiz only the captains;
  - on Pick teams the host presses Shuffle and Confirm;
  - on a vote on photos or drawings, the host and the shared screen load every entry, and each phone the first six, six at a time like a browser;
  - halfway through the answers, the host adds 10 s to the clock, which is a host command while answers arrive;
  - the host then presses Close, Reveal and Next (pressed again when the room moved on by itself, such as a Who wrote this? card).
- On the scoreboard (`--game quiz`: before the last Next), `--drop` phones (default 10) lose their connection at once, then reconnect and read the room.
- With `--game mix` the table ends with a row for each scene type: its answers, and how long Next took to reach every phone.
- Closes the room and removes the imported quiz, also after an error or Ctrl+C.

It prints a table, or with `--json` a JSON object (progress goes to stderr). With `LOAD_DEBUG=1` it also logs each refused Next (code, revision, scene and step).

| Row | Meaning |
| --- | --- |
| Answer confirmed | Time from sending an answer until the server confirms it, with failures by error code |
| Host command (all / during answers) | Time from the host's press until it is confirmed, including re-sends after a revision conflict |
| Next → a phone / every phone shows it | From the host pressing Next (or Start) until the phone's room read shows the new question |
| Change notice → synced | From a phone's `room.changed` notice until its read shows the new question. It includes the phone's own wait |
| room.sync per role | Read time and reply size (KB of JSON) for phones, host and shared screen |
| Picture or drawing sent | Time to send an upload, and how often the server said it was busy and it was tried again |
| Picture loaded | Time to load one entry of a vote on photos or drawings, total MB, and failures |
| Reconnect | From the drop until the phone is connected, and until it has read the room again. It includes Socket.IO's random 0.25–0.75 s first reconnect wait |

### Running it on the Pi

On the Pi, in the app's checkout (its `.env` has the owner token), with the app running:

```sh
npm run load:room -- --url http://127.0.0.1:<PORT> --origin <PUBLIC_ORIGIN>
npm run load:room -- --url http://127.0.0.1:<PORT> --origin <PUBLIC_ORIGIN> --phones 20 --json > .local/room-load.json
```

`<PORT>` and `<PUBLIC_ORIGIN>` are the values in the Pi's `.env`. `--origin` is needed whenever `--url` is not the public address itself, because the server accepts requests only from its public origin. From another machine on the network, point `--url` at the Pi (`http://<pi-address>:<PORT>`, if it listens there) or at the public address, and pass `--owner-token`. Those numbers then include the network between the two.

Run it when nobody is playing: it adds a full room's load.

### Limits of this simulation

- All phones come from one machine and one address. On a server that trusts Cloudflare's visitor header (`TRUST_CLOUDFLARE_LOCAL=true`, test run on the Pi itself), each phone gets its own address. Otherwise they share the per-address HTTP limits (240 requests and 120 joins a minute), so more than about 100 phones, or repeated runs within a minute, can be refused as rate-limited.
- At a party, the phones on the host's Wi-Fi reach Cloudflare from one address too. `--one-address` gives every phone the same visitor address, to check that a room of phones on one router is not refused.
- On a Mac, the system queues at most 128 new connections (`kern.ipc.somaxconn`), so a burst of picture loads from 40 phones can show `fetch failed ECONNRESET`. Linux queues 4096; a run on the Pi does not have this limit.
- The simulated phones are Node processes, not browsers. They do not load the app's pages, fonts or videos, and of the pictures only the entries of a vote. They do not render anything. Their clocks and networks are not those of real phones.
- The drop closes the connection cleanly, so the server notices it at once. A phone whose Wi-Fi really drops is only noticed after the ping timeout (about 18 s).
- One room only; for how many rooms fit at once, use `npm run load` on the device.
- Run on the Pi itself, the test competes with the server for the Pi's CPU, so the figures are slightly worse than they would be with real phones.

## A Pi twin on your own machine

`scripts/load/pi-twin.sh` runs the built server and PostgreSQL in 64-bit ARM Linux containers ([infra/pi-twin/compose.yaml](../../infra/pi-twin/compose.yaml)), with the owner's Pi's versions and settings as read on it on 1 Jan 2027: Pi 4 Model B (4 × Cortex-A72 at 1.5 GHz, 4 GB), Debian 13, Node 24.22.3, PostgreSQL 18.6 with `shared_buffers=64MB` and `max_connections=30`, `LOG_LEVEL=info`, `SERVE_WEB=true`, pool 12. A CPU cap holds the server to about the Pi's speed:

```sh
npm run build
scripts/load/pi-twin.sh                      # server cap 0.16, database 0.6 (PI_TWIN_CPUS, PI_TWIN_DB_CPUS)
npm run load:room -- --url http://127.0.0.1:4193 --origin http://127.0.0.1:4193 --phones 40
docker compose -f infra/pi-twin/compose.yaml down -v
```

How the cap was found, on an Apple M4 Max: the same small JSON benchmark took 560 ms at best (796 ms median) on the Pi and 507/795 ms in a container capped at 0.2 of a core. A 40-phone run with the Pi's own load on it (the test itself, Jellyfin and other services) matched between 0.14 and 0.2: at 0.14 answers took 12.6 s at the median (the Pi: 13.5 s), and the room fell apart (the slowest answer 17 minutes, as retries added to the load). 0.16 is the default. It is a stand-in: a CPU cap hands out time in slices, the files are read through Docker, and the other services on the Pi are not there. Confirm on the Pi itself before claiming capacity.

## Limits found in the code

- The server admits at most 511 connections in total: phones, host and shared screens together ([network.ts](../../apps/server/src/rooms/network.ts)). That is about 23 rooms of 20.
- If more than 100 rooms are running when the server starts, it refuses to start.
- The rate limiter keeps at most 4096 entries, about 4 per active phone. Beyond that, new requests are refused as rate-limited.

## Results

| Date | Machine | Rooms × phones | Result |
| --- | --- | --- | --- |
| 2026-11-19 | Developer Mac (M-series, 14 cores). Not the target hardware | 1, 4, 10 × 20, 3 questions | All passed. At 10 rooms: answer p95 267 ms, screen p95 633 ms, server CPU peak 88% of one core, server RAM 590 MB |
