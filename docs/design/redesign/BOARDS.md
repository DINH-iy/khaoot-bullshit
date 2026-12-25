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
| The other map games, map visibility and fog, Territory with battles (12 numbered boards) | 4830×4740 | [GM_board.jpg](boards/44-map-games/GM_board.jpg) | [GM_board.dc.html](canvas-src/GM_board.dc.html) (views in [GeoGames.dc.html](canvas-src/GeoGames.dc.html)) |
| The second half of the same board | 4830×3780 | [GM_board2.jpg](boards/44-map-games/GM_board2.jpg) | [GM_board2.dc.html](canvas-src/GM_board2.dc.html) (views in [GeoGames.dc.html](canvas-src/GeoGames.dc.html)) |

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

## 50 to 53 The phone

Build spec: [prompts/phone.md](prompts/phone.md). The sources show some pictures as `/_blob/…`: those are screenshots of the app itself and are only in the board pictures.

### 50 Phone bar

| Board | Size | Picture | Source |
|---|---|---|---|
| How others do it, today and the three ways (**A is chosen**; B and C were not), and a round to click through | 3000×2948 | [PB_board.jpg](boards/50-phone-bar/PB_board.jpg) | [PB_board.dc.html](canvas-src/PB_board.dc.html) (screens in [PhoneBar.dc.html](canvas-src/PhoneBar.dc.html), [PhoneBarTry.dc.html](canvas-src/PhoneBarTry.dc.html)) |
| A in every kind of round and in teams, next to today; reactions, break, menu, lobby, small phone | 3000×5190 | [PB_board2.jpg](boards/50-phone-bar/PB_board2.jpg) | [PB_board2.dc.html](canvas-src/PB_board2.dc.html) (screens in [PhoneBar.dc.html](canvas-src/PhoneBar.dc.html)) |

Every screen at its real size, for `npm run design:compare -- 50-phone-bar/<view> "<url>"`:

- [01-top-line-try-it](boards/50-phone-bar/views/01-top-line-try-it.jpg) · 390×844
- [02-top-line-map](boards/50-phone-bar/views/02-top-line-map.jpg) · 390×844
- [03-top-line-roulette](boards/50-phone-bar/views/03-top-line-roulette.jpg) · 390×844
- [04-top-line-speed-run](boards/50-phone-bar/views/04-top-line-speed-run.jpg) · 390×844
- [05-top-line-perfect-circle](boards/50-phone-bar/views/05-top-line-perfect-circle.jpg) · 390×844
- [06-top-line-draw-the-graph](boards/50-phone-bar/views/06-top-line-draw-the-graph.jpg) · 390×844
- [07-top-line-youre-the-captain](boards/50-phone-bar/views/07-top-line-youre-the-captain.jpg) · 390×844
- [08-top-line-noor-is-the-captain](boards/50-phone-bar/views/08-top-line-noor-is-the-captain.jpg) · 390×844
- [09-top-line-map-everyone-plays](boards/50-phone-bar/views/09-top-line-map-everyone-plays.jpg) · 390×844
- [10-top-line-one-runner-together](boards/50-phone-bar/views/10-top-line-one-runner-together.jpg) · 390×844
- [11-top-line-pass-the-pencil-small-phone](boards/50-phone-bar/views/11-top-line-pass-the-pencil-small-phone.jpg) · 375×667
- [12-top-line-your-answer-is-in](boards/50-phone-bar/views/12-top-line-your-answer-is-in.jpg) · 390×844
- [13-top-line-hangman](boards/50-phone-bar/views/13-top-line-hangman.jpg) · 390×844
- [14-top-line-tap-react](boards/50-phone-bar/views/14-top-line-tap-react.jpg) · 390×844
- [15-top-line-someone-asks-for-a-break](boards/50-phone-bar/views/15-top-line-someone-asks-for-a-break.jpg) · 390×844
- [16-top-line-something-new](boards/50-phone-bar/views/16-top-line-something-new.jpg) · 390×844
- [17-top-line-tap-menu](boards/50-phone-bar/views/17-top-line-tap-menu.jpg) · 390×844
- [18-top-line-after-the-round](boards/50-phone-bar/views/18-top-line-after-the-round.jpg) · 390×844
- [19-top-line-the-lobby](boards/50-phone-bar/views/19-top-line-the-lobby.jpg) · 390×844
- [20-top-line-a-small-phone](boards/50-phone-bar/views/20-top-line-a-small-phone.jpg) · 375×667

### 51 Phone menus

| Board | Size | Picture | Source |
|---|---|---|---|
| The menu and every sheet under it, next to today’s; five styles | 2970×7060 | [PM_board.jpg](boards/51-phone-menus/PM_board.jpg) | [PM_board.dc.html](canvas-src/PM_board.dc.html) (screens in [PhoneMenu.dc.html](canvas-src/PhoneMenu.dc.html)) |

Every screen at its real size, for `npm run design:compare -- 51-phone-menus/<view> "<url>"`:

