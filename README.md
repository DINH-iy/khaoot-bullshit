# Party game builder

A self-hosted party game for a room full of people. A host runs the game on a shared screen (a TV or laptop) and everyone plays on their own phone in the browser, with nothing to install. Games are made in a built-in editor: quizzes, votes, drawing and photo rounds, teams, minigames, duels and branching routes, each with its own look, music and texts in several languages.

It is built to run at home on a Raspberry Pi 4 (8 GB) or a small PC, with one PostgreSQL database.

## What it does

- **Hosting:** open a room from the host menu; players join with a code or QR. The host controls the game from any screen, with undo, pause, timers, scores and moderation. A test bench shows virtual phones next to the host screen.
- **Playing:** rounds on the phones (choices, typing, ordering, numbers, uploads, drawing), votes, teams with captains, party choices that send the game down different routes, wheels of fortune and an awards show at the end.
- **Minigames and duels:** about twenty, from Tap race and Cut the Line to Galgje, Undercover, Brick Rally and 8-ball pool. Two players can duel while the rest bet on the winner.
- **Between rounds:** side games on the phones (slots, blackjack, roulette, packs) with play chips, challenges between players, chat, reactions and a soundboard.
- **Making games:** an editor with a map of the game (Flow), a slide-by-slide Scene editor and Look & feel. It supports several authors at once, versions, a media library with music mixing, translations, and import and export as text (also written by an AI assistant).
- **Arcade:** minigames with friends without a host or a game.
- **Admin:** people with personal keys and roles, groups and leaderboards, feedback reports, device logs, live rooms, storage and health.

How to use all of it: [Using the app](docs/guides/using-the-app.md).

## Quick start

Needs Node.js 24 (`nvm use`), npm 11 and Docker Desktop.

```sh
npm ci
npm run db:env && npm run db:up && npm run db:migrate:deploy
npm run host          # builds, starts and opens the host menu as the owner
```

For phones on other networks, `npm run network:public` opens a temporary public link. Starting, checking (`npm run status`) and stopping (`npm run stop`) are explained in [Running the party game](docs/guides/running.md).

## Development

```sh
npm run dev           # web on :5173, API on :3001
npm run check         # types, tests and production builds
npm run test:e2e      # browser tests (after npm run build)
npm run texts:missing # app texts that still need translating
```

| Folder | What is in it |
| --- | --- |
| `apps/web` | The React/Vite browser app: phones, host, shared screen, editor and admin. Presentation only. |
| `apps/server` | The Fastify and Socket.IO server: rooms, game rules, scoring, permissions and storage. |
| `packages/contracts` | Shared schemas and types. No secrets and no answers. |
| `apps/server/database` | Prisma schema and migrations. |
| `docs/` | Guides, architecture, the design rules and the redesign. |
| `scripts/` | Database, hosting, network, design-check and media scripts. |

## Documentation

- [AGENTS.md](AGENTS.md): how work on this project is done.
- [APP_PLAN.md](APP_PLAN.md): product decisions and what comes next.
- [Using the app](docs/guides/using-the-app.md) · [Running it](docs/guides/running.md) · [Making a game from text](docs/guides/importing-games.md)
- Architecture: [database](docs/architecture/database.md) · [game commands](docs/architecture/game-commands.md) · [home server](docs/deployment/raspberry-pi.md) · [load test](docs/testing/load-test.md)
- Design: [style rules](docs/design/style.md) · [the redesign](docs/design/redesign/BUILD_PLAN.md) and its [open points](docs/design/redesign/OPEN_POINTS.md)
- Product: [game catalog](docs/product/game-catalog.md) · [minigame playtest](docs/product/minigame-playtest.md) · [graph data sources](docs/product/graph-data-sources.md)

## Credits

Icons are copied paths from [Lucide](https://lucide.dev) 0.469.0 (ISC licence), in `apps/web/src/presentation/icons.tsx`. Route arrows and shape marks use a few icons from [Font Awesome Free](https://fontawesome.com) (Fonticons, Inc.), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), in `apps/web/src/presentation/mark-icons.tsx`. The pool sounds are CC0 recordings from Freesound (see `apps/web/src/head-to-head/eight-ball/audio/`). The optional standard songs are by Kevin MacLeod (CC BY 4.0) and Gichco (public domain).
