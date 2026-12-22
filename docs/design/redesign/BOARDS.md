# Redesign boards

Every board on the canvas “Party game redesign” as a screenshot (1×, the board’s real size) and its source.
Folders follow the screen map numbers. Sources are in `canvas-src/` (`<Board>.dc.html`; most boards import a shared component file from the same folder).

Match these when building a screen: see “Match the board” in BUILD_PLAN.md and `npm run design:compare`.

## Screen map

| Board | Size | Image | Source |
|---|---|---|---|
| Screen map — everything in the app today | 1680×1560 | [Main.jpg](boards/screen-map/Main.jpg) | [Main.dc.html](canvas-src/Main.dc.html) |

## 00 Components

| Board | Size | Image | Source |
|---|---|---|---|
| Component library · light | 1440×1400 | [Components.jpg](boards/00-components/Components.jpg) | [Components.dc.html](canvas-src/Components.dc.html) |
| Component library · dark | 1440×1400 | [ComponentsDark.jpg](boards/00-components/ComponentsDark.jpg) | [ComponentsDark.dc.html](canvas-src/ComponentsDark.dc.html) |
| Dialog built only from components (interactive tabs) | 1440×900 | [CompDialog.jpg](boards/00-components/CompDialog.jpg) | [CompDialog.dc.html](canvas-src/CompDialog.dc.html) |
| Same dialog as a phone sheet | 390×844 | [CompSheet.jpg](boards/00-components/CompSheet.jpg) | [CompSheet.dc.html](canvas-src/CompSheet.dc.html) |
| Component · Button | 200×56 | [UiButton.jpg](boards/00-components/UiButton.jpg) | [UiButton.dc.html](canvas-src/UiButton.dc.html) |
| Component · Switch row | 380×64 | [UiSwitch.jpg](boards/00-components/UiSwitch.jpg) | [UiSwitch.dc.html](canvas-src/UiSwitch.dc.html) |
| Component · Segmented | 360×70 | [UiSeg.jpg](boards/00-components/UiSeg.jpg) | [UiSeg.dc.html](canvas-src/UiSeg.dc.html) |
| Component · Stepper row | 380×64 | [UiStepper.jpg](boards/00-components/UiStepper.jpg) | [UiStepper.dc.html](canvas-src/UiStepper.dc.html) |
| Component · List row | 360×56 | [UiRow.jpg](boards/00-components/UiRow.jpg) | [UiRow.dc.html](canvas-src/UiRow.dc.html) |
| Component · Toast | 440×64 | [UiToast.jpg](boards/00-components/UiToast.jpg) | [UiToast.dc.html](canvas-src/UiToast.dc.html) |
| Component · Avatar stack | 300×44 | [UiFaces.jpg](boards/00-components/UiFaces.jpg) | [UiFaces.dc.html](canvas-src/UiFaces.dc.html) |
| Component · Dialog / sheet shell | 960×640 | [UiDialog.jpg](boards/00-components/UiDialog.jpg) | [UiDialog.dc.html](canvas-src/UiDialog.dc.html) |
| Screen part · QStage | 390×844 | [QStage.jpg](boards/00-components/QStage.jpg) | [QStage.dc.html](canvas-src/QStage.dc.html) |
| Screen part · SStage | 390×844 | [SStage.jpg](boards/00-components/SStage.jpg) | [SStage.dc.html](canvas-src/SStage.dc.html) |
| Screen part · MStage | 1440×810 | [MStage.jpg](boards/00-components/MStage.jpg) | [MStage.dc.html](canvas-src/MStage.dc.html) |
| Screen part · Feedback | 1440×900 | [Feedback.jpg](boards/00-components/Feedback.jpg) | [Feedback.dc.html](canvas-src/Feedback.dc.html) |
| Screen part · Join | 390×844 | [Join.jpg](boards/00-components/Join.jpg) | [Join.dc.html](canvas-src/Join.dc.html) |
| Screen part · KeySeat | 390×844 | [KeySeat.jpg](boards/00-components/KeySeat.jpg) | [KeySeat.dc.html](canvas-src/KeySeat.dc.html) |
| Screen part · LookBuilder | 390×844 | [LookBuilder.jpg](boards/00-components/LookBuilder.jpg) | [LookBuilder.dc.html](canvas-src/LookBuilder.dc.html) |
| Screen part · PatchNotes | 1440×900 | [PatchNotes.jpg](boards/00-components/PatchNotes.jpg) | [PatchNotes.dc.html](canvas-src/PatchNotes.dc.html) |
| Screen part · PhoneDock | 390×844 | [PhoneDock.jpg](boards/00-components/PhoneDock.jpg) | [PhoneDock.dc.html](canvas-src/PhoneDock.dc.html) |
| Screen part · RStage | 1440×810 | [RStage.jpg](boards/00-components/RStage.jpg) | [RStage.dc.html](canvas-src/RStage.dc.html) |
| Screen part · States | 390×844 | [States.jpg](boards/00-components/States.jpg) | [States.dc.html](canvas-src/States.dc.html) |

## 01 Editor shell

| Board | Size | Image | Source |
|---|---|---|---|
| Desktop · default (interactive) | 1440×900 | [EditorDesktop.jpg](boards/01-editor-shell/EditorDesktop.jpg) | [EditorDesktop.dc.html](canvas-src/EditorDesktop.dc.html) |
| Desktop · command menu · Windows keys | 1440×900 | [EditorDesktopCommand.jpg](boards/01-editor-shell/EditorDesktopCommand.jpg) | [EditorDesktopCommand.dc.html](canvas-src/EditorDesktopCommand.dc.html) |
| Desktop · dark · Publish with problems | 1440×900 | [EditorDesktopPublish.jpg](boards/01-editor-shell/EditorDesktopPublish.jpg) | [EditorDesktopPublish.dc.html](canvas-src/EditorDesktopPublish.dc.html) |
| Phone · default (interactive) | 390×844 | [EditorPhone.jpg](boards/01-editor-shell/EditorPhone.jpg) | [EditorPhone.dc.html](canvas-src/EditorPhone.dc.html) |
| Phone · game menu sheet | 390×844 | [EditorPhoneMenu.jpg](boards/01-editor-shell/EditorPhoneMenu.jpg) | [EditorPhoneMenu.dc.html](canvas-src/EditorPhoneMenu.dc.html) |
| Phone · Play & publish sheet | 390×844 | [EditorPhonePublish.jpg](boards/01-editor-shell/EditorPhonePublish.jpg) | [EditorPhonePublish.dc.html](canvas-src/EditorPhonePublish.dc.html) |

## 02 Flow editor

| Board | Size | Image | Source |
|---|---|---|---|
| Desktop · scene selected (interactive) | 1440×900 | [FlowDesktop.jpg](boards/02-flow-editor/FlowDesktop.jpg) | [FlowDesktop.dc.html](canvas-src/FlowDesktop.dc.html) |
| Desktop · Add scene picker | 1440×900 | [FlowDesktopAdd.jpg](boards/02-flow-editor/FlowDesktopAdd.jpg) | [FlowDesktopAdd.dc.html](canvas-src/FlowDesktopAdd.dc.html) |
| Desktop · dark · picking a minigame | 1440×900 | [FlowDesktopGames.jpg](boards/02-flow-editor/FlowDesktopGames.jpg) | [FlowDesktopGames.dc.html](canvas-src/FlowDesktopGames.dc.html) |
| Desktop · right-click a scene | 1440×900 | [FlowDesktopContext.jpg](boards/02-flow-editor/FlowDesktopContext.jpg) | [FlowDesktopContext.dc.html](canvas-src/FlowDesktopContext.dc.html) |
| Desktop · two scenes selected | 1440×900 | [FlowDesktopMulti.jpg](boards/02-flow-editor/FlowDesktopMulti.jpg) | [FlowDesktopMulti.dc.html](canvas-src/FlowDesktopMulti.dc.html) |
| Desktop · new, empty game | 1440×900 | [FlowDesktopEmpty.jpg](boards/02-flow-editor/FlowDesktopEmpty.jpg) | [FlowDesktopEmpty.dc.html](canvas-src/FlowDesktopEmpty.dc.html) |
| Phone · list view (interactive) | 390×844 | [FlowPhone.jpg](boards/02-flow-editor/FlowPhone.jpg) | [FlowPhone.dc.html](canvas-src/FlowPhone.dc.html) |
| Phone · scene sheet | 390×844 | [FlowPhoneScene.jpg](boards/02-flow-editor/FlowPhoneScene.jpg) | [FlowPhoneScene.dc.html](canvas-src/FlowPhoneScene.dc.html) |
| Phone · Add scene sheet | 390×844 | [FlowPhoneAdd.jpg](boards/02-flow-editor/FlowPhoneAdd.jpg) | [FlowPhoneAdd.dc.html](canvas-src/FlowPhoneAdd.dc.html) |
| Phone · dark · map view | 390×844 | [FlowPhoneMap.jpg](boards/02-flow-editor/FlowPhoneMap.jpg) | [FlowPhoneMap.dc.html](canvas-src/FlowPhoneMap.dc.html) |
| History: your edits, newest on top, back to any point | 1440×900 | [Ed_history.jpg](boards/02-flow-editor/Ed_history.jpg) | [Ed_history.dc.html](canvas-src/Ed_history.dc.html) |
| Save as prefab: the selected scenes + their connections | 1440×900 | [Ed_prefab.jpg](boards/02-flow-editor/Ed_prefab.jpg) | [Ed_prefab.dc.html](canvas-src/Ed_prefab.dc.html) |
| Dark · Route group: name and colour | 1440×900 | [Ed_group.jpg](boards/02-flow-editor/Ed_group.jpg) | [Ed_group.dc.html](canvas-src/Ed_group.dc.html) |
| Replace scene type (asks first, can be undone) | 1440×900 | [Ed_replace.jpg](boards/02-flow-editor/Ed_replace.jpg) | [Ed_replace.dc.html](canvas-src/Ed_replace.dc.html) |

## 03 Scene editor