- [01-menu-between-rounds](boards/51-phone-menus/views/01-menu-between-rounds.jpg) · 390×844
- [02-menu-while-you-play](boards/51-phone-menus/views/02-menu-while-you-play.jpg) · 390×844
- [03-menu-without-teams](boards/51-phone-menus/views/03-menu-without-teams.jpg) · 390×844
- [04-menu-in-the-lobby](boards/51-phone-menus/views/04-menu-in-the-lobby.jpg) · 390×844
- [05-menu-a-small-phone](boards/51-phone-menus/views/05-menu-a-small-phone.jpg) · 375×667
- [06-menu-a-challenge-comes-in](boards/51-phone-menus/views/06-menu-a-challenge-comes-in.jpg) · 390×844
- [07-menu-scores-players](boards/51-phone-menus/views/07-menu-scores-players.jpg) · 390×844
- [08-menu-scores-teams](boards/51-phone-menus/views/08-menu-scores-teams.jpg) · 390×844
- [09-menu-players](boards/51-phone-menus/views/09-menu-players.jpg) · 390×844
- [10-menu-chat-everyone](boards/51-phone-menus/views/10-menu-chat-everyone.jpg) · 390×844
- [11-menu-chat-your-team](boards/51-phone-menus/views/11-menu-chat-your-team.jpg) · 390×844
- [12-menu-chat-private](boards/51-phone-menus/views/12-menu-chat-private.jpg) · 390×844
- [13-menu-gifs](boards/51-phone-menus/views/13-menu-gifs.jpg) · 390×844
- [14-menu-reactions](boards/51-phone-menus/views/14-menu-reactions.jpg) · 390×844
- [15-menu-sounds](boards/51-phone-menus/views/15-menu-sounds.jpg) · 390×844
- [16-menu-this-phone](boards/51-phone-menus/views/16-menu-this-phone.jpg) · 390×844
- [17-menu-microphone](boards/51-phone-menus/views/17-menu-microphone.jpg) · 390×844
- [18-menu-leave](boards/51-phone-menus/views/18-menu-leave.jpg) · 390×844
- [19-menu-side-games-alone](boards/51-phone-menus/views/19-menu-side-games-alone.jpg) · 390×844
- [20-menu-side-games-against-someone](boards/51-phone-menus/views/20-menu-side-games-against-someone.jpg) · 390×844
- [21-menu-challenges](boards/51-phone-menus/views/21-menu-challenges.jpg) · 390×844
- [22-menu-challenge-someone](boards/51-phone-menus/views/22-menu-challenge-someone.jpg) · 390×844
- [23-menu-report-a-message](boards/51-phone-menus/views/23-menu-report-a-message.jpg) · 390×844
- [24-menu-tell-us](boards/51-phone-menus/views/24-menu-tell-us.jpg) · 390×844
- [25-menu-about-this-round](boards/51-phone-menus/views/25-menu-about-this-round.jpg) · 390×844
- [26-menu-creature-duel](boards/51-phone-menus/views/26-menu-creature-duel.jpg) · 390×844
- [27-menu-8-ball-pool](boards/51-phone-menus/views/27-menu-8-ball-pool.jpg) · 390×844
- [28-menu-brick-rally](boards/51-phone-menus/views/28-menu-brick-rally.jpg) · 390×844
- [29-style-party](boards/51-phone-menus/views/29-style-party.jpg) · 390×844
- [30-style-clean](boards/51-phone-menus/views/30-style-clean.jpg) · 390×844
- [31-style-neon-night](boards/51-phone-menus/views/31-style-neon-night.jpg) · 390×844
- [32-style-pub-quiz](boards/51-phone-menus/views/32-style-pub-quiz.jpg) · 390×844
- [33-style-bright-playful](boards/51-phone-menus/views/33-style-bright-playful.jpg) · 390×844

### 52 Phone side games

| Board | Size | Picture | Source |
|---|---|---|---|
| Slot machine with its odds, Heads or Tails, blackjack with split and double, roulette, packs, leaderboard | 2970×4448 | [PG_board.jpg](boards/52-phone-side-games/PG_board.jpg) | [PG_board.dc.html](canvas-src/PG_board.dc.html) (screens in [PhoneGame.dc.html](canvas-src/PhoneGame.dc.html)) |
| Against someone, Brick Rally, the end screen, your look, four styles | 2970×4174 | [PG_board2.jpg](boards/52-phone-side-games/PG_board2.jpg) | [PG_board2.dc.html](canvas-src/PG_board2.dc.html) (screens in [PhoneGame.dc.html](canvas-src/PhoneGame.dc.html)) |

Every screen at its real size, for `npm run design:compare -- 52-phone-side-games/<view> "<url>"`:

- [01-solo-slot-machine](boards/52-phone-side-games/views/01-solo-slot-machine.jpg) · 390×844
- [02-solo-you-win](boards/52-phone-side-games/views/02-solo-you-win.jpg) · 390×844
- [03-solo-the-odds](boards/52-phone-side-games/views/03-solo-the-odds.jpg) · 390×844
- [04-solo-heads-or-tails](boards/52-phone-side-games/views/04-solo-heads-or-tails.jpg) · 390×844
- [05-solo-it-lands](boards/52-phone-side-games/views/05-solo-it-lands.jpg) · 390×844
- [06-blackjack-your-bet](boards/52-phone-side-games/views/06-blackjack-your-bet.jpg) · 390×844
- [07-blackjack-a-pair-split-it](boards/52-phone-side-games/views/07-blackjack-a-pair-split-it.jpg) · 390×844
- [08-blackjack-two-hands](boards/52-phone-side-games/views/08-blackjack-two-hands.jpg) · 390×844
- [09-blackjack-up-to-four-hands](boards/52-phone-side-games/views/09-blackjack-up-to-four-hands.jpg) · 390×844
- [10-blackjack-the-result](boards/52-phone-side-games/views/10-blackjack-the-result.jpg) · 390×844
- [11-blackjack-the-dealer-has-blackjack](boards/52-phone-side-games/views/11-blackjack-the-dealer-has-blackjack.jpg) · 390×844
- [12-blackjack-how-it-works](boards/52-phone-side-games/views/12-blackjack-how-it-works.jpg) · 390×844
- [13-solo-roulette-your-bets](boards/52-phone-side-games/views/13-solo-roulette-your-bets.jpg) · 390×844
- [14-solo-it-spins](boards/52-phone-side-games/views/14-solo-it-spins.jpg) · 390×844
- [15-solo-a-pack](boards/52-phone-side-games/views/15-solo-a-pack.jpg) · 390×844
- [16-solo-opened](boards/52-phone-side-games/views/16-solo-opened.jpg) · 390×844
- [17-solo-your-collection](boards/52-phone-side-games/views/17-solo-your-collection.jpg) · 390×844
- [18-solo-leaderboard](boards/52-phone-side-games/views/18-solo-leaderboard.jpg) · 390×844
- [19-against-someone-rock-paper-scissors](boards/52-phone-side-games/views/19-against-someone-rock-paper-scissors.jpg) · 390×844
- [20-against-someone-both-at-once](boards/52-phone-side-games/views/20-against-someone-both-at-once.jpg) · 390×844
- [21-against-someone-tic-tac-toe](boards/52-phone-side-games/views/21-against-someone-tic-tac-toe.jpg) · 390×844
- [22-against-someone-chess-your-move](boards/52-phone-side-games/views/22-against-someone-chess-your-move.jpg) · 390×844
- [23-against-someone-chess-waiting](boards/52-phone-side-games/views/23-against-someone-chess-waiting.jpg) · 390×844
- [24-against-someone-creature-duel](boards/52-phone-side-games/views/24-against-someone-creature-duel.jpg) · 390×844
- [25-against-someone-8-ball-pool](boards/52-phone-side-games/views/25-against-someone-8-ball-pool.jpg) · 390×844
- [26-against-someone-brick-rally](boards/52-phone-side-games/views/26-against-someone-brick-rally.jpg) · 390×844
- [27-against-someone-you-win](boards/52-phone-side-games/views/27-against-someone-you-win.jpg) · 390×844
- [28-against-someone-you-lose](boards/52-phone-side-games/views/28-against-someone-you-lose.jpg) · 390×844
- [29-against-someone-behind](boards/52-phone-side-games/views/29-against-someone-behind.jpg) · 390×844
- [30-against-someone-give-up](boards/52-phone-side-games/views/30-against-someone-give-up.jpg) · 390×844
- [31-your-look-character](boards/52-phone-side-games/views/31-your-look-character.jpg) · 390×844
- [32-your-look-colour](boards/52-phone-side-games/views/32-your-look-colour.jpg) · 390×844
- [33-your-look-hats](boards/52-phone-side-games/views/33-your-look-hats.jpg) · 390×844
- [34-your-look-photo](boards/52-phone-side-games/views/34-your-look-photo.jpg) · 390×844
- [35-your-look-draw](boards/52-phone-side-games/views/35-your-look-draw.jpg) · 390×844
- [36-style-clean-slot-machine](boards/52-phone-side-games/views/36-style-clean-slot-machine.jpg) · 390×844
- [37-style-clean-tic-tac-toe](boards/52-phone-side-games/views/37-style-clean-tic-tac-toe.jpg) · 390×844
- [38-style-pub-quiz-blackjack](boards/52-phone-side-games/views/38-style-pub-quiz-blackjack.jpg) · 390×844
- [39-style-neon-night-rock-paper-scissors](boards/52-phone-side-games/views/39-style-neon-night-rock-paper-scissors.jpg) · 390×844
- [40-style-bright-and-playful-your-look](boards/52-phone-side-games/views/40-style-bright-and-playful-your-look.jpg) · 390×844
- [41-style-bright-and-playful-packs](boards/52-phone-side-games/views/41-style-bright-and-playful-packs.jpg) · 390×844

