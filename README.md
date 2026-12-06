# Summit Smash: Leader Fight - React Native

Native Expo SDK 58 conversion of the supplied Podium Panic live v10 source. The app uses React Native views, Expo Router, cached PNG gameplay artwork, and native shape effects. It does not embed the website in a WebView.

## Run

```sh
npm install
npx expo start
```

Use an SDK 58 development build. Native builds support both landscape directions, hide status/navigation bars, and inset controls around camera cutouts. All menu routes and pause/results panels use fixed, flexible layouts without vertical scrolling. Rebuild and reinstall after native configuration or module changes; Metro refresh alone cannot update those. For a browser preview, run `npm run web`.

## Included

- Original fighter vectors, arena artwork, logo, badges, and offline Baloo 2 font, with mobile exports and scalable gold/lilac buttons and cream panels.
- Lobby, fighter selection, five location choices, daily bonus, settings, help, pause, and results.
- Original deterministic projectile physics, swept collision detection, terrain profiles, computer aiming, camera tracking, and knockback.
- Pull left/down to aim and release to throw; accessible angle/power buttons and a Throw button are also available.
- Direct hits deal 26 damage, nearby ground impacts deal splash damage, and each fighter starts with 100 health.
- Saved fighter/arena selection, wallet, wins, battles, streak, settings, and one 250-coin bonus per local calendar day, using AsyncStorage.
- Battles stay paused after backgrounding until Resume is pressed. Route focus never dismisses a pause or result. Leaving an unfinished battle does not record a result.
- Finished duels award 50 coins for a win or 10 for a loss; each win in a streak of three or more also awards two gems. Results show the earned rewards once per duel.
- Outfit selection and purchase UI are removed. Characters display their classic appearance; legacy saved ownership and wallet data remain intact. Old shop deep links redirect home.
- Original synthesized cup/wood effects accompany menu taps, throws, direct hits, splashes, misses, and results. A quiet plucked-note music loop and effects have separate settings and stop in the background. No microphone permission is requested.
- Two-player mode remains unavailable. No real-money purchases, multiplayer server, or authentication are included.

## Code

- `src/app/`: Expo Router screens.
- `src/components/game/`: native UI, original vector fighter renderer, and battle view.
- `src/game/podium/battle.ts`: native battle state machine.
- `src/game/podium/{battle-physics,duel-model,duel-terrain}.js`: unchanged portable rules from v10, with typed interfaces in `rules.ts`.
- `src/game/podium/profile.tsx`: validated persistent profile and reward handling.
- `src/components/game/battle-stage.tsx`: cached terrain/fighter/cup images move together with a native camera transform. Native dots, segments and rings render the guide, trail and impact without an animated SVG bitmap. Visual updates have a 60 Hz budget; physics keeps its fixed 120 Hz integration. The React HUD updates on semantic changes, with aiming values limited to about 12 Hz.
- `plugins/with-landscape-game.cjs`: reproducible `sensorLandscape` Android configuration, applied by Expo prebuild.
- `assets/podium/`: artwork from the ZIP. `assets/fonts/OFL.txt` covers the bundled font.
- `assets/podium/mobile/`: 13 cropped graphics at 1×, 2×, and 3× density, generated with `npm run build:mobile-assets`. The original artwork remains intact; Metro chooses the device density automatically. Small icons no longer load complete atlases. Buttons and panels use generated PNG skins sliced into nine regions so corners stay fixed while straight edges stretch to fit.
- `assets/branding/`: game launcher icons rendered from the original fighter vectors. The splash screen uses the original title logo. Run `npm run build:branding` to regenerate the PNGs from their editable SVG sources.
- `assets/podium/outfits/`: six outfit previews at three densities plus editable SVGs, generated from the existing character vectors with `npm run build:outfits`.
- `assets/audio/`: eight original PCM WAV effects/music generated with `npm run build:audio`.

The browser's DOM/canvas animation rig is replaced with cached character artwork and native view transforms. Character poses and some responsive spacing differ from the browser original. Browser localStorage progress is not automatically transferred to the installed app.

## Verify