| Board | Size | Image | Source |
|---|---|---|---|
| Desktop · quiz question 4 (interactive) | 1440×900 | [SceneDesktop.jpg](boards/03-scene-editor/SceneDesktop.jpg) | [SceneDesktop.dc.html](canvas-src/SceneDesktop.dc.html) |
| Desktop · phone preview · Players & time tab | 1440×900 | [SceneDesktopPhone.jpg](boards/03-scene-editor/SceneDesktopPhone.jpg) | [SceneDesktopPhone.dc.html](canvas-src/SceneDesktopPhone.dc.html) |
| Desktop · dark · notes · scene list folded to a rail | 1440×900 | [SceneDesktopNotes.jpg](boards/03-scene-editor/SceneDesktopNotes.jpg) | [SceneDesktopNotes.dc.html](canvas-src/SceneDesktopNotes.dc.html) |
| Phone · editing a question (interactive) | 390×844 | [ScenePhone.jpg](boards/03-scene-editor/ScenePhone.jpg) | [ScenePhone.dc.html](canvas-src/ScenePhone.dc.html) |
| Phone · go to a scene | 390×844 | [ScenePhoneScenes.jpg](boards/03-scene-editor/ScenePhoneScenes.jpg) | [ScenePhoneScenes.dc.html](canvas-src/ScenePhoneScenes.dc.html) |
| Text box selected (interactive): handles, toolbar, More options | 1440×900 | [SceneCanvas.jpg](boards/03-scene-editor/SceneCanvas.jpg) | [SceneCanvas.dc.html](canvas-src/SceneCanvas.dc.html) |
| Picture selected: rotate, snap guides, layer | 1440×900 | [SceneCanvasPicture.jpg](boards/03-scene-editor/SceneCanvasPicture.jpg) | [SceneCanvasPicture.dc.html](canvas-src/SceneCanvasPicture.dc.html) |
| Dark · answer selected: place freely | 1440×900 | [SceneCanvasAnswer.jpg](boards/03-scene-editor/SceneCanvasAnswer.jpg) | [SceneCanvasAnswer.dc.html](canvas-src/SceneCanvasAnswer.dc.html) |
| Media library (interactive): library · YouTube · trim | 1440×900 | [SceneMedia.jpg](boards/03-scene-editor/SceneMedia.jpg) | [SceneMedia.dc.html](canvas-src/SceneMedia.dc.html) |
| Media library · trim a song | 1440×900 | [SceneMediaTrim.jpg](boards/03-scene-editor/SceneMediaTrim.jpg) | [SceneMediaTrim.dc.html](canvas-src/SceneMediaTrim.dc.html) |
| Trim · Save as new song dialog | 1440×900 | [SceneMediaSave.jpg](boards/03-scene-editor/SceneMediaSave.jpg) | [SceneMediaSave.dc.html](canvas-src/SceneMediaSave.dc.html) |
| Trim · saved (toast with Undo) | 1440×900 | [SceneMediaSaved.jpg](boards/03-scene-editor/SceneMediaSaved.jpg) | [SceneMediaSaved.dc.html](canvas-src/SceneMediaSaved.dc.html) |
| Try this scene (interactive): tap an answer | 1440×900 | [SceneTry.jpg](boards/03-scene-editor/SceneTry.jpg) | [SceneTry.dc.html](canvas-src/SceneTry.dc.html) |
| Writing round (interactive: click scenes in the list) | 1440×900 | [SceneType.jpg](boards/03-scene-editor/SceneType.jpg) | [SceneType.dc.html](canvas-src/SceneType.dc.html) |
| Intro | 1440×900 | [SceneTypeIntro.jpg](boards/03-scene-editor/SceneTypeIntro.jpg) | [SceneTypeIntro.dc.html](canvas-src/SceneTypeIntro.dc.html) |
| Cutscene or info | 1440×900 | [SceneTypeInfo.jpg](boards/03-scene-editor/SceneTypeInfo.jpg) | [SceneTypeInfo.dc.html](canvas-src/SceneTypeInfo.dc.html) |
| Drawing round | 1440×900 | [SceneTypeDrawing.jpg](boards/03-scene-editor/SceneTypeDrawing.jpg) | [SceneTypeDrawing.dc.html](canvas-src/SceneTypeDrawing.dc.html) |
| Picture or video round | 1440×900 | [SceneTypeUpload.jpg](boards/03-scene-editor/SceneTypeUpload.jpg) | [SceneTypeUpload.dc.html](canvas-src/SceneTypeUpload.dc.html) |
| Put in order | 1440×900 | [SceneTypeOrder.jpg](boards/03-scene-editor/SceneTypeOrder.jpg) | [SceneTypeOrder.dc.html](canvas-src/SceneTypeOrder.dc.html) |
| Host-judged challenge | 1440×900 | [SceneTypeChallenge.jpg](boards/03-scene-editor/SceneTypeChallenge.jpg) | [SceneTypeChallenge.dc.html](canvas-src/SceneTypeChallenge.dc.html) |
| Vote on answers | 1440×900 | [SceneTypeVote.jpg](boards/03-scene-editor/SceneTypeVote.jpg) | [SceneTypeVote.dc.html](canvas-src/SceneTypeVote.dc.html) |
| Party choice | 1440×900 | [SceneTypeRoute.jpg](boards/03-scene-editor/SceneTypeRoute.jpg) | [SceneTypeRoute.dc.html](canvas-src/SceneTypeRoute.dc.html) |
| Pick teams · just pressed Add team: a new row, ready to type | 1440×900 | [SceneTypeTeams.jpg](boards/03-scene-editor/SceneTypeTeams.jpg) | [SceneTypeTeams.dc.html](canvas-src/SceneTypeTeams.dc.html) |
| Scoreboard | 1440×900 | [SceneTypeScoreboard.jpg](boards/03-scene-editor/SceneTypeScoreboard.jpg) | [SceneTypeScoreboard.dc.html](canvas-src/SceneTypeScoreboard.dc.html) |
| Dark · Minigame (uses the minigame standard below) | 1440×900 | [SceneTypeMinigame.jpg](boards/03-scene-editor/SceneTypeMinigame.jpg) | [SceneTypeMinigame.dc.html](canvas-src/SceneTypeMinigame.dc.html) |
| Minigame draw | 1440×900 | [SceneTypeDraw.jpg](boards/03-scene-editor/SceneTypeDraw.jpg) | [SceneTypeDraw.dc.html](canvas-src/SceneTypeDraw.dc.html) |
| Dark · Head-to-head duel | 1440×900 | [SceneTypeDuel.jpg](boards/03-scene-editor/SceneTypeDuel.jpg) | [SceneTypeDuel.dc.html](canvas-src/SceneTypeDuel.dc.html) |
| Wheel of fortune | 1440×900 | [SceneTypeWheel.jpg](boards/03-scene-editor/SceneTypeWheel.jpg) | [SceneTypeWheel.dc.html](canvas-src/SceneTypeWheel.dc.html) |
| Minigame scene · Game tab (interactive: Change game…, tabs) | 1440×900 | [Minigame.jpg](boards/03-scene-editor/Minigame.jpg) | [Minigame.dc.html](canvas-src/Minigame.dc.html) |
| Minigame · Points tab (Count the Dots) | 1440×900 | [MinigamePoints.jpg](boards/03-scene-editor/MinigamePoints.jpg) | [MinigamePoints.dc.html](canvas-src/MinigamePoints.dc.html) |
| Dark · Minigame · Players & time tab (Hangman) | 1440×900 | [MinigamePlay.jpg](boards/03-scene-editor/MinigamePlay.jpg) | [MinigamePlay.dc.html](canvas-src/MinigamePlay.dc.html) |
| The standard applied to all 19 minigames | 1880×2140 | [MinigameSpec.jpg](boards/03-scene-editor/MinigameSpec.jpg) | [MinigameSpec.dc.html](canvas-src/MinigameSpec.dc.html) |
| Component · one minigame setting | 340×80 | [MinigameRule.jpg](boards/03-scene-editor/MinigameRule.jpg) | [MinigameRule.dc.html](canvas-src/MinigameRule.dc.html) |
| Vote · Points tab | 1440×900 | [SceneTypeVotePoints.jpg](boards/03-scene-editor/SceneTypeVotePoints.jpg) | [SceneTypeVotePoints.dc.html](canvas-src/SceneTypeVotePoints.dc.html) |
| Picture round · Players & time tab | 1440×900 | [SceneTypeUploadPlay.jpg](boards/03-scene-editor/SceneTypeUploadPlay.jpg) | [SceneTypeUploadPlay.dc.html](canvas-src/SceneTypeUploadPlay.dc.html) |
| Dark · Pick teams · Notes tab | 1440×900 | [SceneTypeTeamsNotes.jpg](boards/03-scene-editor/SceneTypeTeamsNotes.jpg) | [SceneTypeTeamsNotes.dc.html](canvas-src/SceneTypeTeamsNotes.dc.html) |
| Draw the Graph · pick a graph, the graph holds the settings | 1440×900 | [MinigameGraph.jpg](boards/03-scene-editor/MinigameGraph.jpg) | [MinigameGraph.dc.html](canvas-src/MinigameGraph.dc.html) |
| Choose a graph (interactive): library, preview, new graph | 1440×900 | [GraphLibrary.jpg](boards/03-scene-editor/GraphLibrary.jpg) | [GraphLibrary.dc.html](canvas-src/GraphLibrary.dc.html) |
| Dark · Edit a graph: question, labels, data, cutoff, source | 1440×900 | [GraphLibraryEdit.jpg](boards/03-scene-editor/GraphLibraryEdit.jpg) | [GraphLibraryEdit.dc.html](canvas-src/GraphLibraryEdit.dc.html) |
| Music tab · same on every scene | 1440×900 | [MinigameMusic.jpg](boards/03-scene-editor/MinigameMusic.jpg) | [MinigameMusic.dc.html](canvas-src/MinigameMusic.dc.html) |
| Phone · any scene type (interactive: ‹ › and tabs) | 390×844 | [ScenePhoneType.jpg](boards/03-scene-editor/ScenePhoneType.jpg) | [ScenePhoneType.dc.html](canvas-src/ScenePhoneType.dc.html) |
| Phone · party choice, Deciding tab | 390×844 | [ScenePhoneRoute.jpg](boards/03-scene-editor/ScenePhoneRoute.jpg) | [ScenePhoneRoute.dc.html](canvas-src/ScenePhoneRoute.dc.html) |
| Phone · dark · Music tab | 390×844 | [ScenePhoneMusic.jpg](boards/03-scene-editor/ScenePhoneMusic.jpg) | [ScenePhoneMusic.dc.html](canvas-src/ScenePhoneMusic.dc.html) |
| Phone · pick a file (interactive) | 390×844 | [PhoneMediaTry.jpg](boards/03-scene-editor/PhoneMediaTry.jpg) | [PhoneMediaTry.dc.html](canvas-src/PhoneMediaTry.dc.html) |
| Phone · Try it (interactive: tap an answer) | 390×844 | [PhoneTry.jpg](boards/03-scene-editor/PhoneTry.jpg) | [PhoneTry.dc.html](canvas-src/PhoneTry.dc.html) |
| Phone · translate one text at a time (interactive) | 390×844 | [TranslationsPhone.jpg](boards/03-scene-editor/TranslationsPhone.jpg) | [TranslationsPhone.dc.html](canvas-src/TranslationsPhone.dc.html) |
| Languages: side-by-side translation (interactive) | 1440×900 | [Translations.jpg](boards/03-scene-editor/Translations.jpg) | [Translations.dc.html](canvas-src/Translations.dc.html) |
| + Add a language → pick one; it gets its own tab | 1440×900 | [TranslationsAddLang.jpg](boards/03-scene-editor/TranslationsAddLang.jpg) | [TranslationsAddLang.dc.html](canvas-src/TranslationsAddLang.dc.html) |
| Add answer → an empty 5th answer, ready to type | 1440×900 | [SceneDesktopAddAnswer.jpg](boards/03-scene-editor/SceneDesktopAddAnswer.jpg) | [SceneDesktopAddAnswer.dc.html](canvas-src/SceneDesktopAddAnswer.dc.html) |
| Speed run · Customize course: tap squares for walls | 1440×900 | [Ed_course.jpg](boards/03-scene-editor/Ed_course.jpg) | [Ed_course.dc.html](canvas-src/Ed_course.dc.html) |
| Dark · Course with no path to the flag: Apply is off | 1440×900 | [Ed_courseBlocked.jpg](boards/03-scene-editor/Ed_courseBlocked.jpg) | [Ed_courseBlocked.dc.html](canvas-src/Ed_courseBlocked.dc.html) |
| Brick Rally · Edit map: paint bricks and tough bricks | 1440×900 | [Ed_brick.jpg](boards/03-scene-editor/Ed_brick.jpg) | [Ed_brick.dc.html](canvas-src/Ed_brick.dc.html) |
| Head-to-head · Configure 8-ball pool: Match, Table, Points | 1440×900 | [Ed_pool.jpg](boards/03-scene-editor/Ed_pool.jpg) | [Ed_pool.dc.html](canvas-src/Ed_pool.dc.html) |

## 04 Look & feel

| Board | Size | Image | Source |
|---|---|---|---|
| Desktop · Style presets (interactive: every part, preview, moments) | 1440×900 | [LookDesktop.jpg](boards/04-look-feel/LookDesktop.jpg) | [LookDesktop.dc.html](canvas-src/LookDesktop.dc.html) |
| Colours · contrast check warns (Bright & playful) | 1440×900 | [LookDesktopColours.jpg](boards/04-look-feel/LookDesktopColours.jpg) | [LookDesktopColours.dc.html](canvas-src/LookDesktopColours.dc.html) |
| Shapes & background · phone preview (Neon night) | 1440×900 | [LookDesktopNeon.jpg](boards/04-look-feel/LookDesktopNeon.jpg) | [LookDesktopNeon.dc.html](canvas-src/LookDesktopNeon.dc.html) |
| Timer & sliders (Retro arcade) | 1440×900 | [LookDesktopTimer.jpg](boards/04-look-feel/LookDesktopTimer.jpg) | [LookDesktopTimer.dc.html](canvas-src/LookDesktopTimer.dc.html) |
| Dark · Answer marks · results moment (Ocean) | 1440×900 | [LookDesktopMarks.jpg](boards/04-look-feel/LookDesktopMarks.jpg) | [LookDesktopMarks.dc.html](canvas-src/LookDesktopMarks.dc.html) |
| Texts · own words per moment (Pub quiz) | 1440×900 | [LookDesktopTexts.jpg](boards/04-look-feel/LookDesktopTexts.jpg) | [LookDesktopTexts.dc.html](canvas-src/LookDesktopTexts.dc.html) |
| Dark · Animations · only this scene (Space) | 1440×900 | [LookDesktopMotion.jpg](boards/04-look-feel/LookDesktopMotion.jpg) | [LookDesktopMotion.dc.html](canvas-src/LookDesktopMotion.dc.html) |
| Phone · Look home (interactive: tap a part) | 390×844 | [LookPhone.jpg](boards/04-look-feel/LookPhone.jpg) | [LookPhone.dc.html](canvas-src/LookPhone.dc.html) |
| Phone · Colours | 390×844 | [LookPhoneColours.jpg](boards/04-look-feel/LookPhoneColours.jpg) | [LookPhoneColours.dc.html](canvas-src/LookPhoneColours.dc.html) |
| Phone · dark · Styles | 390×844 | [LookPhoneStyle.jpg](boards/04-look-feel/LookPhoneStyle.jpg) | [LookPhoneStyle.dc.html](canvas-src/LookPhoneStyle.dc.html) |
| + Save this look as a style → name it, then it shows under Yours | 1440×900 | [LookDesktopSaveStyle.jpg](boards/04-look-feel/LookDesktopSaveStyle.jpg) | [LookDesktopSaveStyle.dc.html](canvas-src/LookDesktopSaveStyle.dc.html) |
| + answer colour → a 5th colour, selected for picking | 1440×900 | [LookDesktopAddColour.jpg](boards/04-look-feel/LookDesktopAddColour.jpg) | [LookDesktopAddColour.dc.html](canvas-src/LookDesktopAddColour.dc.html) |
| Fonts · the look’s two fonts, then headings, body text and small text | 4890×936 | [LookDesktopFonts.jpg](boards/04-look-feel/LookDesktopFonts.jpg) | [LookDesktopFonts.dc.html](canvas-src/LookDesktopFonts.dc.html) |

## 05 Editor dialogs

