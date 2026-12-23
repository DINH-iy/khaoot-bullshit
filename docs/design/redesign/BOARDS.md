# Redesign boards

The boards of the steps still to build, as a screenshot (1×, the board’s real size) and its source. The boards of finished pages (00–34 and 36–40) were removed on 22 December 2026, once they were built; they are all in git under the tag `redesign-boards` (for example `git show redesign-boards:docs/design/redesign/boards/04-look-feel/LookDesktop.jpg > LookDesktop.jpg`, or `git checkout redesign-boards -- docs/design/redesign/boards/04-look-feel`).
Folders follow the screen map numbers. Sources are in `canvas-src/` (`<Board>.dc.html`; most boards import a shared component file from the same folder).

Match these when building a screen: see “Match the board” in BUILD_PLAN.md and `npm run design:compare`.

## Screen map

| Board | Size | Image | Source |
|---|---|---|---|
| Screen map — everything in the app today | 1680×1560 | [Main.jpg](boards/screen-map/Main.jpg) | [Main.dc.html](canvas-src/Main.dc.html) |

## 35 New minigames

| Board | Size | Image | Source |
|---|---|---|---|
| All 33 new minigame ideas: rules, modes, editor settings, notes | 1880×3960 | [NM_catalog.jpg](boards/35-new-minigames/NM_catalog.jpg) | [NM_catalog.dc.html](canvas-src/NM_catalog.dc.html) |
| New minigames 01–03 · phone + shared screen | 5930×880 | [NM_row01.jpg](boards/35-new-minigames/NM_row01.jpg) | [NM_row01.dc.html](canvas-src/NM_row01.dc.html) |
| New minigames 04–06 · phone + shared screen | 6360×880 | [NM_row02.jpg](boards/35-new-minigames/NM_row02.jpg) | [NM_row02.dc.html](canvas-src/NM_row02.dc.html) |
| New minigames 07–09 · phone + shared screen | 5930×880 | [NM_row03.jpg](boards/35-new-minigames/NM_row03.jpg) | [NM_row03.dc.html](canvas-src/NM_row03.dc.html) |
| New minigames 10–12 · phone + shared screen | 5930×880 | [NM_row04.jpg](boards/35-new-minigames/NM_row04.jpg) | [NM_row04.dc.html](canvas-src/NM_row04.dc.html) |
| New minigames 13–15 · phone + shared screen | 5930×880 | [NM_row05.jpg](boards/35-new-minigames/NM_row05.jpg) | [NM_row05.dc.html](canvas-src/NM_row05.dc.html) |
| New minigames 16–18 · phone + shared screen | 5930×880 | [NM_row06.jpg](boards/35-new-minigames/NM_row06.jpg) | [NM_row06.dc.html](canvas-src/NM_row06.dc.html) |
| New minigames 19–21 · phone + shared screen | 5930×880 | [NM_row07.jpg](boards/35-new-minigames/NM_row07.jpg) | [NM_row07.dc.html](canvas-src/NM_row07.dc.html) |
| New minigames 22–24 · phone + shared screen | 5930×880 | [NM_row08.jpg](boards/35-new-minigames/NM_row08.jpg) | [NM_row08.dc.html](canvas-src/NM_row08.dc.html) |
| New minigames 25–27 · phone + shared screen | 5930×880 | [NM_row09.jpg](boards/35-new-minigames/NM_row09.jpg) | [NM_row09.dc.html](canvas-src/NM_row09.dc.html) |
| New minigames 28–30 · phone + shared screen | 4450×880 | [NM_row10.jpg](boards/35-new-minigames/NM_row10.jpg) | [NM_row10.dc.html](canvas-src/NM_row10.dc.html) |
| New minigames 31–33 · phone + shared screen | 6384×880 | [NM_row11.jpg](boards/35-new-minigames/NM_row11.jpg) | [NM_row11.dc.html](canvas-src/NM_row11.dc.html) |

## Canvas part 2: “Party game redesign 2”

A canvas holds at most 40 pages, so page 41 and later live in a second canvas: https://claude.ai/artifact/FkkMXLUrgW4vRsf32Hv511 (its index is `canvas-src/canvas-part2.json`). Same rules, tokens and components.

## 41 Showing off

