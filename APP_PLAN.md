# Party Game Builder — product plan

The decisions that still hold, and what comes next. What is built and how to use it is in [docs/guides/using-the-app.md](docs/guides/using-the-app.md); the redesign being built now is in [docs/design/redesign/](docs/design/redesign/), with its open points in [OPEN_POINTS.md](docs/design/redesign/OPEN_POINTS.md). The plan's earlier history (research, build phases, the owner queues of November 2026) is in git.

Cut down on 11 December 2026.

## 1. The product

A browser app for making and hosting your own pub quizzes and party games. A laptop or TV shows the game; players join on their phones with a room code or QR code, without installing anything. A game mixes private quiz answers, team and individual play, challenges the host judges, writing and drawing that players vote on, minigames and duels, routes the party chooses, cutscenes, pictures, video and music, and house rules.

- Twenty players is the baseline. There is no player cap in the game logic; real capacity depends on the hardware and is measured, never promised.
- Hosts and players only need a browser. Players never need an account.
- Content is original: other party games are inspiration for mechanics, never for their names, art, branding or code.

## 2. Owner decisions that hold

### Games and the editors

- A game is a flow of scenes and route choices. Branches are explicit: moving, disabling or deleting a scene never silently reconnects or drops a route. Branches may rejoin; a rejoin continues after the one chosen route.
- Settings follow game default → scene override → what the host may change live. The editor shows only what applies.
- Two views edit one draft: the Flow map (the whole game) and the Scene editor (one scene, with shared-screen and phone previews). Card positions never change the play order; connections do.
- Drafts save automatically; publishing makes a fixed, numbered version, and rooms always play a published version (or a rehearsal of the draft). Save points can bring a draft back.
- Custom mechanics are combinations of supported, typed building blocks. Authors never run their own code, on the server or on phones.
- Every feature authors can use is in the AI instructions and the text import ([importing games](docs/guides/importing-games.md)).
- Phone previews use real phone models at their real proportions (picker on every preview).

### Flow editor connections

- Drag from an output handle to a compatible input; valid targets light up and the line snaps to the nearest valid handle within a screen-pixel radius. Invalid targets show why; nothing connects to an invalid point.
- Dropping on empty space or pressing Escape changes nothing. Reconnecting keeps the old connection until the new one is valid. Every change can be undone.
- A route choice's outputs keep their own ids and labels; snapping never swaps routes.
- Connecting also works without dragging (keyboard and tap-to-connect). The server validates the graph again when saving.

### Rooms and phones

- The server is the authority: stages, deadlines, eligibility, teams, judging and scores. Phones and the host browser only ask; they never decide points.
- Correct answers, unrevealed entries and private prompts never reach a device that may not see them, not even hidden in its data.
- A phone shows *Saved* only after the server has stored the action. A retry never counts twice.
- After a server restart, rooms come back paused and the host resumes; confirmed answers and points are kept.
- Refreshing, locking the phone or a dropped connection keeps the player's identity, team, points and answers. A name alone never proves who you are.
- Taking a seat on another phone: only seats without a connected phone; whether the host must approve is a room setting, off by default (friends).
- Late joiners start at zero and play from the next scene they can join; no points after the fact unless the host gives them.
- Three set-ups work: one screen, a separate TV with private host controls, and a host phone. Only the shared screen plays the game's sound.
- Calm screens: the shared screen and phones show only what the moment needs.
- The editor sets a game's starting room settings; the host can still change them in the room. Only the round-closing rule locks once the game starts.
- Back to lobby gives the room a new code; the old room's scores stay history and are never rewritten.

### Scoring and teams

- Points are whole numbers by default; amounts that must be split use exact fixed-point arithmetic (thousandths), never floating point. Totals always follow from the recorded history.
- Awards, transfers, derived standings and corrections are different things. A correction is a new record pointing at what it corrects; nothing is rewritten.
- Speed bonuses are opt-in per round, with a note that connection quality affects them. Client clocks are never proof of being on time; the server's receipt time is.
- Teams: game default plus per-scene override; made at random, by the host, by the players or by skill; the host always confirms. Team score rules when teams are made again: keep, fresh, from members, redistribute, or manual. Earlier results keep their line-ups.
- Each team has its own colour; two teams never share one.

### Route choices (defaults the owner chose, 12 November 2026)

- The whole party follows one route; decided by players, captains or the host, and the host can always decide.
- A decided route is final, also after a restart. A tie outside the default route is settled by a recorded random pick among the tied routes.
- A team whose captain is absent when voting opens gets no vote.
- A game where a writing round is voted on in only some routes cannot be saved.

### Looks, languages and media

- The editors and admin use the app's own neutral design; host controls, the lobby and room settings use app colours too. The shared screen and phones wear the game's look.
- Built-in styles never change: changing one makes a style of your own.
- Every app text lives in [texts.json](apps/web/src/i18n/texts.json); every app language is also a game language (owner, 11 December 2026). Phones load English plus the chosen language only.
- A game's author picks its language(s); with several, each player chooses on their phone.
- Media lives in the app's own library on disk, never in the database. YouTube plays in YouTube's own visible player. Spotify is ruled out (its developer terms forbid games and quizzes). Default music is free CC0 / CC BY music with credits.