| Board | Size | Image | Source |
|---|---|---|---|
| The p. menu: every dialog below opens from here (interactive) | 1440×900 | [DlgMenu.jpg](boards/05-editor-dialogs/DlgMenu.jpg) | [DlgMenu.dc.html](canvas-src/DlgMenu.dc.html) |
| Phone · the same menu as a sheet | 390×844 | [DlgPhoneMenu.jpg](boards/05-editor-dialogs/DlgPhoneMenu.jpg) | [DlgPhoneMenu.dc.html](canvas-src/DlgPhoneMenu.dc.html) |
| Game settings · General (interactive: every tab) | 1440×900 | [EditorDialog.jpg](boards/05-editor-dialogs/EditorDialog.jpg) | [EditorDialog.dc.html](canvas-src/EditorDialog.dc.html) |
| Dark · Teams | 1440×900 | [DlgTeams.jpg](boards/05-editor-dialogs/DlgTeams.jpg) | [DlgTeams.dc.html](canvas-src/DlgTeams.dc.html) |
| Room: toggles with their own settings underneath | 1440×900 | [DlgRoom.jpg](boards/05-editor-dialogs/DlgRoom.jpg) | [DlgRoom.dc.html](canvas-src/DlgRoom.dc.html) |
| Side games | 1440×900 | [DlgSide.jpg](boards/05-editor-dialogs/DlgSide.jpg) | [DlgSide.dc.html](canvas-src/DlgSide.dc.html) |
| Reactions & sounds | 1440×900 | [DlgParty.jpg](boards/05-editor-dialogs/DlgParty.jpg) | [DlgParty.dc.html](canvas-src/DlgParty.dc.html) |
| Wheels of fortune | 1440×900 | [DlgWheels.jpg](boards/05-editor-dialogs/DlgWheels.jpg) | [DlgWheels.dc.html](canvas-src/DlgWheels.dc.html) |
| Dark · End awards: order, own titles | 1440×900 | [DlgAwards.jpg](boards/05-editor-dialogs/DlgAwards.jpg) | [DlgAwards.dc.html](canvas-src/DlgAwards.dc.html) |
| Share & invite: search, roles, link | 1440×900 | [DlgShare.jpg](boards/05-editor-dialogs/DlgShare.jpg) | [DlgShare.dc.html](canvas-src/DlgShare.dc.html) |
| Versions (interactive: Go back) | 1440×900 | [DlgVersions.jpg](boards/05-editor-dialogs/DlgVersions.jpg) | [DlgVersions.dc.html](canvas-src/DlgVersions.dc.html) |
| Dark · Go back to a version? | 1440×900 | [DlgVersionsBack.jpg](boards/05-editor-dialogs/DlgVersionsBack.jpg) | [DlgVersionsBack.dc.html](canvas-src/DlgVersionsBack.dc.html) |
| Copy or export · Export as text | 1440×900 | [DlgExport.jpg](boards/05-editor-dialogs/DlgExport.jpg) | [DlgExport.dc.html](canvas-src/DlgExport.dc.html) |
| Dark · Copy or export · Make a copy | 1440×900 | [DlgCopy.jpg](boards/05-editor-dialogs/DlgCopy.jpg) | [DlgCopy.dc.html](canvas-src/DlgCopy.dc.html) |
| Help · Keyboard · Windows keys (interactive) | 1440×900 | [DlgHelp.jpg](boards/05-editor-dialogs/DlgHelp.jpg) | [DlgHelp.dc.html](canvas-src/DlgHelp.dc.html) |
| Dark · Help · Getting around | 1440×900 | [DlgHelpAround.jpg](boards/05-editor-dialogs/DlgHelpAround.jpg) | [DlgHelpAround.dc.html](canvas-src/DlgHelpAround.dc.html) |
| Wheel test spin (interactive: Spin) | 1440×900 | [DlgWheelTest.jpg](boards/05-editor-dialogs/DlgWheelTest.jpg) | [DlgWheelTest.dc.html](canvas-src/DlgWheelTest.dc.html) |
| Phone · Game settings (interactive: tap a part) | 390×844 | [EditorDialogPhone.jpg](boards/05-editor-dialogs/EditorDialogPhone.jpg) | [EditorDialogPhone.dc.html](canvas-src/EditorDialogPhone.dc.html) |
| Phone · Room settings | 390×844 | [DlgPhoneRoom.jpg](boards/05-editor-dialogs/DlgPhoneRoom.jpg) | [DlgPhoneRoom.dc.html](canvas-src/DlgPhoneRoom.dc.html) |
| Phone · Share & invite | 390×844 | [DlgPhoneShare.jpg](boards/05-editor-dialogs/DlgPhoneShare.jpg) | [DlgPhoneShare.dc.html](canvas-src/DlgPhoneShare.dc.html) |
| Phone · dark · Versions | 390×844 | [DlgPhoneVersions.jpg](boards/05-editor-dialogs/DlgPhoneVersions.jpg) | [DlgPhoneVersions.dc.html](canvas-src/DlgPhoneVersions.dc.html) |
| Phone · Help · touch gestures | 390×844 | [DlgPhoneHelp.jpg](boards/05-editor-dialogs/DlgPhoneHelp.jpg) | [DlgPhoneHelp.dc.html](canvas-src/DlgPhoneHelp.dc.html) |
| Dark · Add an award… → picker of award kinds (in use ones greyed) | 1440×900 | [DlgAwardsAdd.jpg](boards/05-editor-dialogs/DlgAwardsAdd.jpg) | [DlgAwardsAdd.dc.html](canvas-src/DlgAwardsAdd.dc.html) |
| Add songs from the library → pick several, then Add 2 songs | 1440×900 | [DlgMusicAdd.jpg](boards/05-editor-dialogs/DlgMusicAdd.jpg) | [DlgMusicAdd.dc.html](canvas-src/DlgMusicAdd.dc.html) |
| Add a sound → built-in or from your library, listen first | 1440×900 | [DlgSoundAdd.jpg](boards/05-editor-dialogs/DlgSoundAdd.jpg) | [DlgSoundAdd.dc.html](canvas-src/DlgSoundAdd.dc.html) |
| Add another Pick teams scene → choose where it goes | 1440×900 | [DlgTeamsAdd.jpg](boards/05-editor-dialogs/DlgTeamsAdd.jpg) | [DlgTeamsAdd.dc.html](canvas-src/DlgTeamsAdd.dc.html) |
| Dark · + Wheel → a new wheel with 3 sample entries, selected | 1440×900 | [DlgWheelNew.jpg](boards/05-editor-dialogs/DlgWheelNew.jpg) | [DlgWheelNew.dc.html](canvas-src/DlgWheelNew.dc.html) |
| + Entry → an empty entry, ready to type | 1440×900 | [DlgEntryNew.jpg](boards/05-editor-dialogs/DlgEntryNew.jpg) | [DlgEntryNew.dc.html](canvas-src/DlgEntryNew.dc.html) |
| Dark · Make your own award… → name, emoji, who gets it | 1440×900 | [DlgAwardsCustom.jpg](boards/05-editor-dialogs/DlgAwardsCustom.jpg) | [DlgAwardsCustom.dc.html](canvas-src/DlgAwardsCustom.dc.html) |

## 06 Join screen

| Board | Size | Image | Source |
|---|---|---|---|
| Phone · Enter the code (interactive) | 390×844 | [JoinPhone.jpg](boards/06-join-screen/JoinPhone.jpg) | [JoinPhone.dc.html](canvas-src/JoinPhone.dc.html) |
| Phone · Typing the code | 390×844 | [JoinPhoneTyping.jpg](boards/06-join-screen/JoinPhoneTyping.jpg) | [JoinPhoneTyping.dc.html](canvas-src/JoinPhoneTyping.dc.html) |
| Phone · From the QR code: just a name (interactive) | 390×844 | [JoinPhoneQr.jpg](boards/06-join-screen/JoinPhoneQr.jpg) | [JoinPhoneQr.dc.html](canvas-src/JoinPhoneQr.dc.html) |
| Phone · Wrong code | 390×844 | [JoinPhoneNoRoom.jpg](boards/06-join-screen/JoinPhoneNoRoom.jpg) | [JoinPhoneNoRoom.dc.html](canvas-src/JoinPhoneNoRoom.dc.html) |
| Phone · Name taken: played before? | 390×844 | [JoinPhoneTaken.jpg](boards/06-join-screen/JoinPhoneTaken.jpg) | [JoinPhoneTaken.dc.html](canvas-src/JoinPhoneTaken.dc.html) |
| Phone · Asking the host | 390×844 | [JoinPhoneAsking.jpg](boards/06-join-screen/JoinPhoneAsking.jpg) | [JoinPhoneAsking.dc.html](canvas-src/JoinPhoneAsking.dc.html) |
| Phone · This phone is already you | 390×844 | [JoinPhoneLinked.jpg](boards/06-join-screen/JoinPhoneLinked.jpg) | [JoinPhoneLinked.dc.html](canvas-src/JoinPhoneLinked.dc.html) |
| Desktop · Join from a laptop | 1440×900 | [JoinDesktop.jpg](boards/06-join-screen/JoinDesktop.jpg) | [JoinDesktop.dc.html](canvas-src/JoinDesktop.dc.html) |
| Desktop · Joining (dark) | 1440×900 | [JoinDesktopDark.jpg](boards/06-join-screen/JoinDesktopDark.jpg) | [JoinDesktopDark.dc.html](canvas-src/JoinDesktopDark.dc.html) |

## 07 Key & seat reclaim

| Board | Size | Image | Source |
|---|---|---|---|
| Phone · New personal code (shown once) | 390×844 | [KeyWelcome.jpg](boards/07-key-seat-reclaim/KeyWelcome.jpg) | [KeyWelcome.dc.html](canvas-src/KeyWelcome.dc.html) |
| Phone · Sign in with a key (interactive) | 390×844 | [KeySignIn.jpg](boards/07-key-seat-reclaim/KeySignIn.jpg) | [KeySignIn.dc.html](canvas-src/KeySignIn.dc.html) |
| Phone · Key doesn’t work | 390×844 | [KeyWrong.jpg](boards/07-key-seat-reclaim/KeyWrong.jpg) | [KeyWrong.dc.html](canvas-src/KeyWrong.dc.html) |
| Phone · This phone now plays as Dinny | 390×844 | [KeyLinked.jpg](boards/07-key-seat-reclaim/KeyLinked.jpg) | [KeyLinked.dc.html](canvas-src/KeyLinked.dc.html) |
| Phone · Take over your seat (interactive) | 390×844 | [SeatReclaim.jpg](boards/07-key-seat-reclaim/SeatReclaim.jpg) | [SeatReclaim.dc.html](canvas-src/SeatReclaim.dc.html) |
| Phone · Waiting for the host | 390×844 | [SeatWaiting.jpg](boards/07-key-seat-reclaim/SeatWaiting.jpg) | [SeatWaiting.dc.html](canvas-src/SeatWaiting.dc.html) |
| Phone · No free seat | 390×844 | [SeatNone.jpg](boards/07-key-seat-reclaim/SeatNone.jpg) | [SeatNone.dc.html](canvas-src/SeatNone.dc.html) |

## 08 Look builder

| Board | Size | Image | Source |
|---|---|---|---|
| Phone · Character · Body (interactive) | 390×844 | [LookChar.jpg](boards/08-look-builder/LookChar.jpg) | [LookChar.dc.html](canvas-src/LookChar.dc.html) |
| Phone · Character · Colour (interactive) | 390×844 | [LookColour.jpg](boards/08-look-builder/LookColour.jpg) | [LookColour.dc.html](canvas-src/LookColour.dc.html) |
| Phone · Character · Hat (interactive) | 390×844 | [LookHat.jpg](boards/08-look-builder/LookHat.jpg) | [LookHat.dc.html](canvas-src/LookHat.dc.html) |
| Phone · Photo | 390×844 | [LookPhoto.jpg](boards/08-look-builder/LookPhoto.jpg) | [LookPhoto.dc.html](canvas-src/LookPhoto.dc.html) |
| Phone · Photo · sending | 390×844 | [LookPhotoSending.jpg](boards/08-look-builder/LookPhotoSending.jpg) | [LookPhotoSending.dc.html](canvas-src/LookPhotoSending.dc.html) |
| Phone · Draw your picture | 390×844 | [LookDraw.jpg](boards/08-look-builder/LookDraw.jpg) | [LookDraw.dc.html](canvas-src/LookDraw.dc.html) |

## 09 Patch notes

| Board | Size | Image | Source |
|---|---|---|---|
| Desktop · What’s new (interactive search and filters) | 1440×900 | [PatchDesktop.jpg](boards/09-patch-notes/PatchDesktop.jpg) | [PatchDesktop.dc.html](canvas-src/PatchDesktop.dc.html) |
| Desktop · Filtered to Host | 1440×900 | [PatchDesktopHost.jpg](boards/09-patch-notes/PatchDesktopHost.jpg) | [PatchDesktopHost.dc.html](canvas-src/PatchDesktopHost.dc.html) |
| Phone · What’s new (interactive) | 390×844 | [PatchPhone.jpg](boards/09-patch-notes/PatchPhone.jpg) | [PatchPhone.dc.html](canvas-src/PatchPhone.dc.html) |
| Phone · Search with no results | 390×844 | [PatchEmpty.jpg](boards/09-patch-notes/PatchEmpty.jpg) | [PatchEmpty.dc.html](canvas-src/PatchEmpty.dc.html) |

## 10 Feedback

| Board | Size | Image | Source |
|---|---|---|---|
| Desktop · Floating Feedback button | 1440×900 | [FbButton.jpg](boards/10-feedback/FbButton.jpg) | [FbButton.dc.html](canvas-src/FbButton.dc.html) |
| Desktop · Point at something | 1440×900 | [FbPicking.jpg](boards/10-feedback/FbPicking.jpg) | [FbPicking.dc.html](canvas-src/FbPicking.dc.html) |
| Desktop · Panel: something is broken (interactive) | 1440×900 | [FbPanel.jpg](boards/10-feedback/FbPanel.jpg) | [FbPanel.dc.html](canvas-src/FbPanel.dc.html) |
| Desktop · Panel: an idea, nothing pointed at yet | 1440×900 | [FbIdea.jpg](boards/10-feedback/FbIdea.jpg) | [FbIdea.dc.html](canvas-src/FbIdea.dc.html) |
| Desktop · Sent | 1440×900 | [FbSent.jpg](boards/10-feedback/FbSent.jpg) | [FbSent.dc.html](canvas-src/FbSent.dc.html) |
| Phone · Button | 390×844 | [FbPhoneButton.jpg](boards/10-feedback/FbPhoneButton.jpg) | [FbPhoneButton.dc.html](canvas-src/FbPhoneButton.dc.html) |
| Phone · Tap what it’s about | 390×844 | [FbPhonePicking.jpg](boards/10-feedback/FbPhonePicking.jpg) | [FbPhonePicking.dc.html](canvas-src/FbPhonePicking.dc.html) |
| Phone · Sheet (interactive) | 390×844 | [FbPhonePanel.jpg](boards/10-feedback/FbPhonePanel.jpg) | [FbPhonePanel.dc.html](canvas-src/FbPhonePanel.dc.html) |

## 11 Loading & errors

| Board | Size | Image | Source |
|---|---|---|---|
| Phone · Page loader | 390×844 | [StLoader.jpg](boards/11-loading-errors/StLoader.jpg) | [StLoader.dc.html](canvas-src/StLoader.dc.html) |
| Phone · Loading slowly | 390×844 | [StSlow.jpg](boards/11-loading-errors/StSlow.jpg) | [StSlow.dc.html](canvas-src/StSlow.dc.html) |
| Phone · This page did not load | 390×844 | [StFailed.jpg](boards/11-loading-errors/StFailed.jpg) | [StFailed.dc.html](canvas-src/StFailed.dc.html) |
| Phone · Room closed | 390×844 | [StRoomGone.jpg](boards/11-loading-errors/StRoomGone.jpg) | [StRoomGone.dc.html](canvas-src/StRoomGone.dc.html) |
| Phone · Seat taken on another phone | 390×844 | [StDenied.jpg](boards/11-loading-errors/StDenied.jpg) | [StDenied.dc.html](canvas-src/StDenied.dc.html) |
| Phone · No connection during a round | 390×844 | [StOffline.jpg](boards/11-loading-errors/StOffline.jpg) | [StOffline.dc.html](canvas-src/StOffline.dc.html) |
| Phone · Toasts | 390×844 | [StToastsPhone.jpg](boards/11-loading-errors/StToastsPhone.jpg) | [StToastsPhone.dc.html](canvas-src/StToastsPhone.dc.html) |
| Desktop · Loading the host menu | 1440×900 | [StSkeleton.jpg](boards/11-loading-errors/StSkeleton.jpg) | [StSkeleton.dc.html](canvas-src/StSkeleton.dc.html) |
| Desktop · This page did not load | 1440×900 | [StFailedDesktop.jpg](boards/11-loading-errors/StFailedDesktop.jpg) | [StFailedDesktop.dc.html](canvas-src/StFailedDesktop.dc.html) |
| Desktop · Not found (dark) | 1440×900 | [StNotFound.jpg](boards/11-loading-errors/StNotFound.jpg) | [StNotFound.dc.html](canvas-src/StNotFound.dc.html) |
| Desktop · Toasts | 1440×900 | [StToastsDesktop.jpg](boards/11-loading-errors/StToastsDesktop.jpg) | [StToastsDesktop.dc.html](canvas-src/StToastsDesktop.dc.html) |
| Shared screen · Reconnecting, still joinable | 1440×810 | [StTv.jpg](boards/11-loading-errors/StTv.jpg) | [StTv.dc.html](canvas-src/StTv.dc.html) |