### 53 Phone answer and results

| Board | Size | Picture | Source |
|---|---|---|---|
| Your answer is in, and your result, for every kind of round | 2970×5388 | [PR_board.jpg](boards/53-phone-answer-and-results/PR_board.jpg) | [PR_board.dc.html](canvas-src/PR_board.dc.html) (screens in [PhoneRound.dc.html](canvas-src/PhoneRound.dc.html)) |
| While you answer, in between, the lobby and the connection, four styles | 2970×4248 | [PR_board2.jpg](boards/53-phone-answer-and-results/PR_board2.jpg) | [PR_board2.dc.html](canvas-src/PR_board2.dc.html) (screens in [PhoneRound.dc.html](canvas-src/PhoneRound.dc.html)) |

Every screen at its real size, for `npm run design:compare -- 53-phone-answer-and-results/<view> "<url>"`:

- [01-answer-in-try-it](boards/53-phone-answer-and-results/views/01-answer-in-try-it.jpg) · 390×844
- [02-answer-in-question](boards/53-phone-answer-and-results/views/02-answer-in-question.jpg) · 390×844
- [03-answer-in-times-up-locked](boards/53-phone-answer-and-results/views/03-answer-in-times-up-locked.jpg) · 390×844
- [04-answer-in-opinion](boards/53-phone-answer-and-results/views/04-answer-in-opinion.jpg) · 390×844
- [05-answer-in-put-in-order](boards/53-phone-answer-and-results/views/05-answer-in-put-in-order.jpg) · 390×844
- [06-answer-in-number](boards/53-phone-answer-and-results/views/06-answer-in-number.jpg) · 390×844
- [07-answer-in-writing](boards/53-phone-answer-and-results/views/07-answer-in-writing.jpg) · 390×844
- [08-answer-in-drawing](boards/53-phone-answer-and-results/views/08-answer-in-drawing.jpg) · 390×844
- [09-answer-in-vote](boards/53-phone-answer-and-results/views/09-answer-in-vote.jpg) · 390×844
- [10-answer-in-pick-a-player](boards/53-phone-answer-and-results/views/10-answer-in-pick-a-player.jpg) · 390×844
- [11-answer-in-minigame](boards/53-phone-answer-and-results/views/11-answer-in-minigame.jpg) · 390×844
- [12-answer-in-your-captain-chooses](boards/53-phone-answer-and-results/views/12-answer-in-your-captain-chooses.jpg) · 390×844
- [13-answer-in-too-late](boards/53-phone-answer-and-results/views/13-answer-in-too-late.jpg) · 390×844
- [14-answer-in-no-connection](boards/53-phone-answer-and-results/views/14-answer-in-no-connection.jpg) · 390×844
- [15-result-right](boards/53-phone-answer-and-results/views/15-result-right.jpg) · 390×844
- [16-result-wrong](boards/53-phone-answer-and-results/views/16-result-wrong.jpg) · 390×844
- [17-result-not-answered](boards/53-phone-answer-and-results/views/17-result-not-answered.jpg) · 390×844
- [18-result-opinion](boards/53-phone-answer-and-results/views/18-result-opinion.jpg) · 390×844
- [19-result-put-in-order](boards/53-phone-answer-and-results/views/19-result-put-in-order.jpg) · 390×844
- [20-result-number](boards/53-phone-answer-and-results/views/20-result-number.jpg) · 390×844
- [21-result-vote](boards/53-phone-answer-and-results/views/21-result-vote.jpg) · 390×844
- [22-result-drawing-or-photo](boards/53-phone-answer-and-results/views/22-result-drawing-or-photo.jpg) · 390×844
- [23-result-pick-a-player](boards/53-phone-answer-and-results/views/23-result-pick-a-player.jpg) · 390×844
- [24-result-minigame](boards/53-phone-answer-and-results/views/24-result-minigame.jpg) · 390×844
- [25-result-heads-or-tails](boards/53-phone-answer-and-results/views/25-result-heads-or-tails.jpg) · 390×844
- [26-result-team-round](boards/53-phone-answer-and-results/views/26-result-team-round.jpg) · 390×844
- [27-result-scores](boards/53-phone-answer-and-results/views/27-result-scores.jpg) · 390×844
- [28-result-the-end](boards/53-phone-answer-and-results/views/28-result-the-end.jpg) · 390×844
- [29-while-you-answer-put-in-order](boards/53-phone-answer-and-results/views/29-while-you-answer-put-in-order.jpg) · 390×844
- [30-while-you-answer-number](boards/53-phone-answer-and-results/views/30-while-you-answer-number.jpg) · 390×844
- [31-while-you-answer-writing](boards/53-phone-answer-and-results/views/31-while-you-answer-writing.jpg) · 390×844
- [32-while-you-answer-vote](boards/53-phone-answer-and-results/views/32-while-you-answer-vote.jpg) · 390×844
- [33-while-you-answer-pick-a-player](boards/53-phone-answer-and-results/views/33-while-you-answer-pick-a-player.jpg) · 390×844
- [34-while-you-answer-how-to-play](boards/53-phone-answer-and-results/views/34-while-you-answer-how-to-play.jpg) · 390×844
- [35-in-between-get-ready](boards/53-phone-answer-and-results/views/35-in-between-get-ready.jpg) · 390×844
- [36-in-between-eyes-up](boards/53-phone-answer-and-results/views/36-in-between-eyes-up.jpg) · 390×844
- [37-in-between-listen](boards/53-phone-answer-and-results/views/37-in-between-listen.jpg) · 390×844
- [38-in-between-paused](boards/53-phone-answer-and-results/views/38-in-between-paused.jpg) · 390×844
- [39-in-between-break](boards/53-phone-answer-and-results/views/39-in-between-break.jpg) · 390×844
- [40-lobby-the-lobby](boards/53-phone-answer-and-results/views/40-lobby-the-lobby.jpg) · 390×844
- [41-lobby-connection-good](boards/53-phone-answer-and-results/views/41-lobby-connection-good.jpg) · 390×844
- [42-lobby-slow](boards/53-phone-answer-and-results/views/42-lobby-slow.jpg) · 390×844
- [43-lobby-gone](boards/53-phone-answer-and-results/views/43-lobby-gone.jpg) · 390×844
- [44-style-clean-answer-in](boards/53-phone-answer-and-results/views/44-style-clean-answer-in.jpg) · 390×844
- [45-style-clean-right](boards/53-phone-answer-and-results/views/45-style-clean-right.jpg) · 390×844
- [46-style-pub-quiz-number-result](boards/53-phone-answer-and-results/views/46-style-pub-quiz-number-result.jpg) · 390×844
- [47-style-neon-night-wrong](boards/53-phone-answer-and-results/views/47-style-neon-night-wrong.jpg) · 390×844
- [48-style-bright-and-playful-the-lobby](boards/53-phone-answer-and-results/views/48-style-bright-and-playful-the-lobby.jpg) · 390×844
- [49-style-bright-and-playful-vote-result](boards/53-phone-answer-and-results/views/49-style-bright-and-playful-vote-result.jpg) · 390×844