- After a game, everyone who played (and the host, also later from My games → Played games) gets its **gallery**: every upload, drawing, written answer, player picture, team sound and room-chat photo with who made it (names also from anonymous rounds), the results, a download per file and *Download all* as one ZIP (owner, 20 December 2026). Room-chat photos are kept with the room's files for it; team and private chat never are.

### People, roles and admin

- The owner adds people in Admin → People; each gets a personal sign-in link (no passwords). Editors see their own games and games shared with them; the owner sees every game.
- Roles with permissions the owner picks (Admin → Roles).
- Admin is owner only: people, roles, feedback, device logs, live rooms, storage, health, chips, join screen, GIF keys.
- Players see a plain message when something fails; the details go to the owner only (device logs, sent automatically, kept 7 days as proposed).

### Arcade and side games

- Anyone can open an arcade lobby to play minigames and duels outside a hosted game; the lobby's leader runs it.
- Side games on the phone while waiting (slot machine, blackjack, packs, roulette); one European roulette is used everywhere.
- Games always played alone (Undercover, Draw the Graph, Heads or Tails, Roulette) offer only *Alone*; in team play the captain submits for the team.

## 3. Engineering rules

The working rules are in [AGENTS.md](AGENTS.md); these are the product-level ones behind them.

- TypeScript everywhere: React and Vite in the browser, Node, Fastify and Socket.IO on the server, shared zod schemas in `packages/contracts`. One public origin over HTTPS/WSS.
- PostgreSQL with code-first Prisma and reviewed migrations; never an untracked schema push or a reset of a persistent database, never a migration during a live game. An applied migration is never edited; a new one corrects it.
- Each command carries an id; accepted actions, their results, audit records and outgoing notifications commit in one transaction (transactional outbox). Socket.IO delivery alone guarantees nothing: snapshots, receipts and resync cover the gaps.
- Bound everything: payloads, rates, queues, retries, pools, uploads. Heavy work stays off the live game path. Database durability is never turned off for speed.
- Diagnostics never block a game. Logs never hold credentials, answers or typed text.
- Uploads are checked by content, size-limited and private until revealed.
- Accessibility: WCAG 2.2 AA for ordinary screens; keyboard and non-drag alternatives in the editors; reduced motion respected.
- Every feature comes with tests for its permissions, state and score invariants and recovery. Browser emulation does not replace checks on real phones.

## 4. Hosting

- Target: a Raspberry Pi 4 with 8 GB (or a NUC) on 64-bit Linux, at home, under the owner's domain `dinnyvanhuizen.com`, with HTTPS and a stable address. PostgreSQL stays private on that machine; media on its SSD; backups off the device. See [Raspberry Pi notes](docs/deployment/raspberry-pi.md).
- Players may be on any Wi-Fi or mobile data. Until the home server runs, testing uses the temporary Cloudflare link ([running guide](docs/guides/running.md)).
- Capacity is measured, not assumed: the Mac passed 10 rooms × 20 phones ([load test](docs/testing/load-test.md)); the Pi has not been measured.

## 5. What's next

In this order unless the owner changes it:

1. **The redesign**, step by step as in [BUILD_PLAN.md](docs/design/redesign/BUILD_PLAN.md): minigames (step 5), the mixer (6.5, 7.8), arcade (8), admin and patch notes (9). Then the language pass.
2. **Translating a whole game** with a translation service (in planning; the owner chooses the service).
3. **Home server**: the Pi set-up with the domain, HTTPS, backups and a restore drill; measure capacity on the Pi.
4. **Creator sign-in with Google** (no passwords stored) and invites by e-mail or invite link; only invited people make games. Production sign-in stays fail-closed.
5. **Collaborators**: a view-only role and e-mail invites (live editing and sharing are built).
6. **Checks on real devices**: the open list in [OPEN_POINTS.md](docs/design/redesign/OPEN_POINTS.md#5-checks-on-real-devices-and-loose-ends-from-before-the-redesign).

Wishes kept for later: players uploading their own reactions; simulated players in rehearsal; a show-host character (a puppet or mascot with poses, captions and voice clips, always skippable and never blocking the game); precision and rhythm games, and drawing together on one canvas, only after their own prototype.

## 6. Known limits

- *Most reactions* in the awards counts only since the last server start.
- A screen that connects in the middle of a Pass the pencil turn sees that turn's earlier strokes only once the turn is saved.
- When two people edit the very same field at the same moment, the later save wins.
- Behind the Cloudflare tunnel or one home router every player shares one address for rate limits; set `TRUST_CLOUDFLARE_LOCAL` with a local tunnel ([Pi notes](docs/deployment/raspberry-pi.md)).
- Startup recovery assumes one backend; several backends would need room ownership first.