```sh
npm run lint
npm run typecheck
npm run test:game
npm run test:assets
npm run test:progression
npx expo export --platform android --output-dir .native-check
```

The gameplay check runs complete deterministic duels in all five arenas and checks AI turns, hit damage, knockback, pausing, throw gating, misses, and touch-aim cancellation. It also checks entry framing, the bounded guide against live physics, and incremental AI candidate limits/result equivalence. Android JavaScript export verifies bundling; it is not an APK or a substitute for a physical-device performance check.

The progression check verifies rewards, streak bonuses, purchase deductions, repeat equips, insufficient funds, and unchanged face colors. The asset check also verifies all outfit densities and WAV structure. Test landscape UI on 640×360, 720×360, and wide phones, including app background/return while paused, fullscreen system-gesture reveal, shop purchase/relaunch, and all three arenas. Native 60 FPS, thermals, audible mix, iOS safe areas, and rotation behavior need physical-device verification; the deterministic rules tests do not measure them.

The November 26 Android QA pass used the connected Samsung A52s (Android 14) at native resolution and a temporary 640×360 viewport. Lobby, fighter selection, arenas, help, settings, daily bonus, and outfits fitted without vertical scrolling. Native resolution was restored afterward. Fullscreen system-bar hiding, sensor-landscape configuration, active audio playback, throw/camera/AI progression, and a pause/background/foreground cycle were checked on the device. The final pause panel remained visible until Resume. iOS, long-session thermals, and a measured sustained frame-rate target remain outside that device pass.

The asset check verifies checksums of all 13 original images, sprite atlas dimensions, static asset references, fighter vector references, font files, and launcher configuration. `chai-trophy.png` is retained as source artwork but is not displayed, matching v10's replacement of that lobby image with the arena icon. Launcher icons and splash presentation require verification in an installed release build.

The original export is extracted locally into `.source-reference/` (ignored by Git). `node scripts/import-podium.cjs` can re-import its assets and portable rules after extraction.

## Android UI review — November 27, 2026

Reviewed on the connected Samsung A52s at 2400×1080 pixels and a temporary 640×360 dp viewport. This pass focuses on visual quality and mobile interaction. Performance profiling is a separate next step.

| Finding | Severity / principle | Fix |
| --- | --- | --- |
| Small outfit art and excess empty space | Major / content priority | Cards give their remaining height to the preview; prices are the unlock action, with an explicit explanation and accessible action label. |
| Vest recolors affected hands and feet; exported rival differed from the live figure | Major / consistency | Restrict shared orange colors to the vest, preserve skin, and export the rival's repaired shin using the outfit palette. All six previews regenerated. |
| Generic help icons did not explain the gesture | Minor / discoverability | Generated matching pull, aim-over-ridge, and release illustrations; shortened instructions to fit beside them. |
| Native-looking surfaces and small switch controls differed from the illustrated UI | Minor / consistency and touch ergonomics | Generated gold, lilac, and cream PNG skins; settings use whole-row switches with 48 dp visible controls and explicit ON/OFF labels. |
| Initial PNG slice gaps and translucent disabled surfaces | Major / rendering and readability, found during integration | Explicitly size images inside stretched slice containers, overlap seams by half a dp, and use opaque neutral disabled surfaces. Rechecked on the phone. |

The three priorities were outfit readability, faithful outfit colors, and consistent mobile controls. All are implemented. No critical layout blocker was observed in the tested screens. Lobby, fighters, arenas, shop, help, settings, daily bonus, battle HUD, and pause UI were inspected. Menus use fixed flex layouts without vertical scrolling, with fullscreen artwork and safe-area insets. Main buttons and battle adjustment controls retain 48 dp minimum touch targets. Landscape is intentional for this game.

Generated artwork lives in `assets/podium/ui-polish/`. The six selected full-resolution transparent sources and exact prompts are recorded in `assets/podium/ui-polish/generation.json`. Run `npm run build:ui-skins` to regenerate the density-aware exports. Three nine-slice surfaces and three tutorial illustrations total approximately 1.14 MiB across all densities. Labels remain native text, so the artwork can fit different widths without baking text into images. Existing character identity, arena art, icons, and logo are retained; the previous button/panel implementation is replaced.