## 12–14 Host menu, your games & owner nav

| Board | Size | Image | Source |
|---|---|---|---|
| Host a game · your version selected (interactive: rooms, filters, cards) | 1440×900 | [Host.jpg](boards/12-14-host-menu-your-games-owner-nav/Host.jpg) | [Host.dc.html](canvas-src/Host.dc.html) |
| Host a game · nothing selected: 4 columns | 1440×900 | [HostNoSel.jpg](boards/12-14-host-menu-your-games-owner-nav/HostNoSel.jpg) | [HostNoSel.dc.html](canvas-src/HostNoSel.dc.html) |
| A built-in game selected: Make your own version | 1440×900 | [HostBar.jpg](boards/12-14-host-menu-your-games-owner-nav/HostBar.jpg) | [HostBar.dc.html](canvas-src/HostBar.dc.html) |
| Dark · Close a room? (asks first) | 1440×900 | [HostClose.jpg](boards/12-14-host-menu-your-games-owner-nav/HostClose.jpg) | [HostClose.dc.html](canvas-src/HostClose.dc.html) |
| Your games (interactive: problems, New game, Import) | 1440×900 | [HostGames.jpg](boards/12-14-host-menu-your-games-owner-nav/HostGames.jpg) | [HostGames.dc.html](canvas-src/HostGames.dc.html) |
| New game → name it, start blank or from a copy | 1440×900 | [HostNew.jpg](boards/12-14-host-menu-your-games-owner-nav/HostNew.jpg) | [HostNew.dc.html](canvas-src/HostNew.dc.html) |
| Dark · Import from text → steps on the left, paste on the right | 1440×900 | [HostImport.jpg](boards/12-14-host-menu-your-games-owner-nav/HostImport.jpg) | [HostImport.dc.html](canvas-src/HostImport.dc.html) |
| Phone · Host a game (interactive) | 390×844 | [HostPhone.jpg](boards/12-14-host-menu-your-games-owner-nav/HostPhone.jpg) | [HostPhone.dc.html](canvas-src/HostPhone.dc.html) |
| Phone · game sheet: Open room | 390×844 | [HostPhoneGame.jpg](boards/12-14-host-menu-your-games-owner-nav/HostPhoneGame.jpg) | [HostPhoneGame.dc.html](canvas-src/HostPhoneGame.dc.html) |
| Phone · dark · Your games | 390×844 | [HostPhoneGames.jpg](boards/12-14-host-menu-your-games-owner-nav/HostPhoneGames.jpg) | [HostPhoneGames.dc.html](canvas-src/HostPhoneGames.dc.html) |
| Phone · New game sheet | 390×844 | [HostPhoneNew.jpg](boards/12-14-host-menu-your-games-owner-nav/HostPhoneNew.jpg) | [HostPhoneNew.dc.html](canvas-src/HostPhoneNew.dc.html) |
| Phone · dark · Import from text | 390×844 | [HostPhoneImport.jpg](boards/12-14-host-menu-your-games-owner-nav/HostPhoneImport.jpg) | [HostPhoneImport.dc.html](canvas-src/HostPhoneImport.dc.html) |
| Full guide · Full example: code and the game it makes, linked (interactive) | 1440×900 | [Guide.jpg](boards/12-14-host-menu-your-games-owner-nav/Guide.jpg) | [Guide.dc.html](canvas-src/Guide.dc.html) |
| Full guide · Scene types: what each is, fields to use | 1440×900 | [GuideTypes.jpg](boards/12-14-host-menu-your-games-owner-nav/GuideTypes.jpg) | [GuideTypes.dc.html](canvas-src/GuideTypes.dc.html) |
| Dark · Full guide · How it works | 1440×900 | [GuideHow.jpg](boards/12-14-host-menu-your-games-owner-nav/GuideHow.jpg) | [GuideHow.dc.html](canvas-src/GuideHow.dc.html) |
| Phone · Full example | 390×844 | [GuidePhone.jpg](boards/12-14-host-menu-your-games-owner-nav/GuidePhone.jpg) | [GuidePhone.dc.html](canvas-src/GuidePhone.dc.html) |
| Phone · dark · Teams with a code snippet | 390×844 | [GuidePhoneTeams.jpg](boards/12-14-host-menu-your-games-owner-nav/GuidePhoneTeams.jpg) | [GuidePhoneTeams.dc.html](canvas-src/GuidePhoneTeams.dc.html) |

## 15 Lobby

| Board | Size | Image | Source |
|---|---|---|---|
| Shared screen · 9 players (layout; colours come from the game’s style) | 1440×810 | [Lobby.jpg](boards/15-lobby/Lobby.jpg) | [Lobby.dc.html](canvas-src/Lobby.dc.html) |
| Host screen · players, checks, Start the game (interactive) | 1440×900 | [LobbyHost.jpg](boards/15-lobby/LobbyHost.jpg) | [LobbyHost.dc.html](canvas-src/LobbyHost.dc.html) |
| Dark · Host: “Is this Noor?” request + manage a player | 1440×900 | [LobbyHostRequest.jpg](boards/15-lobby/LobbyHostRequest.jpg) | [LobbyHostRequest.dc.html](canvas-src/LobbyHostRequest.dc.html) |
| Player phone · You’re in + side games · calm default look | 390×844 | [LobbyPhone.jpg](boards/15-lobby/LobbyPhone.jpg) | [LobbyPhone.dc.html](canvas-src/LobbyPhone.dc.html) |
| Host on a phone · code, checks, big Start (interactive) | 390×844 | [LobbyHostPhone.jpg](boards/15-lobby/LobbyHostPhone.jpg) | [LobbyHostPhone.dc.html](canvas-src/LobbyHostPhone.dc.html) |
| Host on a phone · dark · players sheet with request | 390×844 | [LobbyHostPhonePlayers.jpg](boards/15-lobby/LobbyHostPhonePlayers.jpg) | [LobbyHostPhonePlayers.dc.html](canvas-src/LobbyHostPhonePlayers.dc.html) |
| 18 players · smaller seats, 5 a row (in the Party look, for comparison) | 1440×810 | [LobbyTv18.jpg](boards/15-lobby/LobbyTv18.jpg) | [LobbyTv18.dc.html](canvas-src/LobbyTv18.dc.html) |
| 30 players · 6 seats a row, join panel narrows | 1440×810 | [LobbyTv30.jpg](boards/15-lobby/LobbyTv30.jpg) | [LobbyTv30.dc.html](canvas-src/LobbyTv30.dc.html) |
| Host · 120 players: 3 columns, search + filters, list scrolls | 1440×900 | [LobbyHost30.jpg](boards/15-lobby/LobbyHost30.jpg) | [LobbyHost30.dc.html](canvas-src/LobbyHost30.dc.html) |
| Player phone · More: everything the dock can’t fit | 390×844 | [LobbyPhoneMore.jpg](boards/15-lobby/LobbyPhoneMore.jpg) | [LobbyPhoneMore.dc.html](canvas-src/LobbyPhoneMore.dc.html) |
| Player phone · 18 players · Clean look | 390×844 | [LobbyPhoneClean.jpg](boards/15-lobby/LobbyPhoneClean.jpg) | [LobbyPhoneClean.dc.html](canvas-src/LobbyPhoneClean.dc.html) |
| Over 30 · seats turn into a wall of name chips, newest first, “and 72 more” | 1440×810 | [LobbyTv120.jpg](boards/15-lobby/LobbyTv120.jpg) | [LobbyTv120.dc.html](canvas-src/LobbyTv120.dc.html) |
| Player phone · All side games: a list with filters; a game can be solo and against someone | 390×844 | [LobbyPhoneGames.jpg](boards/15-lobby/LobbyPhoneGames.jpg) | [LobbyPhoneGames.dc.html](canvas-src/LobbyPhoneGames.dc.html) |

## 16 Host controls

| Board | Size | Image | Source |
|---|---|---|---|
| Answering · one big next step, time tools, 7 of 9 answered (interactive: click the big button) | 1440×900 | [HostRoom.jpg](boards/16-host-controls/HostRoom.jpg) | [HostRoom.dc.html](canvas-src/HostRoom.dc.html) |
| Answers closed · More menu · Players tab | 1440×900 | [HostRoomClosed.jpg](boards/16-host-controls/HostRoomClosed.jpg) | [HostRoomClosed.dc.html](canvas-src/HostRoomClosed.dc.html) |
| Dark · Revealed · Music tab · Saved toast | 1440×900 | [HostRoomRevealed.jpg](boards/16-host-controls/HostRoomRevealed.jpg) | [HostRoomRevealed.dc.html](canvas-src/HostRoomRevealed.dc.html) |
| Set the time · Settings tab (live room settings) | 1440×900 | [HostRoomTime.jpg](boards/16-host-controls/HostRoomTime.jpg) | [HostRoomTime.dc.html](canvas-src/HostRoomTime.dc.html) |
| Dark · Paused · Back to the lobby? (asks first) | 1440×900 | [HostRoomLobby.jpg](boards/16-host-controls/HostRoomLobby.jpg) | [HostRoomLobby.dc.html](canvas-src/HostRoomLobby.dc.html) |
| Slow connection: “Not confirmed yet”, action kept | 1440×900 | [HostRoomRetry.jpg](boards/16-host-controls/HostRoomRetry.jpg) | [HostRoomRetry.dc.html](canvas-src/HostRoomRetry.dc.html) |
| Host on a phone · answering (interactive) | 390×844 | [HostRoomPhone.jpg](boards/16-host-controls/HostRoomPhone.jpg) | [HostRoomPhone.dc.html](canvas-src/HostRoomPhone.dc.html) |
| Host on a phone · More: time + round tools sheet | 390×844 | [HostRoomPhoneTools.jpg](boards/16-host-controls/HostRoomPhoneTools.jpg) | [HostRoomPhoneTools.dc.html](canvas-src/HostRoomPhoneTools.dc.html) |
| Host on a phone · dark · revealed, retrying | 390×844 | [HostRoomPhoneRetry.jpg](boards/16-host-controls/HostRoomPhoneRetry.jpg) | [HostRoomPhoneRetry.dc.html](canvas-src/HostRoomPhoneRetry.dc.html) |
| 1 · During the game (interactive: all 6 tabs) | 1440×900 | [HostRoomSettings.jpg](boards/16-host-controls/HostRoomSettings.jpg) | [HostRoomSettings.dc.html](canvas-src/HostRoomSettings.dc.html) |
| 2 · Dark · Sounds & music | 1440×900 | [HostRoomSettingsSound.jpg](boards/16-host-controls/HostRoomSettingsSound.jpg) | [HostRoomSettingsSound.dc.html](canvas-src/HostRoomSettingsSound.dc.html) |
| 6 · This room (shared screen, auto-close, lobby, close) | 1440×900 | [HostRoomSettingsRoom.jpg](boards/16-host-controls/HostRoomSettingsRoom.jpg) | [HostRoomSettingsRoom.dc.html](canvas-src/HostRoomSettingsRoom.dc.html) |
| 3 · Host tools | 1440×900 | [HostRoomSettingsHost.jpg](boards/16-host-controls/HostRoomSettingsHost.jpg) | [HostRoomSettingsHost.dc.html](canvas-src/HostRoomSettingsHost.dc.html) |
| 4 · Dark · While waiting | 1440×900 | [HostRoomSettingsWaiting.jpg](boards/16-host-controls/HostRoomSettingsWaiting.jpg) | [HostRoomSettingsWaiting.dc.html](canvas-src/HostRoomSettingsWaiting.dc.html) |
| 5 · Joining & invite | 1440×900 | [HostRoomSettingsJoining.jpg](boards/16-host-controls/HostRoomSettingsJoining.jpg) | [HostRoomSettingsJoining.dc.html](canvas-src/HostRoomSettingsJoining.dc.html) |
| Phone · 1 · During the game | 390×844 | [HostRoomPhoneSet_game.jpg](boards/16-host-controls/HostRoomPhoneSet_game.jpg) | [HostRoomPhoneSet_game.dc.html](canvas-src/HostRoomPhoneSet_game.dc.html) |
| Phone · 2 · Sounds & music | 390×844 | [HostRoomPhoneSet_sound.jpg](boards/16-host-controls/HostRoomPhoneSet_sound.jpg) | [HostRoomPhoneSet_sound.dc.html](canvas-src/HostRoomPhoneSet_sound.dc.html) |
| Phone · 3 · Host tools | 390×844 | [HostRoomPhoneSet_host.jpg](boards/16-host-controls/HostRoomPhoneSet_host.jpg) | [HostRoomPhoneSet_host.dc.html](canvas-src/HostRoomPhoneSet_host.dc.html) |
| Phone · 4 · While waiting | 390×844 | [HostRoomPhoneSet_waiting.jpg](boards/16-host-controls/HostRoomPhoneSet_waiting.jpg) | [HostRoomPhoneSet_waiting.dc.html](canvas-src/HostRoomPhoneSet_waiting.dc.html) |
| Phone · 5 · Joining & invite | 390×844 | [HostRoomPhoneSet_joining.jpg](boards/16-host-controls/HostRoomPhoneSet_joining.jpg) | [HostRoomPhoneSet_joining.dc.html](canvas-src/HostRoomPhoneSet_joining.dc.html) |
| Phone · 6 · This room | 390×844 | [HostRoomPhoneSet_room.jpg](boards/16-host-controls/HostRoomPhoneSet_room.jpg) | [HostRoomPhoneSet_room.dc.html](canvas-src/HostRoomPhoneSet_room.dc.html) |
| Host tools · Your words for this room (Hangman + Undercover) | 1440×900 | [Rm_words.jpg](boards/16-host-controls/Rm_words.jpg) | [Rm_words.dc.html](canvas-src/Rm_words.dc.html) |

