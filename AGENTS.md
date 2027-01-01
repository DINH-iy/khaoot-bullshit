# Project conventions

## Scope and structure

- Read APP_PLAN.md for product decisions and [docs/guides/using-the-app.md](docs/guides/using-the-app.md) for what is actually implemented; keep that guide up to date when a feature changes. README.md only describes the project: keep it short. Do not report planned capabilities as working features.
- Keep browser presentation in apps/web, authoritative logic in apps/server, and public runtime schemas/types in packages/contracts. Do not ship secrets, unrevealed answers, or privileged server implementation in browser bundles.
- Use feature/responsibility folders as modules grow. Keep entry points small and separate auth, room/game logic, scoring, persistence, and diagnostics. Avoid single giant files and generic dumping-ground utility modules; do not add empty speculative folders or unnecessary abstractions.
- Every text on the app's own screens lives in one file, [apps/web/src/i18n/texts.json](apps/web/src/i18n/texts.json): one key per text (`<group>.<key>`, sorted), each language's version under it, English required. Code reads it with `useTexts('group')` or `translate('group', key)`; keys are typed from the JSON, so a misspelt key fails `npm run check`. Its `languages` list is the only list of app languages; a text without its version shows English, and `npm run texts:missing [language]` lists what still needs translating. Every app language is also a game language (owner's decision): a new one also goes into `GAME_LANGUAGES`, the hangman, undercover and relay-drawing word lists and the editor's problem messages; apps/web/test/i18n/languages.test.ts names what is missing. The browser build splits the file per language (apps/web/tooling/split-texts.ts): phones load English plus the chosen language only.
- Group tests by the feature they verify. Keep detailed architecture/deployment documents in docs/ and deployment assets in infra/ when needed. Root documents are README.md, APP_PLAN.md, and this file, alongside root tooling configuration.

## Reliability and home hosting

- Target a Raspberry Pi 4 with 8 GB RAM or a NUC, with 64-bit Linux. Verify ARM64 dependencies and measure actual hardware before claiming capacity.
- Use code-first Prisma definitions and version-controlled migrations for PostgreSQL. Review generated operations and test clean installs/upgrades; no untracked schema pushes or destructive resets on persistent databases. Pin the Prisma version and use its matching commands.
- PostgreSQL is the selected database and the durable record of every room. The server is a room's only writer, so it may keep a room's live state in memory for speed: reads come from memory, refreshed after every saved command, and the database stays the source after a restart.
- Players' answers may be confirmed before they are saved: they are written to the database in the background, in batches, within about one second. Everything else (host commands, scores, closing and revealing a round) is saved before it is confirmed, and first waits for the answers still in memory. A planned stop (an update, a restart) writes everything in memory before the server stops; only an unplanned stop (a crash, a power cut) may lose that last second of answers (owner, 1 Jan 2027).
- Preserve transactional command deduplication, score history, and explicit recovery.
- Use bounded pools, queues, retries, telemetry, logs, and media preloading. Keep heavy processing off the live game path. Never turn off the database's own durability (fsync, synchronous_commit) for speed.
- Keep credentials, .env files, runtime data, media uploads, database volumes, logs, and generated builds out of tracked source.

## Design review

- Before implementing a new screen or minigame, read [docs/design/style.md](docs/design/style.md) and review the planned states against its visual standards. Apply the same rules to affected states when changing an existing screen.

- The redesign is planned in [docs/design/redesign/](docs/design/redesign/): follow [BUILD_PLAN.md](docs/design/redesign/BUILD_PLAN.md) step by step, with the rules in [DESIGN.md](docs/design/redesign/DESIGN.md) and the new features in [FEATURES.md](docs/design/redesign/FEATURES.md). The boards of the steps still to build are in the repo as a screenshot and its source ([BOARDS.md](docs/design/redesign/BOARDS.md)); those of finished pages are in git under the tag `redesign-boards`. Build to match them exactly and check each screen with `npm run design:compare` (see “Match the board” in BUILD_PLAN.md). Where a screen is left different from its board on purpose, write it with the reason in [DIFFERENCES.md](docs/design/redesign/DIFFERENCES.md). The live canvas is “Party game redesign” (https://claude.ai/artifact/2TCKpVVQTisGX2jFagATCk). Existing games and styles must never break.

- Every phone preview must show the shared **Phone model** picker and preserve the selected model’s native logical dimensions and aspect ratio. Scale the full phone uniformly to fit, including on small screens. Follow [Phone previews (required)](docs/design/style.md#phone-previews-required).

## Verification

- For code/dependency changes, run npm run check and relevant targeted checks. Add meaningful tests for permissions, transactions, state/scoring invariants, and recovery; avoid tests that merely mirror an implementation.
- For documentation-only changes, check links/consistency and git diff --check; do not run unrelated full test suites.
- When a feature authors can use is added or changed (a scene type, setting, look option, award, wheel option…), update the AI instructions (the marked section of docs/guides/importing-games.md, copied by the app's "Copy instructions for an AI"), the text import and its example. apps/server/test/authoring/ai-instructions.test.ts fails and names what the instructions do not mention yet.
- Keep production sign-in fail-closed. No implicit development bypass in production paths.
- Distinguish local checks from actual-device load tests, provider integration tests, and deployments. Report remaining verification limits clearly.

## Dependency discipline

- Prefer browser/Node APIs and existing dependencies for straightforward work. Avoid unnecessary wrappers, large convenience packages and duplicative libraries. Review the purpose, maintenance, transitive dependencies and security advisories before adding a runtime package.
- Keep tests/tooling in development dependencies; keep the lockfile and CI audit current. Prefer small dependency-free packages for isolated algorithms where sensible. Do not replace vetted authentication/cryptography, database or networking foundations with improvised security-sensitive implementations merely to reduce package counts.