Device screenshots are in the ignored `.expo/ui-polish-*` files. The device resolution is restored after compact testing. The progression check includes hand/foot color preservation; asset checks include every skin slice and tutorial density. These visual checks do not certify sustained frame rate, thermal behavior, iOS layout, or assistive-technology behavior.

## Revised home and location artwork

The follow-up design pass replaces the home battle button, profile plate, and daily reward tile with complete illustrated PNG components. A shared complete popup frame with an attached gold title ribbon now appears on daily bonus, settings, pause, and result views. Character names, reward values, button labels, and popup titles remain live text. The profile plate opens fighter selection. Outfit purchase/selection links and outfit previews are removed from the interface and bundle registry; both fighters use their classic look.

Rose Palace and Palm Coast are original generated backgrounds matching the existing Global Arena illustration. All five locations are selectable through two pages with 48 dp previous/next controls and an explicit Use/Play action. Preview selection is local until confirmed. Rose Palace reuses the Global terrain profile, and Palm Coast reuses Dunes; these are scenic variations with complete-duel checks, not newly invented physics levels. Saved selection supports both new ids.

Current lobby and dialog frames live in `assets/podium/lobby/`. Rose Palace and Palm Coast artwork lives in `assets/podium/locations/`.

On the Samsung A52s, this revision was inspected at native 2400×1080 pixels and temporary 640×360 dp: home, daily bonus, settings, both location pages, Rose Palace and Palm Coast battle scenes, and the pause popup. No vertical scrolling was introduced. A padding-related image sizing issue found during visual inspection was fixed by using a separate image container. Original resolution was restored. Lint, typecheck, asset validation, saved-location checks, and full deterministic duels across all five choices pass. Android bundle export passes. Performance profiling remains a separate task.

Follow-up image-generation set (completed in the next asset pass):

| Priority | Component | Recommended artwork | Intended logical size |
| --- | --- | --- | --- |
| 1 | Location cards | Normal/selected illustrated card rims, transparent preview window; keep scenery separate | 240×190 |
| 2 | Currency counters | Matching coin/gem pill frames with a quiet dark center | 112×40 |
| 3 | Utility controls | Matching square back, close, settings, pause, previous and next button family; normal/pressed/disabled | 48×48 |
| 4 | Battle HUD | Dedicated portrait/health frame and turn/wind badge, separate live health fill | 180×48 and 160×44 |
| 5 | Result accents | Victory trophy and good-game cup emblems for the existing popup frame | 96×96 |

The logo, character artwork, podium, chest, arena backgrounds and tutorial illustrations remain in use. The follow-up set uses separate live text, matching cream/honey/plum colors, and consistent light from above.

## Completed remaining PNG assets

All five artwork groups above are now generated and integrated. Ten selected PNG sources live in `assets/podium/ui-final/source/`: normal/selected location rims, a currency frame shared by coins and gems, normal/pressed/disabled square utility surfaces, a portrait/health frame, a turn/wind badge, a victory trophy, and a good-game cup. Exact built-in image-generation prompts and the final disabled-state correction are recorded in `assets/podium/ui-final/generation.json`.

Run `npm run build:final-ui` to regenerate the 1x/2x/3x exports and static Metro registry. Location rims and currency frames use nine-slice exports; other components use complete PNGs. All density exports total about 1.12 MiB. Transparent card centers preserve the scenery underneath. Utility faces remain opaque; the first disabled source had an unwanted transparent hole, which was regenerated and caught by the asset check.

Home counters, location cards, both page arrows, screen back buttons, popup close controls, settings, and battle pause now use the new artwork. Utility touch targets remain at least 48 dp. Battle portraits and live health fills sit over dedicated frames; current turn and wind remain live text inside the new dark badge. Win/loss popups display distinct emblems.