## 17 Question stages

| Board | Size | Image | Source |
|---|---|---|---|
| Phone · Tiles (2–4 answers) · tap = saved (interactive) | 390×844 | [QPhone_tiles.jpg](boards/17-question-stages/QPhone_tiles.jpg) | [QPhone_tiles.dc.html](canvas-src/QPhone_tiles.dc.html) |
| Phone · 7–12 answers: a list (interactive) | 390×844 | [QPhone_list.jpg](boards/17-question-stages/QPhone_list.jpg) | [QPhone_list.dc.html](canvas-src/QPhone_list.dc.html) |
| Phone · Writing (interactive) | 390×844 | [QPhone_text.jpg](boards/17-question-stages/QPhone_text.jpg) | [QPhone_text.dc.html](canvas-src/QPhone_text.dc.html) |
| Phone · Put in order · drag or arrows (interactive) | 390×844 | [QPhone_order.jpg](boards/17-question-stages/QPhone_order.jpg) | [QPhone_order.dc.html](canvas-src/QPhone_order.dc.html) |
| Phone · Drawing · 16 colours, 4 brush sizes, eraser, undo, clear (interactive) | 390×844 | [QPhone_drawing.jpg](boards/17-question-stages/QPhone_drawing.jpg) | [QPhone_drawing.dc.html](canvas-src/QPhone_drawing.dc.html) |
| Phone · Picture or video · uploading | 390×844 | [QPhone_upload.jpg](boards/17-question-stages/QPhone_upload.jpg) | [QPhone_upload.dc.html](canvas-src/QPhone_upload.dc.html) |
| Phone · Number · slider + nudges (interactive) | 390×844 | [QPhone_number.jpg](boards/17-question-stages/QPhone_number.jpg) | [QPhone_number.dc.html](canvas-src/QPhone_number.dc.html) |
| Phone · Tiles · answer saved | 390×844 | [QPhone_tilesSaved.jpg](boards/17-question-stages/QPhone_tilesSaved.jpg) | [QPhone_tilesSaved.dc.html](canvas-src/QPhone_tilesSaved.dc.html) |
| Phone · Writing · saved, can still change | 390×844 | [QPhone_textSaved.jpg](boards/17-question-stages/QPhone_textSaved.jpg) | [QPhone_textSaved.dc.html](canvas-src/QPhone_textSaved.dc.html) |
| Phone · Upload done · Clean look | 390×844 | [QPhone_uploadSaved.jpg](boards/17-question-stages/QPhone_uploadSaved.jpg) | [QPhone_uploadSaved.dc.html](canvas-src/QPhone_uploadSaved.dc.html) |
| Phone · Time’s up before sending | 390×844 | [QPhone_listLate.jpg](boards/17-question-stages/QPhone_listLate.jpg) | [QPhone_listLate.dc.html](canvas-src/QPhone_listLate.dc.html) |
| Phone · Number · Clean look | 390×844 | [QPhone_numberClean.jpg](boards/17-question-stages/QPhone_numberClean.jpg) | [QPhone_numberClean.dc.html](canvas-src/QPhone_numberClean.dc.html) |
| Shared screen · Tiles | 1440×810 | [QTv_tiles.jpg](boards/17-question-stages/QTv_tiles.jpg) | [QTv_tiles.dc.html](canvas-src/QTv_tiles.dc.html) |
| Shared screen · List | 1440×810 | [QTv_list.jpg](boards/17-question-stages/QTv_list.jpg) | [QTv_list.dc.html](canvas-src/QTv_list.dc.html) |
| Shared screen · Put in order | 1440×810 | [QTv_order.jpg](boards/17-question-stages/QTv_order.jpg) | [QTv_order.dc.html](canvas-src/QTv_order.dc.html) |
| Shared screen · Number | 1440×810 | [QTv_number.jpg](boards/17-question-stages/QTv_number.jpg) | [QTv_number.dc.html](canvas-src/QTv_number.dc.html) |
| Shared screen · Writing: who answered | 1440×810 | [QTv_text.jpg](boards/17-question-stages/QTv_text.jpg) | [QTv_text.dc.html](canvas-src/QTv_text.dc.html) |
| Shared screen · Drawing: who sent theirs | 1440×810 | [QTv_drawing.jpg](boards/17-question-stages/QTv_drawing.jpg) | [QTv_drawing.dc.html](canvas-src/QTv_drawing.dc.html) |
| Phone · 5–6 answers: still tiles, 3 rows | 390×844 | [QPhone_tiles6.jpg](boards/17-question-stages/QPhone_tiles6.jpg) | [QPhone_tiles6.dc.html](canvas-src/QPhone_tiles6.dc.html) |
| Phone · 3 answers: full-width tiles | 390×844 | [QPhone_tiles3.jpg](boards/17-question-stages/QPhone_tiles3.jpg) | [QPhone_tiles3.dc.html](canvas-src/QPhone_tiles3.dc.html) |
| Shared screen · 6 answers: 3 a row | 1440×810 | [QTv_tiles6.jpg](boards/17-question-stages/QTv_tiles6.jpg) | [QTv_tiles6.dc.html](canvas-src/QTv_tiles6.dc.html) |
| Shared screen · 40 players: 2 rows, then “+23 more” | 1440×810 | [QTv_drawing40.jpg](boards/17-question-stages/QTv_drawing40.jpg) | [QTv_drawing40.dc.html](canvas-src/QTv_drawing40.dc.html) |
| Phone · Team round · captain answers for the team (interactive) | 390×844 | [QPhone_captain.jpg](boards/17-question-stages/QPhone_captain.jpg) | [QPhone_captain.dc.html](canvas-src/QPhone_captain.dc.html) |
| Phone · Team round · teammate: captain is choosing | 390×844 | [QPhone_member.jpg](boards/17-question-stages/QPhone_member.jpg) | [QPhone_member.dc.html](canvas-src/QPhone_member.dc.html) |
| Phone · Team round · captain locked in | 390×844 | [QPhone_memberIn.jpg](boards/17-question-stages/QPhone_memberIn.jpg) | [QPhone_memberIn.dc.html](canvas-src/QPhone_memberIn.dc.html) |
| Shared screen · Team round: which teams answered | 1440×810 | [QTv_team.jpg](boards/17-question-stages/QTv_team.jpg) | [QTv_team.dc.html](canvas-src/QTv_team.dc.html) |

## 18 Social stages

| Board | Size | Image | Source |
|---|---|---|---|
| Phone · Vote · one choice (interactive) | 390×844 | [SPhone_vote.jpg](boards/18-social-stages/SPhone_vote.jpg) | [SPhone_vote.dc.html](canvas-src/SPhone_vote.dc.html) |
| Phone · Vote · up to 3 (interactive) | 390×844 | [SPhone_voteMulti.jpg](boards/18-social-stages/SPhone_voteMulti.jpg) | [SPhone_voteMulti.dc.html](canvas-src/SPhone_voteMulti.dc.html) |
| Phone · Vote · rank top 3 (interactive) | 390×844 | [SPhone_voteRanked.jpg](boards/18-social-stages/SPhone_voteRanked.jpg) | [SPhone_voteRanked.dc.html](canvas-src/SPhone_voteRanked.dc.html) |
| Phone · Party choice · 2 routes (interactive) | 390×844 | [SPhone_route.jpg](boards/18-social-stages/SPhone_route.jpg) | [SPhone_route.dc.html](canvas-src/SPhone_route.dc.html) |
| Phone · Party choice · 4 routes, live counts | 390×844 | [SPhone_route4.jpg](boards/18-social-stages/SPhone_route4.jpg) | [SPhone_route4.dc.html](canvas-src/SPhone_route4.dc.html) |
| Phone · Pick teams · join one (interactive) | 390×844 | [SPhone_teams.jpg](boards/18-social-stages/SPhone_teams.jpg) | [SPhone_teams.dc.html](canvas-src/SPhone_teams.dc.html) |
| Phone · Duel · bet on who wins (interactive) | 390×844 | [SPhone_duel.jpg](boards/18-social-stages/SPhone_duel.jpg) | [SPhone_duel.dc.html](canvas-src/SPhone_duel.dc.html) |
| Phone · Duel · you’re one of the two | 390×844 | [SPhone_duelist.jpg](boards/18-social-stages/SPhone_duelist.jpg) | [SPhone_duelist.dc.html](canvas-src/SPhone_duelist.dc.html) |
| Phone · Challenge · host judges, nothing to tap | 390×844 | [SPhone_challenge.jpg](boards/18-social-stages/SPhone_challenge.jpg) | [SPhone_challenge.dc.html](canvas-src/SPhone_challenge.dc.html) |
| Phone · How it works · Got it! | 390×844 | [SPhone_explain.jpg](boards/18-social-stages/SPhone_explain.jpg) | [SPhone_explain.dc.html](canvas-src/SPhone_explain.dc.html) |
| Shared screen · Vote: answers numbered, without names | 1440×810 | [STv_vote.jpg](boards/18-social-stages/STv_vote.jpg) | [STv_vote.dc.html](canvas-src/STv_vote.dc.html) |
| Shared screen · Party choice · live counts | 1440×810 | [STv_route.jpg](boards/18-social-stages/STv_route.jpg) | [STv_route.dc.html](canvas-src/STv_route.dc.html) |
| Shared screen · Teams forming · captains 👑 | 1440×810 | [STv_teams.jpg](boards/18-social-stages/STv_teams.jpg) | [STv_teams.dc.html](canvas-src/STv_teams.dc.html) |
| Shared screen · Duel: VS + how the bets split | 1440×810 | [STv_duel.jpg](boards/18-social-stages/STv_duel.jpg) | [STv_duel.dc.html](canvas-src/STv_duel.dc.html) |
| Shared screen · Challenge | 1440×810 | [STv_challenge.jpg](boards/18-social-stages/STv_challenge.jpg) | [STv_challenge.dc.html](canvas-src/STv_challenge.dc.html) |
| Shared screen · How it works | 1440×810 | [STv_explain.jpg](boards/18-social-stages/STv_explain.jpg) | [STv_explain.dc.html](canvas-src/STv_explain.dc.html) |

## 19 Media stages

| Board | Size | Image | Source |
|---|---|---|---|
| Phone · Video plays on the screen · react (interactive) | 390×844 | [MPhone_watch.jpg](boards/19-media-stages/MPhone_watch.jpg) | [MPhone_watch.dc.html](canvas-src/MPhone_watch.dc.html) |
| Phone · Zoom-out picture: eyes up | 390×844 | [MPhone_zoom.jpg](boards/19-media-stages/MPhone_zoom.jpg) | [MPhone_zoom.dc.html](canvas-src/MPhone_zoom.dc.html) |
| Phone · Sound clip: listen | 390×844 | [MPhone_listen.jpg](boards/19-media-stages/MPhone_listen.jpg) | [MPhone_listen.dc.html](canvas-src/MPhone_listen.dc.html) |
| Phone · Music round: answer while it plays (interactive) | 390×844 | [MPhone_music.jpg](boards/19-media-stages/MPhone_music.jpg) | [MPhone_music.dc.html](canvas-src/MPhone_music.dc.html) |
| Phone · Get ready for the next round | 390×844 | [MPhone_ready.jpg](boards/19-media-stages/MPhone_ready.jpg) | [MPhone_ready.dc.html](canvas-src/MPhone_ready.dc.html) |
| Host phone · Clip controls (replay, pause, +10 s, skip) | 390×844 | [MHost.jpg](boards/19-media-stages/MHost.jpg) | [MHost.dc.html](canvas-src/MHost.dc.html) |
| Host phone · Clip loading | 390×844 | [MHost_buffer.jpg](boards/19-media-stages/MHost_buffer.jpg) | [MHost_buffer.dc.html](canvas-src/MHost_buffer.dc.html) |
| Host phone · Clip can’t play: try again or skip | 390×844 | [MHost_error.jpg](boards/19-media-stages/MHost_error.jpg) | [MHost_error.dc.html](canvas-src/MHost_error.dc.html) |
| Shared screen · Picture | 1440×810 | [MTv_picture.jpg](boards/19-media-stages/MTv_picture.jpg) | [MTv_picture.dc.html](canvas-src/MTv_picture.dc.html) |
| Shared screen · Zoom-out picture | 1440×810 | [MTv_zoom.jpg](boards/19-media-stages/MTv_zoom.jpg) | [MTv_zoom.dc.html](canvas-src/MTv_zoom.dc.html) |
| Shared screen · Video clip | 1440×810 | [MTv_video.jpg](boards/19-media-stages/MTv_video.jpg) | [MTv_video.dc.html](canvas-src/MTv_video.dc.html) |
| Shared screen · YouTube clip loading | 1440×810 | [MTv_youtube.jpg](boards/19-media-stages/MTv_youtube.jpg) | [MTv_youtube.dc.html](canvas-src/MTv_youtube.dc.html) |
| Shared screen · Paused by the host | 1440×810 | [MTv_paused.jpg](boards/19-media-stages/MTv_paused.jpg) | [MTv_paused.dc.html](canvas-src/MTv_paused.dc.html) |
| Shared screen · Clip failed: “One moment” | 1440×810 | [MTv_error.jpg](boards/19-media-stages/MTv_error.jpg) | [MTv_error.dc.html](canvas-src/MTv_error.dc.html) |
| Shared screen · Music round | 1440×810 | [MTv_music.jpg](boards/19-media-stages/MTv_music.jpg) | [MTv_music.dc.html](canvas-src/MTv_music.dc.html) |
| Shared screen · Sound clip waveform | 1440×810 | [MTv_audio.jpg](boards/19-media-stages/MTv_audio.jpg) | [MTv_audio.dc.html](canvas-src/MTv_audio.dc.html) |
| Shared screen · Get ready countdown | 1440×810 | [MTv_timer.jpg](boards/19-media-stages/MTv_timer.jpg) | [MTv_timer.dc.html](canvas-src/MTv_timer.dc.html) |

## 20 Reveal & results

