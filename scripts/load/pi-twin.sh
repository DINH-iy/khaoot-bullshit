#!/usr/bin/env bash
# Starts the Pi twin (infra/pi-twin/compose.yaml) from this checkout's build, then holds it to the Pi's speed.
# Start without the cap (reading the code through Docker on a Mac is slower than on the Pi), cap once it answers.
# PI_TWIN_CPUS: the server's share of this machine's CPU. 0.16: the JSON benchmark matched at 0.2, but the load test, with the Pi's own load on top, matched between 0.14 and 0.2 (see docs). 0.2 matched the owner's Pi 4 on an Apple M4 Max (1 Jan 2027:
# the same JSON benchmark took 507/795 ms here against 560/796 ms on the Pi). PI_TWIN_DB_CPUS: the database's share.
set -euo pipefail
cd "$(dirname "$0")/../.."
compose=(docker compose -f infra/pi-twin/compose.yaml)
PI_TWIN_CPUS="${PI_TWIN_CPUS:-0.16}"; PI_TWIN_DB_CPUS="${PI_TWIN_DB_CPUS:-0.6}"
"${compose[@]}" down -v >/dev/null 2>&1 || true
PI_TWIN_DB_CPUS=4 "${compose[@]}" up -d db >/dev/null
until "${compose[@]}" exec -T db pg_isready -U party_twin -d party_twin >/dev/null 2>&1; do sleep 1; done
DATABASE_URL=postgresql://party_twin:party_twin@127.0.0.1:55434/party_twin node scripts/database/prisma.mjs migrate deploy >/dev/null
PI_TWIN_CPUS=4 PI_TWIN_DB_CPUS=4 "${compose[@]}" up -d server >/dev/null
until curl -s -o /dev/null http://127.0.0.1:4193/; do sleep 1; done
sleep 5 # the map borders are prepared after start
docker update --cpus "$PI_TWIN_CPUS" "$("${compose[@]}" ps -q server)" >/dev/null
docker update --cpus "$PI_TWIN_DB_CPUS" "$("${compose[@]}" ps -q db)" >/dev/null
echo "Pi twin at http://127.0.0.1:4193 (server cpus $PI_TWIN_CPUS, database cpus $PI_TWIN_DB_CPUS). Stop: docker compose -f infra/pi-twin/compose.yaml down -v"