| Board | Size | Image | Source |
|---|---|---|---|
| Showing off what players made: pictures, drawings, videos · one by one, all at once, voting, the gallery | 5880×2788 | [SO_board.jpg](boards/41-showing-off/SO_board.jpg) | [SO_board.dc.html](canvas-src/SO_board.dc.html) (views in [Showcase.dc.html](canvas-src/Showcase.dc.html)) |

Every screen at its real size, for `npm run design:compare -- 41-showing-off/<view> "<url>"` (the gallery views are 1440×900: the board's frame is cut off 34 px lower down):

- [01-shared-screen-a-picture-one-by-one-reactions-float-up](boards/41-showing-off/views/01-shared-screen-a-picture-one-by-one-reactions-float-up.jpg) · 1440×810
- [02-shared-screen-a-drawing-one-by-one](boards/41-showing-off/views/02-shared-screen-a-drawing-one-by-one.jpg) · 1440×810
- [03-shared-screen-a-video-plays](boards/41-showing-off/views/03-shared-screen-a-video-plays.jpg) · 1440×810
- [04-shared-screen-a-video-won-t-load-it-skips-by-itself](boards/41-showing-off/views/04-shared-screen-a-video-won-t-load-it-skips-by-itself.jpg) · 1440×810
- [05-shared-screen-all-at-once-the-wall-with-places](boards/41-showing-off/views/05-shared-screen-all-at-once-the-wall-with-places.jpg) · 1440×810
- [06-shared-screen-vote-numbered-no-names](boards/41-showing-off/views/06-shared-screen-vote-numbered-no-names.jpg) · 1440×810
- [07-shared-screen-the-vote-s-winner](boards/41-showing-off/views/07-shared-screen-the-vote-s-winner.jpg) · 1440×810
- [08-phone-yours-is-on-screen](boards/41-showing-off/views/08-phone-yours-is-on-screen.jpg) · 390×844
- [09-phone-someone-else-s-is-on-react](boards/41-showing-off/views/09-phone-someone-else-s-is-on-react.jpg) · 390×844
- [10-phone-vote-on-pictures](boards/41-showing-off/views/10-phone-vote-on-pictures.jpg) · 390×844
- [11-gallery-page-everything-players-made-download-all](boards/41-showing-off/views/11-gallery-page-everything-players-made-download-all.jpg) · 1440×900
- [12-gallery-page-one-picture-opened](boards/41-showing-off/views/12-gallery-page-one-picture-opened.jpg) · 1440×900
- [13-phone-gallery](boards/41-showing-off/views/13-phone-gallery.jpg) · 390×844

## 42 Where in the world

| Board | Size | Picture | Source |
|---|---|---|---|
| The globe: spin it, flat map, curved flight paths, a city or country as the answer | 4400×3584 | [GG_board.jpg](boards/42-where-in-the-world/GG_board.jpg) | [GG_board.dc.html](canvas-src/GG_board.dc.html) (views in [GeoGlobe.dc.html](canvas-src/GeoGlobe.dc.html)) |
| First flat version (the editor on it is replaced by page 46) | 4400×1862 | [GEO_board.jpg](boards/42-where-in-the-world/GEO_board.jpg) | [GEO_board.dc.html](canvas-src/GEO_board.dc.html) (views in [Geo.dc.html](canvas-src/Geo.dc.html)) |

## 43 Where in the world · places

| Board | Size | Picture | Source |
|---|---|---|---|
| Where the places come from: by hand, packs, surprise, players’ photos (its editor look is replaced by page 46, board 5) | 4400×3928 | [WP_board.jpg](boards/43-map-places/WP_board.jpg) | [WP_board.dc.html](canvas-src/WP_board.dc.html) (views in [WP.dc.html](canvas-src/WP.dc.html)) |

Every screen at its real size, for `npm run design:compare -- 43-map-places/<view> "<url>"`:

- [01-from-a-pack-8-places-drawn-keep-or-draw-again-per-round](boards/43-map-places/views/01-from-a-pack-8-places-drawn-keep-or-draw-again-per-round.jpg) · 1440×900
- [02-choose-a-pack](boards/43-map-places/views/02-choose-a-pack.jpg) · 1440×900
- [03-drawn-live-in-the-room-new-places-every-room](boards/43-map-places/views/03-drawn-live-in-the-room-new-places-every-room.jpg) · 1440×900
- [04-where-then-how-many-a-second-question-with-real-data](boards/43-map-places/views/04-where-then-how-many-a-second-question-with-real-data.jpg) · 1440×900
- [05-surprise-me-a-real-photo-near-each-place-with-its-credit](boards/43-map-places/views/05-surprise-me-a-real-photo-near-each-place-with-its-credit.jpg) · 1440×900
- [06-players-photos-the-place-comes-from-the-photo](boards/43-map-places/views/06-players-photos-the-place-comes-from-the-photo.jpg) · 1440×900
- [07-a-photo-without-a-location-the-host-drops-the-pin](boards/43-map-places/views/07-a-photo-without-a-location-the-host-drops-the-pin.jpg) · 1440×900
- [08-map-tab-what-players-see-full-coastlines-fog-of-war-blind](boards/43-map-places/views/08-map-tab-what-players-see-full-coastlines-fog-of-war-blind.jpg) · 1440×900
- [09-phone-editor-the-places](boards/43-map-places/views/09-phone-editor-the-places.jpg) · 390×844
- [10-host-room-next-place-when-drawn-live](boards/43-map-places/views/10-host-room-next-place-when-drawn-live.jpg) · 420×430

## 44 Map games

| Board | Size | Picture | Source |
|---|---|---|---|
| The other map games, map visibility and fog, Territory with battles (12 numbered boards) | 4830×8450 | [GM_board.jpg](boards/44-map-games/GM_board.jpg) | [GM_board.dc.html](canvas-src/GM_board.dc.html) (views in [GeoGames.dc.html](canvas-src/GeoGames.dc.html)) |

Every screen at its real size, for `npm run design:compare -- 44-map-games/<view> "<url>"`:

- [01-flag-shared-screen-the-flag](boards/44-map-games/views/01-flag-shared-screen-the-flag.jpg) · 1440×810
- [02-flag-phone-tap-a-country-live-tap-to-change](boards/44-map-games/views/02-flag-phone-tap-a-country-live-tap-to-change.jpg) · 390×844
- [03-flag-reveal-the-right-country-everyone-s-picks](boards/44-map-games/views/03-flag-reveal-the-right-country-everyone-s-picks.jpg) · 1440×810
- [04-shape-same-game-with-the-country-s-outline](boards/44-map-games/views/04-shape-same-game-with-the-country-s-outline.jpg) · 1416×810
- [05-compass-shared-screen-from-city-a-to-city-b](boards/44-map-games/views/05-compass-shared-screen-from-city-a-to-city-b.jpg) · 1440×810
- [06-compass-phone-drag-an-arrow-km-and-direction](boards/44-map-games/views/06-compass-phone-drag-an-arrow-km-and-direction.jpg) · 390×844
- [07-compass-reveal-every-arrow-against-the-real-one](boards/44-map-games/views/07-compass-reveal-every-arrow-against-the-real-one.jpg) · 1440×810
- [08-neighbours-phone-tap-every-neighbour](boards/44-map-games/views/08-neighbours-phone-tap-every-neighbour.jpg) · 390×844
- [09-neighbours-reveal](boards/44-map-games/views/09-neighbours-reveal.jpg) · 1440×810
- [10-hot-cold-phone-warmer-colder](boards/44-map-games/views/10-hot-cold-phone-warmer-colder.jpg) · 390×844
- [11-hot-cold-shared-screen](boards/44-map-games/views/11-hot-cold-shared-screen.jpg) · 1440×810
- [12-paint-it-phone-paint-the-area](boards/44-map-games/views/12-paint-it-phone-paint-the-area.jpg) · 390×844
- [13-paint-it-reveal-how-much-was-right](boards/44-map-games/views/13-paint-it-reveal-how-much-was-right.jpg) · 1440×810
- [14-territory-1-the-best-team-picks-a-country](boards/44-map-games/views/14-territory-1-the-best-team-picks-a-country.jpg) · 390×844
- [15-territory-2-a-free-country-is-theirs-at-once](boards/44-map-games/views/15-territory-2-a-free-country-is-theirs-at-once.jpg) · 1440×810
- [16-territory-3-someone-s-country-a-battle](boards/44-map-games/views/16-territory-3-someone-s-country-a-battle.jpg) · 1440×810
- [17-the-defenders-phones](boards/44-map-games/views/17-the-defenders-phones.jpg) · 390×844
- [18-question-1-a-choice](boards/44-map-games/views/18-question-1-a-choice.jpg) · 390×844
- [19-both-right-or-both-wrong-the-next-question](boards/44-map-games/views/19-both-right-or-both-wrong-the-next-question.jpg) · 1440×810
- [20-question-2-a-number](boards/44-map-games/views/20-question-2-a-number.jpg) · 390×844
- [21-the-shared-screen-meanwhile](boards/44-map-games/views/21-the-shared-screen-meanwhile.jpg) · 1440×810
- [22-or-on-the-map](boards/44-map-games/views/22-or-on-the-map.jpg) · 390×844
- [23-the-closest-team-takes-it](boards/44-map-games/views/23-the-closest-team-takes-it.jpg) · 1440×810
- [24-the-other-teams-phones](boards/44-map-games/views/24-the-other-teams-phones.jpg) · 390×844
- [25-the-end-most-countries-wins](boards/44-map-games/views/25-the-end-most-countries-wins.jpg) · 1440×810
- [26-map-full](boards/44-map-games/views/26-map-full.jpg) · 390×844
- [27-map-coastlines-only](boards/44-map-games/views/27-map-coastlines-only.jpg) · 390×844
- [28-map-fog-of-war-taps-clear-it](boards/44-map-games/views/28-map-fog-of-war-taps-clear-it.jpg) · 390×844
- [29-map-blind-grid-and-north](boards/44-map-games/views/29-map-blind-grid-and-north.jpg) · 390×844
- [30-fog-of-war-the-fog-lifts-from-the-answer](boards/44-map-games/views/30-fog-of-war-the-fog-lifts-from-the-answer.jpg) · 1440×810
- [31-where-how-many-step-2-on-the-phone](boards/44-map-games/views/31-where-how-many-step-2-on-the-phone.jpg) · 390×734
- [32-where-how-many-reveal-map-and-number](boards/44-map-games/views/32-where-how-many-reveal-map-and-number.jpg) · 1440×734

## 45 Street view round

| Board | Size | Picture | Source |
|---|---|---|---|
| Street view as the clue | 3780×880 | [SV_board.jpg](boards/45-street-view/SV_board.jpg) | [SV_board.dc.html](canvas-src/SV_board.dc.html) (views in [GeoGames.dc.html](canvas-src/GeoGames.dc.html)) |

Every screen at its real size, for `npm run design:compare -- 45-street-view/<view> "<url>"`:

- [01-shared-screen-everyone-looks-around-on-their-own-phone](boards/45-street-view/views/01-shared-screen-everyone-looks-around-on-their-own-phone.jpg) · 1440×810
- [02-shared-screen-only-the-host-looks-around-drag-walks](boards/45-street-view/views/02-shared-screen-only-the-host-looks-around-drag-walks.jpg) · 1440×810
- [03-phone-look-around](boards/45-street-view/views/03-phone-look-around.jpg) · 390×844
- [04-phone-map-the-street-stays-small-in-the-corner](boards/45-street-view/views/04-phone-map-the-street-stays-small-in-the-corner.jpg) · 390×844

## 46 Editor · map games

| Board | Size | Picture | Source |
|---|---|---|---|
| Map games in the editor as it is now: scene, steps, reveal, places, Configure minigame, Points, Territory, battle questions | 2920×7370 | [ED_board.jpg](boards/46-editor-map-games/ED_board.jpg) | [ED_board.dc.html](canvas-src/ED_board.dc.html) (views in [MapEd.dc.html](canvas-src/MapEd.dc.html)) |

Every screen at its real size, for `npm run design:compare -- 46-editor-map-games/<view> "<url>"`:

- [01-add-scene-games-minigame-a-new-maps-group](boards/46-editor-map-games/views/01-add-scene-games-minigame-a-new-maps-group.jpg) · 1440×900
- [02-the-scene-steps-before-and-after-the-game-tab-place-1-of-8](boards/46-editor-map-games/views/02-the-scene-steps-before-and-after-the-game-tab-place-1-of-8.jpg) · 1440×900
- [03-reveal-the-globe-s-own-reveal-settings](boards/46-editor-map-games/views/03-reveal-the-globe-s-own-reveal-settings.jpg) · 1440×900
- [04-steps-after-the-reveal-what-they-show-for-a-map-and-territor](boards/46-editor-map-games/views/04-steps-after-the-reveal-what-they-show-for-a-map-and-territor.jpg) · 1440×900
- [05-choose-places-opens-like-customize-course-does](boards/46-editor-map-games/views/05-choose-places-opens-like-customize-course-does.jpg) · 1440×900
- [06-configure-minigame-settings](boards/46-editor-map-games/views/06-configure-minigame-settings.jpg) · 1440×900
- [07-configure-minigame-map-new-how-far-a-tap-clears-the-fog-drag](boards/46-editor-map-games/views/07-configure-minigame-map-new-how-far-a-tap-clears-the-fog-drag.jpg) · 1440×900
- [08-configure-minigame-text-timing](boards/46-editor-map-games/views/08-configure-minigame-text-timing.jpg) · 1440×900
- [09-points-by-distance](boards/46-editor-map-games/views/09-points-by-distance.jpg) · 1440×900
- [10-change-game-the-maps-chip](boards/46-editor-map-games/views/10-change-game-the-maps-chip.jpg) · 1440×900
- [11-game-settings-teams-territory](boards/46-editor-map-games/views/11-game-settings-teams-territory.jpg) · 1440×900
- [12-territory-is-a-step-after-the-reveal](boards/46-editor-map-games/views/12-territory-is-a-step-after-the-reveal.jpg) · 1440×900
- [13-battle-questions-look-through-them-switch-one-off-add-your-o](boards/46-editor-map-games/views/13-battle-questions-look-through-them-switch-one-off-add-your-o.jpg) · 1440×900
- [14-game-tab-rules-of-the-other-eight-map-games](boards/46-editor-map-games/views/14-game-tab-rules-of-the-other-eight-map-games.jpg) · 2920×334
- [15-where-battle-questions-come-from](boards/46-editor-map-games/views/15-where-battle-questions-come-from.jpg) · 1440×900

## 47 Map colours

| Board | Size | Picture | Source |
|---|---|---|---|
| The map in every style, and Look › Map | 2920×3045 | [LK_board.jpg](boards/47-map-colours/LK_board.jpg) | [LK_board.dc.html](canvas-src/LK_board.dc.html) (views in [GeoGlobe.dc.html](canvas-src/GeoGlobe.dc.html)) |

Every screen at its real size, for `npm run design:compare -- 47-map-colours/<view> "<url>"`:

- [01-look-map-new-follows-the-style-by-itself-or-your-own-colours](boards/47-map-colours/views/01-look-map-new-follows-the-style-by-itself-or-your-own-colours.jpg) · 1440×900
- [02-clean-whose-flag](boards/47-map-colours/views/02-clean-whose-flag.jpg) · 700×394
- [03-mbo-utrecht-which-way](boards/47-map-colours/views/03-mbo-utrecht-which-way.jpg) · 700×394
- [04-clean-whose-flag-round-6-flags-0-14-which-country-has-this-f](boards/47-map-colours/views/04-clean-whose-flag-round-6-flags-0-14-which-country-has-this-f.jpg) · 1440×427
- [05-studio](boards/47-map-colours/views/05-studio.jpg) · 560×315
- [06-party](boards/47-map-colours/views/06-party.jpg) · 560×315
- [07-clean](boards/47-map-colours/views/07-clean.jpg) · 560×315
- [08-bright-playful](boards/47-map-colours/views/08-bright-playful.jpg) · 560×315
- [09-pub-quiz](boards/47-map-colours/views/09-pub-quiz.jpg) · 560×315
- [10-retro-arcade](boards/47-map-colours/views/10-retro-arcade.jpg) · 560×315
- [11-ascii-terminal](boards/47-map-colours/views/11-ascii-terminal.jpg) · 560×315
- [12-neon-night](boards/47-map-colours/views/12-neon-night.jpg) · 560×315
- [13-gala](boards/47-map-colours/views/13-gala.jpg) · 560×315
- [14-ocean](boards/47-map-colours/views/14-ocean.jpg) · 560×315
- [15-mars](boards/47-map-colours/views/15-mars.jpg) · 560×315
- [16-neptune](boards/47-map-colours/views/16-neptune.jpg) · 560×315
- [17-christmas](boards/47-map-colours/views/17-christmas.jpg) · 560×315
- [18-birthday](boards/47-map-colours/views/18-birthday.jpg) · 560×315
- [19-mbo-utrecht](boards/47-map-colours/views/19-mbo-utrecht.jpg) · 560×315
- [20-clean-fog-of-war](boards/47-map-colours/views/20-clean-fog-of-war.jpg) · 390×844
- [21-bright-playful-flags](boards/47-map-colours/views/21-bright-playful-flags.jpg) · 390×844
- [22-pub-quiz-hot-and-cold](boards/47-map-colours/views/22-pub-quiz-hot-and-cold.jpg) · 390×844
- [23-retro-arcade-neighbours](boards/47-map-colours/views/23-retro-arcade-neighbours.jpg) · 390×844
- [24-neon-night-which-way](boards/47-map-colours/views/24-neon-night-which-way.jpg) · 390×844
- [25-mbo-utrecht-paint-it](boards/47-map-colours/views/25-mbo-utrecht-paint-it.jpg) · 390×844

## 48 Map rounds · when things go differently

| Board | Size | Picture | Source |
|---|---|---|---|
| No pin, big groups, teams, loading problems, the host, the other teams in Territory, borders | 3400×6758 | [WD_board.jpg](boards/48-map-rounds-what-if/WD_board.jpg) | [WD_board.dc.html](canvas-src/WD_board.dc.html) (views in [GeoGames.dc.html](canvas-src/GeoGames.dc.html), [HostMap.dc.html](canvas-src/HostMap.dc.html)) |

Every screen at its real size, for `npm run design:compare -- 48-map-rounds-what-if/<view> "<url>"`:

- [01-five-seconds-left](boards/48-map-rounds-what-if/views/01-five-seconds-left.jpg) · 390×844
- [02-time-s-up-without-a-pin](boards/48-map-rounds-what-if/views/02-time-s-up-without-a-pin.jpg) · 390×844
- [03-joining-halfway](boards/48-map-rounds-what-if/views/03-joining-halfway.jpg) · 390×844
- [04-the-reveal-no-pin-no-line](boards/48-map-rounds-what-if/views/04-the-reveal-no-pin-no-line.jpg) · 1440×810
- [05-reveal-everyone](boards/48-map-rounds-what-if/views/05-reveal-everyone.jpg) · 1440×810
- [06-reveal-the-closest-circle-opens](boards/48-map-rounds-what-if/views/06-reveal-the-closest-circle-opens.jpg) · 1440×810
- [07-your-own-place-on-your-phone](boards/48-map-rounds-what-if/views/07-your-own-place-on-your-phone.jpg) · 390×844
- [08-your-team-s-pins](boards/48-map-rounds-what-if/views/08-your-team-s-pins.jpg) · 390×844
- [09-reveal-the-best-pin-of-each-team](boards/48-map-rounds-what-if/views/09-reveal-the-best-pin-of-each-team.jpg) · 1440×810
- [10-the-map-is-slow](boards/48-map-rounds-what-if/views/10-the-map-is-slow.jpg) · 390×844
- [11-street-view-fails](boards/48-map-rounds-what-if/views/11-street-view-fails.jpg) · 390×844
- [12-no-connection](boards/48-map-rounds-what-if/views/12-no-connection.jpg) · 390×844
- [13-during-a-place-swap-it-skip-it-or-look-ahead](boards/48-map-rounds-what-if/views/13-during-a-place-swap-it-skip-it-or-look-ahead.jpg) · 1440×900
- [14-street-view-fails-for-some-players](boards/48-map-rounds-what-if/views/14-street-view-fails-for-some-players.jpg) · 1440×900
- [15-while-another-team-picks](boards/48-map-rounds-what-if/views/15-while-another-team-picks.jpg) · 390×844
- [16-no-free-neighbour-left](boards/48-map-rounds-what-if/views/16-no-free-neighbour-left.jpg) · 390×844
- [17-no-land-left](boards/48-map-rounds-what-if/views/17-no-land-left.jpg) · 390×844
- [18-letters-as-well-as-colours](boards/48-map-rounds-what-if/views/18-letters-as-well-as-colours.jpg) · 1440×810
- [19-a-battle](boards/48-map-rounds-what-if/views/19-a-battle.jpg) · 1440×900
- [20-a-battle-p-friday-game-nightconnected-playing-room-kx7-q2mop](boards/48-map-rounds-what-if/views/20-a-battle-p-friday-game-nightconnected-playing-room-kx7-q2mop.jpg) · 1880×579
- [21-ukraine-kosovo-cyprus-georgia](boards/48-map-rounds-what-if/views/21-ukraine-kosovo-cyprus-georgia.jpg) · 792×446
- [22-israel-the-palestinian-territories-syria](boards/48-map-rounds-what-if/views/22-israel-the-palestinian-territories-syria.jpg) · 792×446
- [23-western-sahara](boards/48-map-rounds-what-if/views/23-western-sahara.jpg) · 792×446
- [24-taiwan](boards/48-map-rounds-what-if/views/24-taiwan.jpg) · 792×446

## 49 Arcade · map games

| Board | Size | Picture | Source |
|---|---|---|---|
| Map games without a host: lobby, a round, alone, Territory as one game, a duel, a laptop | 2970×5106 | [AR_board.jpg](boards/49-arcade-map-games/AR_board.jpg) | [AR_board.dc.html](canvas-src/AR_board.dc.html) (views in [ArcMap.dc.html](canvas-src/ArcMap.dc.html)) |

Every screen at its real size, for `npm run design:compare -- 49-arcade-map-games/<view> "<url>"`:

- [01-choose-a-game-maps](boards/49-arcade-map-games/views/01-choose-a-game-maps.jpg) · 390×844
- [02-the-leader-next-round](boards/49-arcade-map-games/views/02-the-leader-next-round.jpg) · 390×844
- [03-game-settings](boards/49-arcade-map-games/views/03-game-settings.jpg) · 390×844
- [04-everyone-else](boards/49-arcade-map-games/views/04-everyone-else.jpg) · 390×844
- [05-how-it-works](boards/49-arcade-map-games/views/05-how-it-works.jpg) · 390×844
- [06-first-the-photo-big](boards/49-arcade-map-games/views/06-first-the-photo-big.jpg) · 390×844
- [07-then-your-pin](boards/49-arcade-map-games/views/07-then-your-pin.jpg) · 390×844
- [08-waiting-for-the-others](boards/49-arcade-map-games/views/08-waiting-for-the-others.jpg) · 390×844
- [09-the-answer-flies-in-on-the-phone](boards/49-arcade-map-games/views/09-the-answer-flies-in-on-the-phone.jpg) · 390×844
- [10-the-leader-s-menu](boards/49-arcade-map-games/views/10-the-leader-s-menu.jpg) · 390×844
- [11-the-result-page](boards/49-arcade-map-games/views/11-the-result-page.jpg) · 390×844
- [12-arcade-today-s-five](boards/49-arcade-map-games/views/12-arcade-today-s-five.jpg) · 390×844
- [13-the-last-place](boards/49-arcade-map-games/views/13-the-last-place.jpg) · 390×844
- [14-your-day-against-everyone](boards/49-arcade-map-games/views/14-your-day-against-everyone.jpg) · 390×844
- [15-play-alone](boards/49-arcade-map-games/views/15-play-alone.jpg) · 390×844
- [16-lobby-what-a-turn-is](boards/49-arcade-map-games/views/16-lobby-what-a-turn-is.jpg) · 390×844
- [17-settings](boards/49-arcade-map-games/views/17-settings.jpg) · 390×844
- [18-a-turn-everyone-plays](boards/49-arcade-map-games/views/18-a-turn-everyone-plays.jpg) · 390×844
- [19-the-best-team-picks-taking-turns](boards/49-arcade-map-games/views/19-the-best-team-picks-taking-turns.jpg) · 390×844
- [20-a-battle](boards/49-arcade-map-games/views/20-a-battle.jpg) · 390×844
- [21-the-other-teams-guess](boards/49-arcade-map-games/views/21-the-other-teams-guess.jpg) · 390×844
- [22-the-end](boards/49-arcade-map-games/views/22-the-end.jpg) · 390×844
- [23-country-duel-first-to-3](boards/49-arcade-map-games/views/23-country-duel-first-to-3.jpg) · 390×844
- [24-everyone-else-voted-for-a-winner](boards/49-arcade-map-games/views/24-everyone-else-voted-for-a-winner.jpg) · 390×844
- [25-playing-on-a-laptop-the-photo-beside-the-map](boards/49-arcade-map-games/views/25-playing-on-a-laptop-the-photo-beside-the-map.jpg) · 1440×900

The boards draw the map with d3-geo and a bundled world (`assets/geo/`, see its README). The app builds it with MapLibre GL JS: see [prompts/map-rounds.md](prompts/map-rounds.md).