| Board | Size | Image | Source |
|---|---|---|---|
| Phone · Your result: correct | 390×844 | [RPhone_right.jpg](boards/20-reveal-results/RPhone_right.jpg) | [RPhone_right.dc.html](canvas-src/RPhone_right.dc.html) |
| Phone · Your result: wrong | 390×844 | [RPhone_wrong.jpg](boards/20-reveal-results/RPhone_wrong.jpg) | [RPhone_wrong.dc.html](canvas-src/RPhone_wrong.dc.html) |
| Phone · Scores: you pinned at the bottom | 390×844 | [RPhone_scores.jpg](boards/20-reveal-results/RPhone_scores.jpg) | [RPhone_scores.dc.html](canvas-src/RPhone_scores.dc.html) |
| Phone · Your team won the round | 390×844 | [RPhone_celebrate.jpg](boards/20-reveal-results/RPhone_celebrate.jpg) | [RPhone_celebrate.dc.html](canvas-src/RPhone_celebrate.dc.html) |
| Phone · Wheel result | 390×844 | [RPhone_wheel.jpg](boards/20-reveal-results/RPhone_wheel.jpg) | [RPhone_wheel.dc.html](canvas-src/RPhone_wheel.dc.html) |
| Phone · End of the game: your result | 390×844 | [RPhone_finale.jpg](boards/20-reveal-results/RPhone_finale.jpg) | [RPhone_finale.dc.html](canvas-src/RPhone_finale.dc.html) |
| Shared screen · Answer reveal | 1440×810 | [RTv_reveal.jpg](boards/20-reveal-results/RTv_reveal.jpg) | [RTv_reveal.dc.html](canvas-src/RTv_reveal.dc.html) |
| Shared screen · Points this round | 1440×810 | [RTv_points.jpg](boards/20-reveal-results/RTv_points.jpg) | [RTv_points.dc.html](canvas-src/RTv_points.dc.html) |
| Shared screen · Result cards, one at a time | 1440×810 | [RTv_cards.jpg](boards/20-reveal-results/RTv_cards.jpg) | [RTv_cards.dc.html](canvas-src/RTv_cards.dc.html) |
| Shared screen · Scoreboard (9 players) | 1440×810 | [RTv_scores.jpg](boards/20-reveal-results/RTv_scores.jpg) | [RTv_scores.dc.html](canvas-src/RTv_scores.dc.html) |
| Shared screen · Scoreboard (40): 2 columns, then “and 24 more” | 1440×810 | [RTv_scores40.jpg](boards/20-reveal-results/RTv_scores40.jpg) | [RTv_scores40.dc.html](canvas-src/RTv_scores40.dc.html) |
| Shared screen · Team scores | 1440×810 | [RTv_teams.jpg](boards/20-reveal-results/RTv_teams.jpg) | [RTv_teams.dc.html](canvas-src/RTv_teams.dc.html) |
| Shared screen · Team celebration | 1440×810 | [RTv_celebrate.jpg](boards/20-reveal-results/RTv_celebrate.jpg) | [RTv_celebrate.dc.html](canvas-src/RTv_celebrate.dc.html) |
| Shared screen · Wheel of fortune | 1440×810 | [RTv_wheel.jpg](boards/20-reveal-results/RTv_wheel.jpg) | [RTv_wheel.dc.html](canvas-src/RTv_wheel.dc.html) |
| Shared screen · Finale: podium | 1440×810 | [RTv_finale.jpg](boards/20-reveal-results/RTv_finale.jpg) | [RTv_finale.dc.html](canvas-src/RTv_finale.dc.html) |
| Shared screen · Finale: one award slide | 1440×810 | [RTv_award.jpg](boards/20-reveal-results/RTv_award.jpg) | [RTv_award.dc.html](canvas-src/RTv_award.dc.html) |

## 21 Phone dock

| Board | Size | Image | Source |
|---|---|---|---|
| Phone · During a round: slim bar at the bottom (interactive) | 390×844 | [DockRound.jpg](boards/21-phone-dock/DockRound.jpg) | [DockRound.dc.html](canvas-src/DockRound.dc.html) |
| Phone · Between rounds: full bar, same place (interactive) | 390×844 | [DockBetween.jpg](boards/21-phone-dock/DockBetween.jpg) | [DockBetween.dc.html](canvas-src/DockBetween.dc.html) |
| Phone · Menu sheet (interactive) | 390×844 | [DockMenu.jpg](boards/21-phone-dock/DockMenu.jpg) | [DockMenu.dc.html](canvas-src/DockMenu.dc.html) |
| Phone · Players | 390×844 | [DockPlayers.jpg](boards/21-phone-dock/DockPlayers.jpg) | [DockPlayers.dc.html](canvas-src/DockPlayers.dc.html) |
| Phone · Scores (you highlighted) | 390×844 | [DockScores.jpg](boards/21-phone-dock/DockScores.jpg) | [DockScores.dc.html](canvas-src/DockScores.dc.html) |
| Phone · React: recent, the game’s own, all 20 (interactive) | 390×844 | [DockReact.jpg](boards/21-phone-dock/DockReact.jpg) | [DockReact.dc.html](canvas-src/DockReact.dc.html) |
| Phone · Chat: text, photo or GIF from the composer (interactive) | 390×844 | [DockChat.jpg](boards/21-phone-dock/DockChat.jpg) | [DockChat.dc.html](canvas-src/DockChat.dc.html) |
| Phone · This phone: sound, effects, vibrate, text size (interactive) | 390×844 | [DockSettings.jpg](boards/21-phone-dock/DockSettings.jpg) | [DockSettings.dc.html](canvas-src/DockSettings.dc.html) |
| Phone · Microphone test | 390×844 | [DockMic.jpg](boards/21-phone-dock/DockMic.jpg) | [DockMic.dc.html](canvas-src/DockMic.dc.html) |
| Phone · Language (interactive) | 390×844 | [DockLanguage.jpg](boards/21-phone-dock/DockLanguage.jpg) | [DockLanguage.dc.html](canvas-src/DockLanguage.dc.html) |
| Phone · Leave the room? | 390×844 | [DockLeave.jpg](boards/21-phone-dock/DockLeave.jpg) | [DockLeave.dc.html](canvas-src/DockLeave.dc.html) |
| Phone · Soundboard (8 built-in sounds) | 390×844 | [DockSounds.jpg](boards/21-phone-dock/DockSounds.jpg) | [DockSounds.dc.html](canvas-src/DockSounds.dc.html) |
| Phone · GIF picker (KLIPY): GIFs, stickers, trending | 390×844 | [DockGifs.jpg](boards/21-phone-dock/DockGifs.jpg) | [DockGifs.dc.html](canvas-src/DockGifs.dc.html) |
| Phone · Picture viewer: Download before the room closes | 390×844 | [DockPicture.jpg](boards/21-phone-dock/DockPicture.jpg) | [DockPicture.dc.html](canvas-src/DockPicture.dc.html) |
| Shared screen · Smoke break (covers everything) | 1440×810 | [Rm_breakTv.jpg](boards/21-phone-dock/Rm_breakTv.jpg) | [Rm_breakTv.dc.html](canvas-src/Rm_breakTv.dc.html) |
| Phone · Smoke break | 390×844 | [Rm_breakPhone.jpg](boards/21-phone-dock/Rm_breakPhone.jpg) | [Rm_breakPhone.dc.html](canvas-src/Rm_breakPhone.dc.html) |
| Host phone · Continue the game | 390×844 | [Rm_breakHost.jpg](boards/21-phone-dock/Rm_breakHost.jpg) | [Rm_breakHost.dc.html](canvas-src/Rm_breakHost.dc.html) |
| Phone · About this round (tap the round name) | 390×844 | [Rm_about.jpg](boards/21-phone-dock/Rm_about.jpg) | [Rm_about.dc.html](canvas-src/Rm_about.dc.html) |

## 22 Minigame frame

| Board | Size | Image | Source |
|---|---|---|---|
| Phone · How to play + I’m ready (interactive) | 390×844 | [MgPhoneIntro.jpg](boards/22-minigame-frame/MgPhoneIntro.jpg) | [MgPhoneIntro.dc.html](canvas-src/MgPhoneIntro.dc.html) |
| Phone · 3, 2, 1 | 390×844 | [MgPhoneCount.jpg](boards/22-minigame-frame/MgPhoneCount.jpg) | [MgPhoneCount.dc.html](canvas-src/MgPhoneCount.dc.html) |
| Phone · Playing (Tap race as the example; interactive) | 390×844 | [MgPhonePlay.jpg](boards/22-minigame-frame/MgPhonePlay.jpg) | [MgPhonePlay.dc.html](canvas-src/MgPhonePlay.dc.html) |
| Phone · Done, waiting for the others | 390×844 | [MgPhoneWait.jpg](boards/22-minigame-frame/MgPhoneWait.jpg) | [MgPhoneWait.dc.html](canvas-src/MgPhoneWait.dc.html) |
| Phone · Your result | 390×844 | [MgPhoneResult.jpg](boards/22-minigame-frame/MgPhoneResult.jpg) | [MgPhoneResult.dc.html](canvas-src/MgPhoneResult.dc.html) |
| Phone · Paused by the host | 390×844 | [MgPhonePaused.jpg](boards/22-minigame-frame/MgPhonePaused.jpg) | [MgPhonePaused.dc.html](canvas-src/MgPhonePaused.dc.html) |
| Shared screen · How to play, ready count | 1440×810 | [MgTvIntro.jpg](boards/22-minigame-frame/MgTvIntro.jpg) | [MgTvIntro.dc.html](canvas-src/MgTvIntro.dc.html) |
| Shared screen · Countdown | 1440×810 | [MgTvCount.jpg](boards/22-minigame-frame/MgTvCount.jpg) | [MgTvCount.dc.html](canvas-src/MgTvCount.dc.html) |
| Shared screen · Live race (9 players) | 1440×810 | [MgTvPlay.jpg](boards/22-minigame-frame/MgTvPlay.jpg) | [MgTvPlay.dc.html](canvas-src/MgTvPlay.dc.html) |
| Shared screen · Live race (40): top 8, then “and N more” | 1440×810 | [MgTvPlay40.jpg](boards/22-minigame-frame/MgTvPlay40.jpg) | [MgTvPlay40.dc.html](canvas-src/MgTvPlay40.dc.html) |
| Shared screen · Result: podium + places | 1440×810 | [MgTvResult.jpg](boards/22-minigame-frame/MgTvResult.jpg) | [MgTvResult.dc.html](canvas-src/MgTvResult.dc.html) |
| Shared screen · Paused | 1440×810 | [MgTvPaused.jpg](boards/22-minigame-frame/MgTvPaused.jpg) | [MgTvPaused.dc.html](canvas-src/MgTvPaused.dc.html) |
| Phone · Team round: playing for Sharks | 390×844 | [MgPhoneTeam.jpg](boards/22-minigame-frame/MgPhoneTeam.jpg) | [MgPhoneTeam.dc.html](canvas-src/MgPhoneTeam.dc.html) |
| Phone · Team round: result | 390×844 | [MgPhoneTeamResult.jpg](boards/22-minigame-frame/MgPhoneTeamResult.jpg) | [MgPhoneTeamResult.dc.html](canvas-src/MgPhoneTeamResult.dc.html) |
| Shared screen · Team round: teams race | 1440×810 | [MgTvTeamPlay.jpg](boards/22-minigame-frame/MgTvTeamPlay.jpg) | [MgTvTeamPlay.dc.html](canvas-src/MgTvTeamPlay.dc.html) |
| Shared screen · Team round: team podium | 1440×810 | [MgTvTeamResult.jpg](boards/22-minigame-frame/MgTvTeamResult.jpg) | [MgTvTeamResult.dc.html](canvas-src/MgTvTeamResult.dc.html) |
| Game kit: the standard for every minigame | 1440×2160 | [GameKit.jpg](boards/22-minigame-frame/GameKit.jpg) | [GameKit.dc.html](canvas-src/GameKit.dc.html) |
| Shared screen · Minigame draw: the highlight runs over the games | 1440×810 | [Rm_drawTv.jpg](boards/22-minigame-frame/Rm_drawTv.jpg) | [Rm_drawTv.dc.html](canvas-src/Rm_drawTv.dc.html) |
| Shared screen · Drawn: Next up: Tap race | 1440×810 | [Rm_drawTvDone.jpg](boards/22-minigame-frame/Rm_drawTvDone.jpg) | [Rm_drawTvDone.dc.html](canvas-src/Rm_drawTvDone.dc.html) |
| Phone · Drawing… | 390×844 | [Rm_drawPhone.jpg](boards/22-minigame-frame/Rm_drawPhone.jpg) | [Rm_drawPhone.dc.html](canvas-src/Rm_drawPhone.dc.html) |
| Host phone · Draw a game or choose it myself | 390×844 | [Rm_drawHost.jpg](boards/22-minigame-frame/Rm_drawHost.jpg) | [Rm_drawHost.dc.html](canvas-src/Rm_drawHost.dc.html) |

## 23 The 19 minigames