## 54 Draw together

Build spec: [prompts/draw-together.md](prompts/draw-together.md). The source files are still called TeamMovie and MovieHost, after the first name of the game.

| Board | Size | Picture | Source |
|---|---|---|---|
| Phones and the shared screen: pick, draw, guess, points; moving or one still drawing | 2970×5968 | [TM_board.jpg](boards/54-draw-together/TM_board.jpg) | [TM_board.dc.html](canvas-src/TM_board.dc.html) (screens in [TeamMovie.dc.html](canvas-src/TeamMovie.dc.html)) |
| The host, the editor, how the paper is cut, only seeing the edge, when it goes differently, four styles | 2970×6879 | [TM_board2.jpg](boards/54-draw-together/TM_board2.jpg) | [TM_board2.dc.html](canvas-src/TM_board2.dc.html) (screens in [MovieHost.dc.html](canvas-src/MovieHost.dc.html), [TeamMovie.dc.html](canvas-src/TeamMovie.dc.html)) |

Every screen at its real size, for `npm run design:compare -- 54-draw-together/<view> "<url>"`:

- [01-draw-try-it](boards/54-draw-together/views/01-draw-try-it.jpg) · 390×844
- [02-draw-pick](boards/54-draw-together/views/02-draw-pick.jpg) · 390×844
- [03-draw-your-part](boards/54-draw-together/views/03-draw-your-part.jpg) · 390×844
- [04-draw-draw](boards/54-draw-together/views/04-draw-draw.jpg) · 390×844
- [05-draw-zoomed-in](boards/54-draw-together/views/05-draw-zoomed-in.jpg) · 390×844
- [06-draw-your-part-is-in](boards/54-draw-together/views/06-draw-your-part-is-in.jpg) · 390×844
- [07-draw-the-scene-is-ready](boards/54-draw-together/views/07-draw-the-scene-is-ready.jpg) · 390×844
- [08-guess-your-drawing-is-on](boards/54-draw-together/views/08-guess-your-drawing-is-on.jpg) · 390×844
- [09-guess-guess](boards/54-draw-together/views/09-guess-guess.jpg) · 390×844
- [10-guess-pick-the-best](boards/54-draw-together/views/10-guess-pick-the-best.jpg) · 390×844
- [11-guess-sent](boards/54-draw-together/views/11-guess-sent.jpg) · 390×844
- [12-guess-got-it](boards/54-draw-together/views/12-guess-got-it.jpg) · 390×844
- [13-guess-close](boards/54-draw-together/views/13-guess-close.jpg) · 390×844
- [14-guess-the-team-that-drew-it](boards/54-draw-together/views/14-guess-the-team-that-drew-it.jpg) · 390×844
- [15-screen-everyone-picks](boards/54-draw-together/views/15-screen-everyone-picks.jpg) · 1440×810
- [16-screen-everyone-draws](boards/54-draw-together/views/16-screen-everyone-draws.jpg) · 1440×810
- [17-screen-the-drawing-plays](boards/54-draw-together/views/17-screen-the-drawing-plays.jpg) · 1440×810
- [18-screen-the-guess](boards/54-draw-together/views/18-screen-the-guess.jpg) · 1440×810
- [19-screen-the-answer](boards/54-draw-together/views/19-screen-the-answer.jpg) · 1440×810
- [20-screen-both-drawings-at-the-end](boards/54-draw-together/views/20-screen-both-drawings-at-the-end.jpg) · 1440×810
- [21-screen-one-still-drawing](boards/54-draw-together/views/21-screen-one-still-drawing.jpg) · 1440×810
- [22-host-while-they-draw](boards/54-draw-together/views/22-host-while-they-draw.jpg) · 1440×900
- [23-host-is-it-right](boards/54-draw-together/views/23-host-is-it-right.jpg) · 1440×900
- [24-host-your-own-ideas-in-the-room](boards/54-draw-together/views/24-host-your-own-ideas-in-the-room.jpg) · 1440×900
- [25-host-on-your-phone](boards/54-draw-together/views/25-host-on-your-phone.jpg) · 390×844
- [26-editor-three-scenes-that-move](boards/54-draw-together/views/26-editor-three-scenes-that-move.jpg) · 1440×900
- [27-editor-or-just-one-drawing](boards/54-draw-together/views/27-editor-or-just-one-drawing.jpg) · 1440×900
- [28-editor-drawing-ideas](boards/54-draw-together/views/28-editor-drawing-ideas.jpg) · 1440×900
- [29-editor-one-drawing-on-the-phone](boards/54-draw-together/views/29-editor-one-drawing-on-the-phone.jpg) · 390×844
- [30-edge-draw](boards/54-draw-together/views/30-edge-draw.jpg) · 390×844
- [31-edge-your-part-is-in](boards/54-draw-together/views/31-edge-your-part-is-in.jpg) · 390×844
- [32-edge-it-clicks-together](boards/54-draw-together/views/32-edge-it-clicks-together.jpg) · 390×844
- [33-edge-a-small-phone](boards/54-draw-together/views/33-edge-a-small-phone.jpg) · 375×667
- [34-else-someone-leaves](boards/54-draw-together/views/34-else-someone-leaves.jpg) · 390×844
- [35-else-not-it](boards/54-draw-together/views/35-else-not-it.jpg) · 390×844
- [36-else-without-a-host](boards/54-draw-together/views/36-else-without-a-host.jpg) · 390×844
- [37-else-clean](boards/54-draw-together/views/37-else-clean.jpg) · 390×844
- [38-else-pub-quiz](boards/54-draw-together/views/38-else-pub-quiz.jpg) · 390×844
- [39-else-neon-night](boards/54-draw-together/views/39-else-neon-night.jpg) · 390×844
- [40-else-bright-playful](boards/54-draw-together/views/40-else-bright-playful.jpg) · 390×844

