# Summit Smash: Leader Fight

An Expo SDK 58 / React Native landscape game with turn-based chai-cup physics, six fighters, six landmark backgrounds, a shop, daily bonuses and local saved progress.

The interface uses a Soft 2.5D Cartoon illustrated UI kit. The gameplay rules are preserved, and the original fighter drawings are kept in `art/original-pictures/`. The arenas use six supplied WebP landmark backgrounds and share the established collision terrain. In battle, `npm run build:arenas` widens each painting into a panorama, and `arena-scenery.ts` adds that arena's background ground, plants and animal spectators. `play-ground.ts` builds the hill the fighters stand on from the same materials. The menu fighters are built once, behind the opening screen, and kept in `fighter-wardrobe.ts`, so changing fighter or outfit never waits for a model. Trick throws (Giant, Bouncy, Dizzy) are defined in `specials.ts` and fighter lines in `banter.ts`.

## Run

```sh
npm install
npm run web
# SDK 58 development build on mobile:
npm start
```

## Verify

```sh
npm run lint
npm run typecheck
npm run test:game
npm run test:rig
npm run test:motion
npm run test:assets
npm run test:progression
npx expo export --platform android --output-dir .native-check
```

## Artwork and UI

- [Pre-change asset inventory and protected hashes](docs/ui-asset-audit.json)
- `art/ui-kit-v2/`: the supplied UI sheets. `scripts/build-ui-masters.cjs` cuts them into the masters.
- `art/original-ui/`: the earlier button frame, still used by the app icon script. The rest of the earlier UI kit is in the Git history.
- `assets/ui/source/`: WebP masters. They are only used by the build scripts and are not part of the app.
- `assets/ui/generation.json`: image-generation prompts of the earlier kit; the wordmark and the help pictures still come from it.
- `assets/ui/manifest.json`: optimized WebP exports, dimensions and density variants.
- `src/game/podium/cartoon-art.ts`: centralized static asset registry.
- `src/game/podium/design-system.ts`: shared UI colours and the corner size of every frame.
- `assets/podium/shop/fighter-*` and `avatar-*`: pictures of all fighters and outfits, rendered from the 3D models (260 x 370, soles at 353).
- `art/original-pictures/`: the original protected fighter drawings. They are not part of the app.

```sh
npm run build:ui
npm run build:branding
npm run build:outfits
npm run build:arenas
npm run build:models
```

`build:models` stores the fighters and weapons compactly; run it after exporting a model from Blender. `assets/fonts/Baloo2.ttf` is Baloo 2 without its Devanagari letters, because the game is in English; Hindi text would use the font of the phone.

Regenerate UI density exports from the selected generated masters; do not edit generated registries by hand. Native icon/splash changes require rebuilding and reinstalling the app. Do not hand-edit generated Android/iOS directories.

## Behavior

Pull left/down to aim and release to throw. Angle, power and Throw buttons provide an alternative. Battles are rendered in 3D. `fighter-motion.ts` decides each fighter's pose (aim, throw, hit by zone, miss, guard, tired, fall, victory) and `fighter-rig-3d.ts` applies it to the skeleton with inverse kinematics. `throw-grip.ts` is the single launch point shared by the guide, AI, projectile and hand. If 3D cannot start, a playable 2D view is used. Battles pause on backgrounding and remain paused until Resume. Unfinished battles do not record results.

Saved data includes fighter/arena selection, owned characters/outfits, wallet, match totals, streak, settings and daily reward progress. Coins unlock fighters/outfits; diamonds can be exchanged for coins. Diamond purchases are unavailable. The daily bonus follows a seven-claim track; missing days preserves your place.

There is no multiplayer service, real-money billing or authentication. Equipped outfits recolor the player's clothing in battle. Computer difficulty is chosen in Settings.

Android JavaScript export is a bundling check, not an APK. Device performance, thermals, native safe areas, rotation and release launcher presentation require installed-device verification. See the QA report for checks actually performed on this revision.

## Performance

The two supplied models are improved while loading in `hero-polish.ts` (colours, head size, collar, eyelids); the GLB files themselves are never changed. Didi and Santa are built in code from `fighter-parts.ts`. Chai's cup, Rival's briefcase and Didi's flower pot are light copies of the models in `assets/ref`, made by `scripts/build-props.py`; the other thrown objects are built in `fighter-model.ts`. `cartoon-material.ts` gives fighters, animals and thrown objects one look. `fighter-face.ts` moves mouths, brows and eyelids; mouths follow the loudness of the real recordings in `voice-mouths.ts`, so run `node scripts/build-voice-mouths.cjs` (needs ffmpeg) after changing the voices. The six animals are in `animals.ts`, and `animal-crowd.ts` draws all copies in four calls. `npm run test:motion` also checks triangle limits: 24,000 per fighter and 5,200 per animal.

`game-canvas.tsx` holds the settings of every 3D scene: at most 60 pictures a second, two pixels per point on very sharp screens, and no drawing while a match is paused. `buildCharacter` joins the pieces of the supplied models, so a fighter takes a few drawing orders instead of about thirty. Stretchable frames are drawn by `SkinSurface` from nine small pieces; no full-size copy is shipped.

## Sound

Effects and tunes are synthesised by `npm run build:sounds` (needs ffmpeg) into `assets/sounds`. The fighters speak the English lines of `banter.ts`; after changing a line, record it again with `scripts/build-voices.py` (setup is described at the top of the file). `sound-cues.ts` decides what a match should sound like and is covered by `npm run test:sound`; `sound.ts` plays it with `expo-audio`. The microphone and background playback are switched off in `app.json`. Adding `expo-audio` needs a new native build; an older build simply stays silent.