| Board | Size | Image | Source |
|---|---|---|---|
| Phone · 1. Reaction duel: wait for GO | 390×844 | [Mg_reaction.jpg](boards/23-the-19-minigames/Mg_reaction.jpg) | [Mg_reaction.dc.html](canvas-src/Mg_reaction.dc.html) |
| Phone · 2. Clap the beat | 390×844 | [Mg_clap.jpg](boards/23-the-19-minigames/Mg_clap.jpg) | [Mg_clap.dc.html](canvas-src/Mg_clap.dc.html) |
| Phone · 3. Tap race | 390×844 | [Mg_tap.jpg](boards/23-the-19-minigames/Mg_tap.jpg) | [Mg_tap.dc.html](canvas-src/Mg_tap.dc.html) |
| Phone · 4. Speed run: arrows through a maze | 390×844 | [Mg_speed.jpg](boards/23-the-19-minigames/Mg_speed.jpg) | [Mg_speed.dc.html](canvas-src/Mg_speed.dc.html) |
| Phone · 5. Brick Rally | 390×844 | [Mg_brick.jpg](boards/23-the-19-minigames/Mg_brick.jpg) | [Mg_brick.dc.html](canvas-src/Mg_brick.dc.html) |
| Phone · 6. Stop the clock | 390×844 | [Mg_clock.jpg](boards/23-the-19-minigames/Mg_clock.jpg) | [Mg_clock.dc.html](canvas-src/Mg_clock.dc.html) |
| Phone · 7. Lucky doors (interactive) | 390×844 | [Mg_doors.jpg](boards/23-the-19-minigames/Mg_doors.jpg) | [Mg_doors.dc.html](canvas-src/Mg_doors.dc.html) |
| Phone · 8. Perfect circle | 390×844 | [Mg_circle.jpg](boards/23-the-19-minigames/Mg_circle.jpg) | [Mg_circle.dc.html](canvas-src/Mg_circle.dc.html) |
| Phone · 9. Cut the Line | 390×844 | [Mg_cut.jpg](boards/23-the-19-minigames/Mg_cut.jpg) | [Mg_cut.dc.html](canvas-src/Mg_cut.dc.html) |
| Phone · 10. Match the Angle | 390×844 | [Mg_angle.jpg](boards/23-the-19-minigames/Mg_angle.jpg) | [Mg_angle.dc.html](canvas-src/Mg_angle.dc.html) |
| Phone · 11. Count the Dots: your count | 390×844 | [Mg_dots.jpg](boards/23-the-19-minigames/Mg_dots.jpg) | [Mg_dots.dc.html](canvas-src/Mg_dots.dc.html) |
| Phone · 12. Draw the Graph | 390×844 | [Mg_graph.jpg](boards/23-the-19-minigames/Mg_graph.jpg) | [Mg_graph.dc.html](canvas-src/Mg_graph.dc.html) |
| Phone · 13. Heads or Tails (interactive) | 390×844 | [Mg_coin.jpg](boards/23-the-19-minigames/Mg_coin.jpg) | [Mg_coin.dc.html](canvas-src/Mg_coin.dc.html) |
| Phone · 14. Roulette: place your bets | 390×844 | [Mg_roulette.jpg](boards/23-the-19-minigames/Mg_roulette.jpg) | [Mg_roulette.dc.html](canvas-src/Mg_roulette.dc.html) |
| Phone · 15. Pass the pencil: your turn | 390×844 | [Mg_relay.jpg](boards/23-the-19-minigames/Mg_relay.jpg) | [Mg_relay.dc.html](canvas-src/Mg_relay.dc.html) |
| Phone · 16. Hangman | 390×844 | [Mg_hangman.jpg](boards/23-the-19-minigames/Mg_hangman.jpg) | [Mg_hangman.dc.html](canvas-src/Mg_hangman.dc.html) |
| Phone · 17. Drive the bus: card 2 | 390×844 | [Mg_bus.jpg](boards/23-the-19-minigames/Mg_bus.jpg) | [Mg_bus.dc.html](canvas-src/Mg_bus.dc.html) |
| Phone · 18. Left or right (interactive) | 390×844 | [Mg_majority.jpg](boards/23-the-19-minigames/Mg_majority.jpg) | [Mg_majority.dc.html](canvas-src/Mg_majority.dc.html) |
| Phone · 19. Undercover: your secret word | 390×844 | [Mg_undercover.jpg](boards/23-the-19-minigames/Mg_undercover.jpg) | [Mg_undercover.dc.html](canvas-src/Mg_undercover.dc.html) |
| Shared screen · Count the Dots: the dots flash | 1440×810 | [MgTv_dots.jpg](boards/23-the-19-minigames/MgTv_dots.jpg) | [MgTv_dots.dc.html](canvas-src/MgTv_dots.dc.html) |
| Shared screen · Draw the Graph: everyone’s lines vs the real one | 1440×810 | [MgTv_graph.jpg](boards/23-the-19-minigames/MgTv_graph.jpg) | [MgTv_graph.dc.html](canvas-src/MgTv_graph.dc.html) |
| Shared screen · Heads or Tails: the flip | 1440×810 | [MgTv_coin.jpg](boards/23-the-19-minigames/MgTv_coin.jpg) | [MgTv_coin.dc.html](canvas-src/MgTv_coin.dc.html) |
| Shared screen · Roulette: the spin | 1440×810 | [MgTv_roulette.jpg](boards/23-the-19-minigames/MgTv_roulette.jpg) | [MgTv_roulette.dc.html](canvas-src/MgTv_roulette.dc.html) |
| Shared screen · Hangman: everyone’s progress | 1440×810 | [MgTv_hangman.jpg](boards/23-the-19-minigames/MgTv_hangman.jpg) | [MgTv_hangman.dc.html](canvas-src/MgTv_hangman.dc.html) |
| Shared screen · Drive the bus: the cards and teams | 1440×810 | [MgTv_bus.jpg](boards/23-the-19-minigames/MgTv_bus.jpg) | [MgTv_bus.dc.html](canvas-src/MgTv_bus.dc.html) |
| Shared screen · Undercover: clue round | 1440×810 | [MgTv_undercover.jpg](boards/23-the-19-minigames/MgTv_undercover.jpg) | [MgTv_undercover.dc.html](canvas-src/MgTv_undercover.dc.html) |
| Shared screen · Pass the pencil: team drawings | 1440×810 | [MgTv_relay.jpg](boards/23-the-19-minigames/MgTv_relay.jpg) | [MgTv_relay.dc.html](canvas-src/MgTv_relay.dc.html) |
| Shared screen · Left or right: the majority | 1440×810 | [MgTv_majority.jpg](boards/23-the-19-minigames/MgTv_majority.jpg) | [MgTv_majority.dc.html](canvas-src/MgTv_majority.dc.html) |
| Phone · Speed run: scrambled arrows | 390×844 | [Mg_speedScrambled.jpg](boards/23-the-19-minigames/Mg_speedScrambled.jpg) | [Mg_speedScrambled.dc.html](canvas-src/Mg_speedScrambled.dc.html) |
| Phone · Speed run in a team: one shared runner | 390×844 | [Mg_speedTeam.jpg](boards/23-the-19-minigames/Mg_speedTeam.jpg) | [Mg_speedTeam.dc.html](canvas-src/Mg_speedTeam.dc.html) |
| Phone · Lucky doors in a team: the team votes | 390×844 | [Mg_doorsTeam.jpg](boards/23-the-19-minigames/Mg_doorsTeam.jpg) | [Mg_doorsTeam.dc.html](canvas-src/Mg_doorsTeam.dc.html) |
| Phone · Drive the bus: card 1, red or black | 390×844 | [Mg_bus1.jpg](boards/23-the-19-minigames/Mg_bus1.jpg) | [Mg_bus1.dc.html](canvas-src/Mg_bus1.dc.html) |
| Phone · Drive the bus: card 3, inside or outside | 390×844 | [Mg_bus3.jpg](boards/23-the-19-minigames/Mg_bus3.jpg) | [Mg_bus3.dc.html](canvas-src/Mg_bus3.dc.html) |
| Phone · Drive the bus: card 4, the suit (or Rainbow) | 390×844 | [Mg_bus4.jpg](boards/23-the-19-minigames/Mg_bus4.jpg) | [Mg_bus4.dc.html](canvas-src/Mg_bus4.dc.html) |
| Phone · Roulette: your own chip amount | 390×844 | [Mg_rouletteCustom.jpg](boards/23-the-19-minigames/Mg_rouletteCustom.jpg) | [Mg_rouletteCustom.dc.html](canvas-src/Mg_rouletteCustom.dc.html) |

## 24 Head-to-head

| Board | Size | Image | Source |
|---|---|---|---|
| Phone · Rock paper scissors: both pick at once (interactive) | 390×844 | [H2H_rps.jpg](boards/24-head-to-head/H2H_rps.jpg) | [H2H_rps.dc.html](canvas-src/H2H_rps.dc.html) |
| Phone · Tic-tac-toe: your move | 390×844 | [H2H_ttt.jpg](boards/24-head-to-head/H2H_ttt.jpg) | [H2H_ttt.dc.html](canvas-src/H2H_ttt.dc.html) |
| Phone · Chess: piece selected, legal moves | 390×844 | [H2H_chess.jpg](boards/24-head-to-head/H2H_chess.jpg) | [H2H_chess.dc.html](canvas-src/H2H_chess.dc.html) |
| Phone · Creature duel: team of three | 390×844 | [H2H_creature.jpg](boards/24-head-to-head/H2H_creature.jpg) | [H2H_creature.dc.html](canvas-src/H2H_creature.dc.html) |
| Phone · 8-ball pool: aim, power, spin | 390×844 | [H2H_pool.jpg](boards/24-head-to-head/H2H_pool.jpg) | [H2H_pool.dc.html](canvas-src/H2H_pool.dc.html) |
| Phone · You win + replay | 390×844 | [H2H_result.jpg](boards/24-head-to-head/H2H_result.jpg) | [H2H_result.dc.html](canvas-src/H2H_result.dc.html) |
| Phone · Give up? (confirm) | 390×844 | [H2H_giveup.jpg](boards/24-head-to-head/H2H_giveup.jpg) | [H2H_giveup.dc.html](canvas-src/H2H_giveup.dc.html) |
| Phone · Watching: pick the winner (interactive) | 390×844 | [H2H_pick.jpg](boards/24-head-to-head/H2H_pick.jpg) | [H2H_pick.dc.html](canvas-src/H2H_pick.dc.html) |
| Shared screen · 8-ball room match + the room’s picks | 1440×810 | [H2HTv_pool.jpg](boards/24-head-to-head/H2HTv_pool.jpg) | [H2HTv_pool.dc.html](canvas-src/H2HTv_pool.dc.html) |
| Shared screen · Chess, spectating | 1440×810 | [H2HTv_chess.jpg](boards/24-head-to-head/H2HTv_chess.jpg) | [H2HTv_chess.dc.html](canvas-src/H2HTv_chess.dc.html) |
| Shared screen · Creature duel, a hit | 1440×810 | [H2HTv_creature.jpg](boards/24-head-to-head/H2HTv_creature.jpg) | [H2HTv_creature.dc.html](canvas-src/H2HTv_creature.dc.html) |
| Shared screen · Replay | 1440×810 | [H2HTv_replay.jpg](boards/24-head-to-head/H2HTv_replay.jpg) | [H2HTv_replay.dc.html](canvas-src/H2HTv_replay.dc.html) |

## 25 Side games

| Board | Size | Image | Source |
|---|---|---|---|
| Phone · Slot machine | 390×844 | [Side_slots.jpg](boards/25-side-games/Side_slots.jpg) | [Side_slots.dc.html](canvas-src/Side_slots.dc.html) |
| Phone · Blackjack | 390×844 | [Side_blackjack.jpg](boards/25-side-games/Side_blackjack.jpg) | [Side_blackjack.dc.html](canvas-src/Side_blackjack.dc.html) |
| Phone · Heads or Tails | 390×844 | [Side_coin.jpg](boards/25-side-games/Side_coin.jpg) | [Side_coin.dc.html](canvas-src/Side_coin.dc.html) |
| Phone · Packs: the shop | 390×844 | [Side_packs.jpg](boards/25-side-games/Side_packs.jpg) | [Side_packs.dc.html](canvas-src/Side_packs.dc.html) |
| Phone · Packs: a legendary card | 390×844 | [Side_reveal.jpg](boards/25-side-games/Side_reveal.jpg) | [Side_reveal.dc.html](canvas-src/Side_reveal.dc.html) |
| Phone · Challenges: incoming + yours | 390×844 | [Side_challenges.jpg](boards/25-side-games/Side_challenges.jpg) | [Side_challenges.dc.html](canvas-src/Side_challenges.dc.html) |
| Phone · Challenge someone | 390×844 | [Side_newChallenge.jpg](boards/25-side-games/Side_newChallenge.jpg) | [Side_newChallenge.dc.html](canvas-src/Side_newChallenge.dc.html) |
| Phone · Leaderboard | 390×844 | [Side_board.jpg](boards/25-side-games/Side_board.jpg) | [Side_board.dc.html](canvas-src/Side_board.dc.html) |
| Phone · Chips: what pays | 390×844 | [Side_wallet.jpg](boards/25-side-games/Side_wallet.jpg) | [Side_wallet.dc.html](canvas-src/Side_wallet.dc.html) |
| Phone · Paused because the game needs you | 390×844 | [Side_paused.jpg](boards/25-side-games/Side_paused.jpg) | [Side_paused.dc.html](canvas-src/Side_paused.dc.html) |

## 26 Arcade home

| Board | Size | Image | Source |
|---|---|---|---|
| Phone · Arcade home (signed in with key) | 390×844 | [Arc_home.jpg](boards/26-arcade-home/Arc_home.jpg) | [Arc_home.dc.html](canvas-src/Arc_home.dc.html) |
| Phone · Open a lobby (guest types a name) | 390×844 | [Arc_guest.jpg](boards/26-arcade-home/Arc_guest.jpg) | [Arc_guest.dc.html](canvas-src/Arc_guest.dc.html) |
| Phone · Leaderboards: most wins | 390×844 | [Arc_boards.jpg](boards/26-arcade-home/Arc_boards.jpg) | [Arc_boards.dc.html](canvas-src/Arc_boards.dc.html) |
| Phone · Leaderboards: best per minigame | 390×844 | [Arc_best.jpg](boards/26-arcade-home/Arc_best.jpg) | [Arc_best.dc.html](canvas-src/Arc_best.dc.html) |
| Phone · Join a lobby with a password | 390×844 | [Arc_join.jpg](boards/26-arcade-home/Arc_join.jpg) | [Arc_join.dc.html](canvas-src/Arc_join.dc.html) |
| Phone · Join: wrong password | 390×844 | [Arc_joinWrong.jpg](boards/26-arcade-home/Arc_joinWrong.jpg) | [Arc_joinWrong.dc.html](canvas-src/Arc_joinWrong.dc.html) |
| Phone · Open a lobby (sheet, signed in) | 390×844 | [Arc_open.jpg](boards/26-arcade-home/Arc_open.jpg) | [Arc_open.dc.html](canvas-src/Arc_open.dc.html) |

## 27 Arcade lobby

| Board | Size | Image | Source |
|---|---|---|---|
| Phone · Lobby: leader picks the next round | 390×844 | [Arc_lead.jpg](boards/27-arcade-lobby/Arc_lead.jpg) | [Arc_lead.dc.html](canvas-src/Arc_lead.dc.html) |
| Phone · Lobby: in teams (3, random) | 390×844 | [Arc_leadTeams.jpg](boards/27-arcade-lobby/Arc_leadTeams.jpg) | [Arc_leadTeams.dc.html](canvas-src/Arc_leadTeams.dc.html) |
| Phone · Lobby: player watches Mila choose | 390×844 | [Arc_watch.jpg](boards/27-arcade-lobby/Arc_watch.jpg) | [Arc_watch.dc.html](canvas-src/Arc_watch.dc.html) |
| Phone · Choose a game (sheet) | 390×844 | [Arc_games.jpg](boards/27-arcade-lobby/Arc_games.jpg) | [Arc_games.dc.html](canvas-src/Arc_games.dc.html) |
| Phone · Game settings (sheet) | 390×844 | [Arc_settings.jpg](boards/27-arcade-lobby/Arc_settings.jpg) | [Arc_settings.dc.html](canvas-src/Arc_settings.dc.html) |
| Phone · Invite players (sheet) | 390×844 | [Arc_invite.jpg](boards/27-arcade-lobby/Arc_invite.jpg) | [Arc_invite.dc.html](canvas-src/Arc_invite.dc.html) |
| Phone · Players (sheet) | 390×844 | [Arc_players.jpg](boards/27-arcade-lobby/Arc_players.jpg) | [Arc_players.dc.html](canvas-src/Arc_players.dc.html) |
| Phone · Lobby settings: lock, password, leave | 390×844 | [Arc_lobbySettings.jpg](boards/27-arcade-lobby/Arc_lobbySettings.jpg) | [Arc_lobbySettings.dc.html](canvas-src/Arc_lobbySettings.dc.html) |
| Phone · Scores: totals in this lobby | 390×844 | [Arc_scores.jpg](boards/27-arcade-lobby/Arc_scores.jpg) | [Arc_scores.dc.html](canvas-src/Arc_scores.dc.html) |