## 55 Dropdowns

Build spec: [prompts/dropdowns.md](prompts/dropdowns.md). The Places window behind the fields is a picture of the app; the fields and lists are the design. `/_blob/…` pictures are only in the board pictures.

| Board | Size | Picture | Source |
|---|---|---|---|
| Places: Area with search, Pack, Level, in the real window | 2970×3290 | [DD_board.jpg](boards/55-dropdowns/DD_board.jpg) | [DD_board.dc.html](canvas-src/DD_board.dc.html) (screens in [PickPlaces.dc.html](canvas-src/PickPlaces.dc.html)) |
| The whole family, states, phones, light mode, game styles, and where each one goes | 2970×3294 | [DD_board2.jpg](boards/55-dropdowns/DD_board2.jpg) | [DD_board2.dc.html](canvas-src/DD_board2.dc.html) (screens in [PickPlaces.dc.html](canvas-src/PickPlaces.dc.html)) |

Every screen at its real size, for `npm run design:compare -- 55-dropdowns/<view> "<url>"`:

- [01-places-try-it](boards/55-dropdowns/views/01-places-try-it.jpg) · 1440×900
- [02-places-type-a-few-letters](boards/55-dropdowns/views/02-places-type-a-few-letters.jpg) · 1440×900
- [03-places-one-country-chosen-and-too-few-places](boards/55-dropdowns/views/03-places-one-country-chosen-and-too-few-places.jpg) · 1440×900
- [04-places-pack](boards/55-dropdowns/views/04-places-pack.jpg) · 1440×900
- [05-places-level](boards/55-dropdowns/views/05-places-level.jpg) · 1440×900
- [06-family-all-kinds](boards/55-dropdowns/views/06-family-all-kinds.jpg) · 2970×560
- [07-family-states-of-the-field](boards/55-dropdowns/views/07-family-states-of-the-field.jpg) · 2970×170
- [08-phone-area](boards/55-dropdowns/views/08-phone-area.jpg) · 390×844
- [09-phone-search](boards/55-dropdowns/views/09-phone-search.jpg) · 390×844
- [10-phone-pack](boards/55-dropdowns/views/10-phone-pack.jpg) · 390×844
- [11-phone-level](boards/55-dropdowns/views/11-phone-level.jpg) · 390×844
- [12-phone-chosen](boards/55-dropdowns/views/12-phone-chosen.jpg) · 390×844
- [13-phone-fixed-by-the-pack](boards/55-dropdowns/views/13-phone-fixed-by-the-pack.jpg) · 390×844
- [14-light-icons-lines-groups](boards/55-dropdowns/views/14-light-icons-lines-groups.jpg) · 1250×560
- [15-style-party-icons](boards/55-dropdowns/views/15-style-party-icons.jpg) · 380×560
- [16-style-pub-quiz-short-list](boards/55-dropdowns/views/16-style-pub-quiz-short-list.jpg) · 380×560
- [17-style-neon-night-numbers](boards/55-dropdowns/views/17-style-neon-night-numbers.jpg) · 380×560
- [18-style-bright-and-playful-icons](boards/55-dropdowns/views/18-style-bright-and-playful-icons.jpg) · 380×560

## 56 Getting ready

Build spec: [prompts/getting-ready-build.md](prompts/getting-ready-build.md). The movement and the exact words are on the third board.

| Board | Size | Picture | Source |
|---|---|---|---|
| The phone: every state, when it goes differently, five styles | 2970×3152 | [GR_board.jpg](boards/56-getting-ready/GR_board.jpg) | [GR_board.dc.html](canvas-src/GR_board.dc.html) (screens in [ReadyPhone.dc.html](canvas-src/ReadyPhone.dc.html)) |
| The host lobby with 4 and 40 players, Start pressed early, the host’s phone | 2970×5196 | [GR_board2.jpg](boards/56-getting-ready/GR_board2.jpg) | [GR_board2.dc.html](canvas-src/GR_board2.dc.html) (screens in [ReadyHost.dc.html](canvas-src/ReadyHost.dc.html)) |
| The shared screen, how it moves, the exact words | 2970×3148 | [GR_board3.jpg](boards/56-getting-ready/GR_board3.jpg) | [GR_board3.dc.html](canvas-src/GR_board3.dc.html) (screens in [ReadyTv.dc.html](canvas-src/ReadyTv.dc.html)) |

Every screen at its real size, for `npm run design:compare -- 56-getting-ready/<view> "<url>"`:

- [01-phone-try-it](boards/56-getting-ready/views/01-phone-try-it.jpg) · 390×844
- [02-phone-this-game-needs-nothing](boards/56-getting-ready/views/02-phone-this-game-needs-nothing.jpg) · 390×844
- [03-phone-just-started](boards/56-getting-ready/views/03-phone-just-started.jpg) · 390×844
- [04-phone-halfway](boards/56-getting-ready/views/04-phone-halfway.jpg) · 390×844
- [05-phone-ready](boards/56-getting-ready/views/05-phone-ready.jpg) · 390×844
- [06-phone-slow-after-20-seconds](boards/56-getting-ready/views/06-phone-slow-after-20-seconds.jpg) · 390×844
- [07-phone-it-didnt-work](boards/56-getting-ready/views/07-phone-it-didnt-work.jpg) · 390×844
- [08-else-connection-lost](boards/56-getting-ready/views/08-else-connection-lost.jpg) · 390×844
- [09-else-back-again](boards/56-getting-ready/views/09-else-back-again.jpg) · 390×844
- [10-else-joined-after-start](boards/56-getting-ready/views/10-else-joined-after-start.jpg) · 390×844
- [11-else-the-map-round-comes-too-soon](boards/56-getting-ready/views/11-else-the-map-round-comes-too-soon.jpg) · 390×844
- [12-else-tap-the-bars-simpler-map](boards/56-getting-ready/views/12-else-tap-the-bars-simpler-map.jpg) · 390×844
- [13-style-pub-quiz](boards/56-getting-ready/views/13-style-pub-quiz.jpg) · 390×844
- [14-style-pub-quiz-ready](boards/56-getting-ready/views/14-style-pub-quiz-ready.jpg) · 390×844
- [15-style-bright-playful](boards/56-getting-ready/views/15-style-bright-playful.jpg) · 390×844
- [16-style-bright-playful-ready](boards/56-getting-ready/views/16-style-bright-playful-ready.jpg) · 390×844
- [17-style-clean](boards/56-getting-ready/views/17-style-clean.jpg) · 390×844
- [18-style-neon-night](boards/56-getting-ready/views/18-style-neon-night.jpg) · 390×844
- [19-host-this-game-needs-nothing](boards/56-getting-ready/views/19-host-this-game-needs-nothing.jpg) · 1440×900
- [20-host-almost-everyone-and-a-long-name](boards/56-getting-ready/views/20-host-almost-everyone-and-a-long-name.jpg) · 1440×900
- [21-host-click-the-line](boards/56-getting-ready/views/21-host-click-the-line.jpg) · 1440×900
- [22-host-everyone-is-ready](boards/56-getting-ready/views/22-host-everyone-is-ready.jpg) · 1440×900
- [23-host-all-kinds-together](boards/56-getting-ready/views/23-host-all-kinds-together.jpg) · 1440×900
- [24-host-40-players](boards/56-getting-ready/views/24-host-40-players.jpg) · 1440×900
- [25-host-you-pressed-start-anyway](boards/56-getting-ready/views/25-host-you-pressed-start-anyway.jpg) · 1440×900
- [26-hostphone-needs-nothing](boards/56-getting-ready/views/26-hostphone-needs-nothing.jpg) · 390×844
- [27-hostphone-getting-ready](boards/56-getting-ready/views/27-hostphone-getting-ready.jpg) · 390×844
- [28-hostphone-tap-it](boards/56-getting-ready/views/28-hostphone-tap-it.jpg) · 390×844
- [29-hostphone-everyone-is-ready](boards/56-getting-ready/views/29-hostphone-everyone-is-ready.jpg) · 390×844
- [30-hostphone-you-pressed-start-anyway](boards/56-getting-ready/views/30-hostphone-you-pressed-start-anyway.jpg) · 390×844
- [31-screen-needs-nothing-or-it-is-slow-or-it-didnt-work](boards/56-getting-ready/views/31-screen-needs-nothing-or-it-is-slow-or-it-didnt-work.jpg) · 1440×810
- [32-screen-getting-ready](boards/56-getting-ready/views/32-screen-getting-ready.jpg) · 1440×810
- [33-screen-ready](boards/56-getting-ready/views/33-screen-ready.jpg) · 1440×810

## 58 How it works

Build spec: [prompts/how-it-works.md](prompts/how-it-works.md). The pictures: [assets/how-to](assets/how-to). The fade in eight frames (0.6, 2.9, 3.35, 3.6, 3.9, 4.2, 4.6 and 9 s): [fade.jpg](boards/58-how-it-works/fade.jpg). Page 57 (HW_board, HowTo) has the four versions the owner chose from; it is not built.

| Board | Size | Picture | Source |
|---|---|---|---|
| The poster and the fade (live), the posters of the 20 minigames | 2970×2612 | [IN_board.jpg](boards/58-how-it-works/IN_board.jpg) | [IN_board.dc.html](canvas-src/IN_board.dc.html) (screens in [Intro.dc.html](canvas-src/Intro.dc.html)) |
| The same screen in all 17 built-in styles and one of the owner’s own | 2970×4304 | [IN_board5.jpg](boards/58-how-it-works/IN_board5.jpg) | [IN_board5.dc.html](canvas-src/IN_board5.dc.html) (screens in [Intro.dc.html](canvas-src/Intro.dc.html)) |
| The three steps of the 20 minigames | 2970×2416 | [IN_board2.jpg](boards/58-how-it-works/IN_board2.jpg) | [IN_board2.dc.html](canvas-src/IN_board2.dc.html) (screens in [Intro.dc.html](canvas-src/Intro.dc.html)) |
| The nine other ways to play the map, Territory, Draw together, the duel games | 2970×4404 | [IN_board4.jpg](boards/58-how-it-works/IN_board4.jpg) | [IN_board4.dc.html](canvas-src/IN_board4.dc.html) (screens in [IntroMore.dc.html](canvas-src/IntroMore.dc.html)) |
| Your own explanation, 40 players, other styles, the phone, the host | 2970×3346 | [IN_board3.jpg](boards/58-how-it-works/IN_board3.jpg) | [IN_board3.dc.html](canvas-src/IN_board3.dc.html) (screens in [Intro.dc.html](canvas-src/Intro.dc.html), [IntroPhone.dc.html](canvas-src/IntroPhone.dc.html), [IntroHost.dc.html](canvas-src/IntroHost.dc.html)) |

Every screen, for `npm run design:compare -- 58-how-it-works/<view> "<url>"`:

- [poster-reaction](boards/58-how-it-works/views/poster-reaction.jpg) · 1440×810
- [steps-reaction](boards/58-how-it-works/views/steps-reaction.jpg) · 1440×810
- [poster-clap-beat](boards/58-how-it-works/views/poster-clap-beat.jpg) · 1440×810
- [steps-clap-beat](boards/58-how-it-works/views/steps-clap-beat.jpg) · 1440×810
- [poster-tap-race](boards/58-how-it-works/views/poster-tap-race.jpg) · 1440×810
- [steps-tap-race](boards/58-how-it-works/views/steps-tap-race.jpg) · 1440×810
- [poster-speed-run](boards/58-how-it-works/views/poster-speed-run.jpg) · 1440×810
- [steps-speed-run](boards/58-how-it-works/views/steps-speed-run.jpg) · 1440×810
- [poster-brick-rally](boards/58-how-it-works/views/poster-brick-rally.jpg) · 1440×810
- [steps-brick-rally](boards/58-how-it-works/views/steps-brick-rally.jpg) · 1440×810
- [poster-stop-clock](boards/58-how-it-works/views/poster-stop-clock.jpg) · 1440×810
- [steps-stop-clock](boards/58-how-it-works/views/steps-stop-clock.jpg) · 1440×810
- [poster-lucky-doors](boards/58-how-it-works/views/poster-lucky-doors.jpg) · 1440×810
- [steps-lucky-doors](boards/58-how-it-works/views/steps-lucky-doors.jpg) · 1440×810
- [poster-perfect-circle](boards/58-how-it-works/views/poster-perfect-circle.jpg) · 1440×810
- [steps-perfect-circle](boards/58-how-it-works/views/steps-perfect-circle.jpg) · 1440×810
- [poster-cut-the-line](boards/58-how-it-works/views/poster-cut-the-line.jpg) · 1440×810
- [steps-cut-the-line](boards/58-how-it-works/views/steps-cut-the-line.jpg) · 1440×810
- [poster-match-the-angle](boards/58-how-it-works/views/poster-match-the-angle.jpg) · 1440×810
- [steps-match-the-angle](boards/58-how-it-works/views/steps-match-the-angle.jpg) · 1440×810
- [poster-count-the-dots](boards/58-how-it-works/views/poster-count-the-dots.jpg) · 1440×810
- [steps-count-the-dots](boards/58-how-it-works/views/steps-count-the-dots.jpg) · 1440×810
- [poster-draw-the-graph](boards/58-how-it-works/views/poster-draw-the-graph.jpg) · 1440×810
- [steps-draw-the-graph](boards/58-how-it-works/views/steps-draw-the-graph.jpg) · 1440×810
- [poster-heads-or-tails](boards/58-how-it-works/views/poster-heads-or-tails.jpg) · 1440×810
- [steps-heads-or-tails](boards/58-how-it-works/views/steps-heads-or-tails.jpg) · 1440×810
- [poster-red-or-black-roulette](boards/58-how-it-works/views/poster-red-or-black-roulette.jpg) · 1440×810
- [steps-red-or-black-roulette](boards/58-how-it-works/views/steps-red-or-black-roulette.jpg) · 1440×810
- [poster-relay-drawing](boards/58-how-it-works/views/poster-relay-drawing.jpg) · 1440×810
- [steps-relay-drawing](boards/58-how-it-works/views/steps-relay-drawing.jpg) · 1440×810
- [poster-bus](boards/58-how-it-works/views/poster-bus.jpg) · 1440×810
- [steps-bus](boards/58-how-it-works/views/steps-bus.jpg) · 1440×810
- [poster-majority](boards/58-how-it-works/views/poster-majority.jpg) · 1440×810
- [steps-majority](boards/58-how-it-works/views/steps-majority.jpg) · 1440×810
- [poster-hangman](boards/58-how-it-works/views/poster-hangman.jpg) · 1440×810
- [steps-hangman](boards/58-how-it-works/views/steps-hangman.jpg) · 1440×810
- [poster-undercover](boards/58-how-it-works/views/poster-undercover.jpg) · 1440×810
- [steps-undercover](boards/58-how-it-works/views/steps-undercover.jpg) · 1440×810
- [poster-where-in-the-world](boards/58-how-it-works/views/poster-where-in-the-world.jpg) · 1440×810
- [steps-where-in-the-world](boards/58-how-it-works/views/steps-where-in-the-world.jpg) · 1440×810
- [poster-where-in-the-world-street](boards/58-how-it-works/views/poster-where-in-the-world-street.jpg) · 1440×810
- [steps-where-in-the-world-street](boards/58-how-it-works/views/steps-where-in-the-world-street.jpg) · 1440×810
- [poster-where-in-the-world-flag](boards/58-how-it-works/views/poster-where-in-the-world-flag.jpg) · 1440×810
- [steps-where-in-the-world-flag](boards/58-how-it-works/views/steps-where-in-the-world-flag.jpg) · 1440×810
- [poster-where-in-the-world-shape](boards/58-how-it-works/views/poster-where-in-the-world-shape.jpg) · 1440×810
- [steps-where-in-the-world-shape](boards/58-how-it-works/views/steps-where-in-the-world-shape.jpg) · 1440×810
- [poster-where-in-the-world-compass](boards/58-how-it-works/views/poster-where-in-the-world-compass.jpg) · 1440×810
- [steps-where-in-the-world-compass](boards/58-how-it-works/views/steps-where-in-the-world-compass.jpg) · 1440×810
- [poster-where-in-the-world-neighbours](boards/58-how-it-works/views/poster-where-in-the-world-neighbours.jpg) · 1440×810
- [steps-where-in-the-world-neighbours](boards/58-how-it-works/views/steps-where-in-the-world-neighbours.jpg) · 1440×810
- [poster-where-in-the-world-hot-cold](boards/58-how-it-works/views/poster-where-in-the-world-hot-cold.jpg) · 1440×810
- [steps-where-in-the-world-hot-cold](boards/58-how-it-works/views/steps-where-in-the-world-hot-cold.jpg) · 1440×810
- [poster-where-in-the-world-paint](boards/58-how-it-works/views/poster-where-in-the-world-paint.jpg) · 1440×810
- [steps-where-in-the-world-paint](boards/58-how-it-works/views/steps-where-in-the-world-paint.jpg) · 1440×810
- [poster-where-in-the-world-border](boards/58-how-it-works/views/poster-where-in-the-world-border.jpg) · 1440×810
- [steps-where-in-the-world-border](boards/58-how-it-works/views/steps-where-in-the-world-border.jpg) · 1440×810
- [poster-where-in-the-world-count](boards/58-how-it-works/views/poster-where-in-the-world-count.jpg) · 1440×810
- [steps-where-in-the-world-count](boards/58-how-it-works/views/steps-where-in-the-world-count.jpg) · 1440×810
- [poster-territory](boards/58-how-it-works/views/poster-territory.jpg) · 1440×810
- [steps-territory](boards/58-how-it-works/views/steps-territory.jpg) · 1440×810
- [poster-rps](boards/58-how-it-works/views/poster-rps.jpg) · 1440×810
- [steps-rps](boards/58-how-it-works/views/steps-rps.jpg) · 1440×810
- [poster-tictactoe](boards/58-how-it-works/views/poster-tictactoe.jpg) · 1440×810
- [steps-tictactoe](boards/58-how-it-works/views/steps-tictactoe.jpg) · 1440×810
- [poster-chess](boards/58-how-it-works/views/poster-chess.jpg) · 1440×810
- [steps-chess](boards/58-how-it-works/views/steps-chess.jpg) · 1440×810
- [poster-creature-duel](boards/58-how-it-works/views/poster-creature-duel.jpg) · 1440×810
- [steps-creature-duel](boards/58-how-it-works/views/steps-creature-duel.jpg) · 1440×810
- [poster-eight-ball](boards/58-how-it-works/views/poster-eight-ball.jpg) · 1440×810
- [steps-eight-ball](boards/58-how-it-works/views/steps-eight-ball.jpg) · 1440×810
- [poster-country-duel](boards/58-how-it-works/views/poster-country-duel.jpg) · 1440×810
- [steps-country-duel](boards/58-how-it-works/views/steps-country-duel.jpg) · 1440×810
- [poster-draw-together](boards/58-how-it-works/views/poster-draw-together.jpg) · 1440×810
- [steps-draw-together](boards/58-how-it-works/views/steps-draw-together.jpg) · 1440×810
- [style-studio-poster](boards/58-how-it-works/views/style-studio-poster.jpg) · 694×390
- [style-studio-steps](boards/58-how-it-works/views/style-studio-steps.jpg) · 694×390
- [style-party-poster](boards/58-how-it-works/views/style-party-poster.jpg) · 694×390
- [style-party-steps](boards/58-how-it-works/views/style-party-steps.jpg) · 694×390
- [style-clean-poster](boards/58-how-it-works/views/style-clean-poster.jpg) · 694×390
- [style-clean-steps](boards/58-how-it-works/views/style-clean-steps.jpg) · 694×390
- [style-gala-poster](boards/58-how-it-works/views/style-gala-poster.jpg) · 694×390
- [style-gala-steps](boards/58-how-it-works/views/style-gala-steps.jpg) · 694×390
- [style-pub-quiz-poster](boards/58-how-it-works/views/style-pub-quiz-poster.jpg) · 694×390
- [style-pub-quiz-steps](boards/58-how-it-works/views/style-pub-quiz-steps.jpg) · 694×390
- [style-bright-playful-poster](boards/58-how-it-works/views/style-bright-playful-poster.jpg) · 694×390
- [style-bright-playful-steps](boards/58-how-it-works/views/style-bright-playful-steps.jpg) · 694×390
- [style-neon-night-poster](boards/58-how-it-works/views/style-neon-night-poster.jpg) · 694×390
- [style-neon-night-steps](boards/58-how-it-works/views/style-neon-night-steps.jpg) · 694×390
- [style-retro-arcade-poster](boards/58-how-it-works/views/style-retro-arcade-poster.jpg) · 694×390
- [style-retro-arcade-steps](boards/58-how-it-works/views/style-retro-arcade-steps.jpg) · 694×390
- [style-ascii-terminal-poster](boards/58-how-it-works/views/style-ascii-terminal-poster.jpg) · 694×390
- [style-ascii-terminal-steps](boards/58-how-it-works/views/style-ascii-terminal-steps.jpg) · 694×390
- [style-space-poster](boards/58-how-it-works/views/style-space-poster.jpg) · 694×390
- [style-space-steps](boards/58-how-it-works/views/style-space-steps.jpg) · 694×390
- [style-mars-poster](boards/58-how-it-works/views/style-mars-poster.jpg) · 694×390
- [style-mars-steps](boards/58-how-it-works/views/style-mars-steps.jpg) · 694×390
- [style-saturn-poster](boards/58-how-it-works/views/style-saturn-poster.jpg) · 694×390
- [style-saturn-steps](boards/58-how-it-works/views/style-saturn-steps.jpg) · 694×390
- [style-neptune-poster](boards/58-how-it-works/views/style-neptune-poster.jpg) · 694×390
- [style-neptune-steps](boards/58-how-it-works/views/style-neptune-steps.jpg) · 694×390
- [style-ocean-poster](boards/58-how-it-works/views/style-ocean-poster.jpg) · 694×390
- [style-ocean-steps](boards/58-how-it-works/views/style-ocean-steps.jpg) · 694×390
- [style-christmas-poster](boards/58-how-it-works/views/style-christmas-poster.jpg) · 694×390
- [style-christmas-steps](boards/58-how-it-works/views/style-christmas-steps.jpg) · 694×390
- [style-birthday-poster](boards/58-how-it-works/views/style-birthday-poster.jpg) · 694×390
- [style-birthday-steps](boards/58-how-it-works/views/style-birthday-steps.jpg) · 694×390
- [style-mbo-utrecht-poster](boards/58-how-it-works/views/style-mbo-utrecht-poster.jpg) · 694×390
- [style-mbo-utrecht-steps](boards/58-how-it-works/views/style-mbo-utrecht-steps.jpg) · 694×390
- [style-your-own-style-poster](boards/58-how-it-works/views/style-your-own-style-poster.jpg) · 694×390
- [style-your-own-style-steps](boards/58-how-it-works/views/style-your-own-style-steps.jpg) · 694×390
- [own-one-or-two-lines](boards/58-how-it-works/views/own-one-or-two-lines.jpg) · 938×528
- [own-with-your-own-picture](boards/58-how-it-works/views/own-with-your-own-picture.jpg) · 938×528
- [own-a-long-one](boards/58-how-it-works/views/own-a-long-one.jpg) · 938×528
- [more-40-players](boards/58-how-it-works/views/more-40-players.jpg) · 694×390
- [more-bright-playful](boards/58-how-it-works/views/more-bright-playful.jpg) · 694×390
- [more-neon-night](boards/58-how-it-works/views/more-neon-night.jpg) · 694×390
- [more-pub-quiz-your-own-words](boards/58-how-it-works/views/more-pub-quiz-your-own-words.jpg) · 694×390
- [phone-studio](boards/58-how-it-works/views/phone-studio.jpg) · 390×844
- [phone-after-you-tap-ready](boards/58-how-it-works/views/phone-after-you-tap-ready.jpg) · 390×844
- [phone-bright-playful](boards/58-how-it-works/views/phone-bright-playful.jpg) · 390×844
- [phone-neon-night](boards/58-how-it-works/views/phone-neon-night.jpg) · 390×844
- [phone-pub-quiz](boards/58-how-it-works/views/phone-pub-quiz.jpg) · 390×844
- [phone-clean](boards/58-how-it-works/views/phone-clean.jpg) · 390×844
- [host-the-host-screen](boards/58-how-it-works/views/host-the-host-screen.jpg) · 1440×900