The connected Samsung A52s was inspected at native 2400×1080 pixels and temporary 640×360 dp. Home, card states, disabled arrows, a held/pressed next arrow, battle HUD, pause, and both result popup layouts were visually checked. Result popups were inspected with temporary in-memory preview states, without recording wins or changing the wallet; those preview changes were removed afterward. The original resolution was restored. Screenshots are in ignored `.expo/ui-final-*` files. Lint, typecheck, asset checks, progression checks, deterministic duels across all five locations, and Android bundle export pass. No vertical scrolling or new native dependencies were introduced. Sustained FPS, thermals, and iOS device checks remain outside this UI pass.

## Gameplay rendering and home location revision

The November 27 performance pass replaces the animated terrain SVG viewBox, rock pattern and fighter vectors with cached PNG textures exported from the existing artwork. `npm run build:battle-art` rebuilds 20 textures including the portrait exports; each is at most 2048 pixels on either axis. Terrain is rasterized from the collision height function, with automated opacity checks above/below that surface. Ground, fighters and cup share one camera transform, avoiding separate terrain/actor projection drift. Native dots, line segments and rings also replace the animated SVG effects canvas, removing its frame-by-frame bitmap uploads. The stage waits for its scene images to load before advancing the game and initializes camera framing before the first visible frame.

Computer aiming yields between small batches instead of searching all 1,241 candidates in one synchronous call. The visible guide computes only its 26 displayed points. Gameplay tests cover all five full duels, guide equivalence, solver budgets/results and initial ground clearance at multiple aspect ratios. Art tests cover the new texture manifest and collision alignment. No new native dependencies were added.

The home screen replaces its full-width bottom location strip with a scenic location card in the right column, using the existing illustrated PNG rim. The arena name and Change location action remain live text. Match totals sit below the daily bonus, and the character has more space. Classic menu characters share the cached gameplay artwork, eliminating native SVG shirt-mask cutouts. Native and 640×360 landscape home layouts were inspected on the Samsung A52s; no vertical scrolling was introduced.

The final arm64 Android release-mode QA APK was built and installed on the Samsung A52s (Android 14), preserving saved progress. The preview server was stopped during this test. In a 494-frame sample spanning a pull-to-aim throw and the computer response, `dumpsys gfxinfo` reported median 13 ms, p95 16 ms, p99 19 ms, zero missed vsync events and zero slow bitmap uploads. Android still reports deadline misses against the phone's 120 Hz display; the game's visual update budget is 60 Hz. These short rendering measurements are not a sustained-FPS or thermal certification. The earlier debug-renderer baseline had a 150 ms median; the final debug renderer measured 26 ms, so the debug/release measurements must not be treated as a controlled like-for-like speedup.

The Android splash logo width is now 160 dp to keep its full title inside the system splash mask. Release-mode aiming, direct-hit health updates, the computer response, pause/background/return, native and compact home layouts, and location-card navigation were checked on-device. Original screen resolution/density were restored. The local QA APK is `outputs/PodiumPanic-android-qa.apk`; it uses the generated project's development signing key for device testing, not a store upload credential.

## Supplied grouped SVG replacement

`assets/podium/characters/rival-motion.svg` is an exact copy of the supplied “Portrait — grouped SVG for motion 1.svg”. Its six masked groups remain editable. It replaces Chai Rival's full-body artwork and face portrait in the home screen, fighter selection and battle HUD, and appears in gameplay on either side according to the selected fighter. Chai Commander retains his original identity.

The build exports the SVG at 1x/2x/3x densities and derives foot anchors from visible alpha pixels. `assets/podium/battle/sources.json` records the source hash and export framing. All live character/portrait views use cached images and native transforms, retaining the existing throw, camera and impact motion without redrawing SVG paths each frame. The legacy vector character data remains an offline build source for Commander; it is no longer imported by the app's screens. No package or native configuration changes are required.

The replacement QA APK was built and installed on the connected Samsung A52s. Home, selection, portrait framing, the character as opponent/player, and the live throw/computer response were checked. A 449-frame release sample measured median 11 ms, p95 17 ms, p99 20 ms and zero slow bitmap uploads; this is a short sample, not a sustained-FPS certification. Lint, typecheck, source/asset validation, progression checks and full deterministic duels across all five locations pass.