## 28 Arcade round

| Board | Size | Image | Source |
|---|---|---|---|
| Phone · Round with leader tools open | 390×844 | [Arc_round.jpg](boards/28-arcade-round/Arc_round.jpg) | [Arc_round.dc.html](canvas-src/Arc_round.dc.html) |
| Phone · Result (leader) | 390×844 | [Arc_result.jpg](boards/28-arcade-round/Arc_result.jpg) | [Arc_result.dc.html](canvas-src/Arc_result.dc.html) |
| Phone · Result (player) | 390×844 | [Arc_resultWait.jpg](boards/28-arcade-round/Arc_resultWait.jpg) | [Arc_resultWait.dc.html](canvas-src/Arc_resultWait.dc.html) |

## 29 Test bench

| Board | Size | Image | Source |
|---|---|---|---|
| Test bench · host screen + 4 phones | 1440×900 | [Bench_4.jpg](boards/29-test-bench/Bench_4.jpg) | [Bench_4.dc.html](canvas-src/Bench_4.dc.html) |
| Dark · 2 phones | 1440×900 | [Bench_2dark.jpg](boards/29-test-bench/Bench_2dark.jpg) | [Bench_2dark.dc.html](canvas-src/Bench_2dark.dc.html) |

## 30 Minigame tryout

| Board | Size | Image | Source |
|---|---|---|---|
| Minigame tryout · Tap race on 4 phones | 1440×900 | [Tryout_tap.jpg](boards/30-minigame-tryout/Tryout_tap.jpg) | [Tryout_tap.dc.html](canvas-src/Tryout_tap.dc.html) |
| Minigame tryout · 8-ball free play, 1 phone | 1440×900 | [Tryout_pool.jpg](boards/30-minigame-tryout/Tryout_pool.jpg) | [Tryout_pool.dc.html](canvas-src/Tryout_pool.dc.html) |
| Phone · Play alone: any minigame (Arcade) | 390×844 | [Arc_solo.jpg](boards/30-minigame-tryout/Arc_solo.jpg) | [Arc_solo.dc.html](canvas-src/Arc_solo.dc.html) |

## 31 Admin: people

| Board | Size | Image | Source |
|---|---|---|---|
| People: list with role, editor mode, last seen | 1440×900 | [Adm_people.jpg](boards/31-admin-people/Adm_people.jpg) | [Adm_people.dc.html](canvas-src/Adm_people.dc.html) |
| Person page: account + stats | 1440×900 | [Adm_person.jpg](boards/31-admin-people/Adm_person.jpg) | [Adm_person.dc.html](canvas-src/Adm_person.dc.html) |
| Person page: Simple editor switched on | 1440×900 | [Adm_personSimple.jpg](boards/31-admin-people/Adm_personSimple.jpg) | [Adm_personSimple.dc.html](canvas-src/Adm_personSimple.dc.html) |
| Groups: pick people, saves by itself | 1440×900 | [Adm_groups.jpg](boards/31-admin-people/Adm_groups.jpg) | [Adm_groups.dc.html](canvas-src/Adm_groups.dc.html) |
| Roles: what each role may do | 1440×900 | [Adm_roles.jpg](boards/31-admin-people/Adm_roles.jpg) | [Adm_roles.dc.html](canvas-src/Adm_roles.dc.html) |
| Leaderboard: titles + totals | 1440×900 | [Adm_board.jpg](boards/31-admin-people/Adm_board.jpg) | [Adm_board.dc.html](canvas-src/Adm_board.dc.html) |
| Add a person: name, role, Simple editor | 1440×900 | [Adm_addPerson.jpg](boards/31-admin-people/Adm_addPerson.jpg) | [Adm_addPerson.dc.html](canvas-src/Adm_addPerson.dc.html) |
| Their personal key, shown once | 1440×900 | [Adm_newKey.jpg](boards/31-admin-people/Adm_newKey.jpg) | [Adm_newKey.dc.html](canvas-src/Adm_newKey.dc.html) |

## 32 Admin: content

| Board | Size | Image | Source |
|---|---|---|---|
| Feedback: list + report detail | 1440×900 | [Adm_feedback.jpg](boards/32-admin-content/Adm_feedback.jpg) | [Adm_feedback.dc.html](canvas-src/Adm_feedback.dc.html) |
| Chips & packs: amounts, sets, cards, chances | 1440×900 | [Adm_packs.jpg](boards/32-admin-content/Adm_packs.jpg) | [Adm_packs.dc.html](canvas-src/Adm_packs.dc.html) |
| Join screen: picture, logo, line + phone preview | 1440×900 | [Adm_join.jpg](boards/32-admin-content/Adm_join.jpg) | [Adm_join.dc.html](canvas-src/Adm_join.dc.html) |
| Minigame covers: upload your own picture per minigame | 1440×900 | [Adm_covers.jpg](boards/32-admin-content/Adm_covers.jpg) | [Adm_covers.dc.html](canvas-src/Adm_covers.dc.html) |

## 33 Admin: system

| Board | Size | Image | Source |
|---|---|---|---|
| Live rooms | 1440×900 | [Adm_rooms.jpg](boards/33-admin-system/Adm_rooms.jpg) | [Adm_rooms.dc.html](canvas-src/Adm_rooms.dc.html) |
| Health: one verdict, then the checks | 1440×900 | [Adm_health.jpg](boards/33-admin-system/Adm_health.jpg) | [Adm_health.dc.html](canvas-src/Adm_health.dc.html) |
| Device logs | 1440×900 | [Adm_logs.jpg](boards/33-admin-system/Adm_logs.jpg) | [Adm_logs.dc.html](canvas-src/Adm_logs.dc.html) |
| Storage + clean up | 1440×900 | [Adm_storage.jpg](boards/33-admin-system/Adm_storage.jpg) | [Adm_storage.dc.html](canvas-src/Adm_storage.dc.html) |
| Action log | 1440×900 | [Adm_actions.jpg](boards/33-admin-system/Adm_actions.jpg) | [Adm_actions.dc.html](canvas-src/Adm_actions.dc.html) |
| Dark · Live rooms | 1440×900 | [Adm_roomsDark.jpg](boards/33-admin-system/Adm_roomsDark.jpg) | [Adm_roomsDark.dc.html](canvas-src/Adm_roomsDark.dc.html) |

## 34 Simple editor

| Board | Size | Image | Source |
|---|---|---|---|
| Desktop · a question: just the essentials | 1440×900 | [Simple_edit.jpg](boards/34-simple-editor/Simple_edit.jpg) | [Simple_edit.dc.html](canvas-src/Simple_edit.dc.html) |
| Desktop · More options opened | 1440×900 | [Simple_more.jpg](boards/34-simple-editor/Simple_more.jpg) | [Simple_more.dc.html](canvas-src/Simple_more.dc.html) |
| Dark · Add a part: plain-word templates | 1440×900 | [Simple_add.jpg](boards/34-simple-editor/Simple_add.jpg) | [Simple_add.dc.html](canvas-src/Simple_add.dc.html) |
| Phone · a question | 390×844 | [Simple_phone.jpg](boards/34-simple-editor/Simple_phone.jpg) | [Simple_phone.dc.html](canvas-src/Simple_phone.dc.html) |
| Phone · Add a part | 390×844 | [Simple_phoneAdd.jpg](boards/34-simple-editor/Simple_phoneAdd.jpg) | [Simple_phoneAdd.dc.html](canvas-src/Simple_phoneAdd.dc.html) |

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

## 36 Music & sounds

| Board | Size | Image | Source |
|---|---|---|---|
| Music · shared parts (song row, art square, section title, ▶, Plays choice, moment chip) | 1600×856 | [MU_parts.jpg](boards/36-music-sounds/MU_parts.jpg) | [MU_parts.dc.html](canvas-src/MU_parts.dc.html) |
| 1 · Music & sounds (editor menu) · desktop + phone | 7170×936 | [MU_page.jpg](boards/36-music-sounds/MU_page.jpg) | [MU_page.dc.html](canvas-src/MU_page.dc.html) |
| 2 · Scene’s Music tab (side panel) · desktop + phone | 3220×936 | [MU_scene.jpg](boards/36-music-sounds/MU_scene.jpg) | [MU_scene.dc.html](canvas-src/MU_scene.dc.html) |
| 3 · Mixer (editor and host room) · desktop + phone | 7790×936 | [MU_mixer.jpg](boards/36-music-sounds/MU_mixer.jpg) | [MU_mixer.dc.html](canvas-src/MU_mixer.dc.html) |
| 4–5 · Media library and the library picker · desktop + phone | 6310×1992 | [MU_library.jpg](boards/36-music-sounds/MU_library.jpg) | [MU_library.dc.html](canvas-src/MU_library.dc.html) |

## 37 Before & after a scene

| Board | Size | Image | Source |
|---|---|---|---|
| Before & after a scene · shared parts and motion | 1960×1290 | [ST_parts.jpg](boards/37-before-after-a-scene/ST_parts.jpg) | [ST_parts.dc.html](canvas-src/ST_parts.dc.html) |
| Before the question · Title card and Scoreboard first (How it works: page 18, STv_explain) | 8840×1806 | [ST_before.jpg](boards/37-before-after-a-scene/ST_before.jpg) | [ST_before.dc.html](canvas-src/ST_before.dc.html) |
| After the reveal · Who got it right (0, 1, 6, 40) | 8840×1806 | [ST_right.jpg](boards/37-before-after-a-scene/ST_right.jpg) | [ST_right.dc.html](canvas-src/ST_right.dc.html) |
| After the reveal · Points this round (3, 40, teams) | 7360×1806 | [ST_points.jpg](boards/37-before-after-a-scene/ST_points.jpg) | [ST_points.dc.html](canvas-src/ST_points.dc.html) |
| After the reveal · Leader (one, tie) · Scoreboard itself stays RTv_scores (page 20) | 5880×1806 | [ST_leader.jpg](boards/37-before-after-a-scene/ST_leader.jpg) | [ST_leader.dc.html](canvas-src/ST_leader.dc.html) |
| Editor · add and remove steps before and after a scene (Scene tab) | 6740×936 | [ST_editor.jpg](boards/37-before-after-a-scene/ST_editor.jpg) | [ST_editor.dc.html](canvas-src/ST_editor.dc.html) |
| Scene bar · before the question, the scene (question → reveal), after the reveal | 1860×752 | [SceneBarBoard.jpg](boards/37-before-after-a-scene/SceneBarBoard.jpg) | [SceneBarBoard.dc.html](canvas-src/SceneBarBoard.dc.html) |
| Scene list · steps before and after shown as a small roadmap | 2646×936 | [SceneRoadmap.jpg](boards/37-before-after-a-scene/SceneRoadmap.jpg) | [SceneRoadmap.dc.html](canvas-src/SceneRoadmap.dc.html) |
| Scene bar · when the steps don’t fit: stacks, then chips | 2340×456 | [SceneBarOverflow.jpg](boards/37-before-after-a-scene/SceneBarOverflow.jpg) | [SceneBarOverflow.dc.html](canvas-src/SceneBarOverflow.dc.html) |

## 38 Guides (in-app manual)

| Board | Size | Image | Source |
|---|---|---|---|
| Help · Guides: home, a topic, dark | 4400×936 | [GD_topic.jpg](boards/38-guides-in-app-manual/GD_topic.jpg) | [GD_topic.dc.html](canvas-src/GD_topic.dc.html) |
| Show me on desktop and phone, Guides on the phone, and the guide pictures | 3880×2692 | [GD_show.jpg](boards/38-guides-in-app-manual/GD_show.jpg) | [GD_show.dc.html](canvas-src/GD_show.dc.html) |

## 39 Pick teams

| Board | Size | Image | Source |
|---|---|---|---|
| 1 · Make teams: players pick, drawn teams, captain vote · shared screen, phones, host | 4400×1862 | [TM_make.jpg](boards/39-pick-teams/TM_make.jpg) | [TM_make.dc.html](canvas-src/TM_make.dc.html) |
| 2 · Set up: name, colour, captain, celebration · shared screen, phones, host | 3780×936 | [TM_setup.jpg](boards/39-pick-teams/TM_setup.jpg) | [TM_setup.dc.html](canvas-src/TM_setup.dc.html) |
| 3 · Final teams · shared screen, phones, host | 3780×936 | [TM_final.jpg](boards/39-pick-teams/TM_final.jpg) | [TM_final.dc.html](canvas-src/TM_final.dc.html) |

## 40 Host round tools

| Board | Size | Image | Source |
|---|---|---|---|
| Host room · the round’s own tools in a Round tab (judging, categories, photos, answers, checks, duel) | 4400×2912 | [HT_tools.jpg](boards/40-host-round-tools/HT_tools.jpg) | [HT_tools.dc.html](canvas-src/HT_tools.dc.html) |

## Canvas part 2: “Party game redesign 2”

A canvas holds at most 40 pages, so page 41 and later live in a second canvas: https://claude.ai/artifact/FkkMXLUrgW4vRsf32Hv511 (its index is `canvas-src/canvas-part2.json`). Same rules, tokens and components.

## 41 Showing off

| Board | Size | Image | Source |
|---|---|---|---|
| Showing off what players made: pictures, drawings, videos · one by one, all at once, voting, the gallery | 5880×2788 | [SO_board.jpg](boards/41-showing-off/SO_board.jpg) | [SO_board.dc.html](canvas-src/SO_board.dc.html) (views in [Showcase.dc.html](canvas-src/Showcase.dc.html)) |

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
