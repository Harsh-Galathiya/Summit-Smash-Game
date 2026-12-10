# Summit Smash: Leader Fight

An Expo SDK 58 / React Native landscape game with turn-based chai-cup physics, three fighters, six landmark backgrounds, a shop, daily bonuses and local saved progress.

The interface uses a Soft 2.5D Cartoon illustrated UI kit. Original geometric fighter artwork, outfits and gameplay rules are preserved. The arenas use six supplied WebP landmark backgrounds and share the established collision terrain.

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
npm run test:assets
npm run test:progression
npx expo export --platform android --output-dir .native-check
```

## Artwork and UI

- [Design system and asset replacement plan](docs/UI-REDESIGN.md)
- [Pre-change asset inventory and protected hashes](docs/ui-asset-audit.json)
- [Visual QA and limitations](docs/UI-QA.md)
- [Generated artwork contact sheet](docs/ui-artwork-contact-sheet.png)
- `assets/ui/source/`: 47 independent high-resolution generated PNG masters.
- `assets/ui/generation.json`: exact image-generation prompts and reference.
- `assets/ui/manifest.json`: optimized WebP exports, dimensions and density variants.
- `src/game/podium/cartoon-art.ts`: centralized static asset registry.
- `src/game/podium/design-system.ts`: shared UI tokens.
- `assets/podium/characters/`, `outfits/`, `battle/`, and character files in `shop/`: original protected artwork.

```sh
npm run build:ui
npm run build:branding
npm run build:battle-art
npm run build:outfits
```

Regenerate UI density exports from the selected generated masters; do not edit generated registries by hand. Native icon/splash changes require rebuilding and reinstalling the app. Do not hand-edit generated Android/iOS directories.

## Behavior

Pull left/down to aim and release to throw. Angle, power and Throw buttons provide an alternative. Battles pause on backgrounding and remain paused until Resume. Unfinished battles do not record results.

Saved data includes fighter/arena selection, owned characters/outfits, wallet, match totals, streak, settings and daily reward progress. Coins unlock fighters/outfits; diamonds can be exchanged for coins. Diamond purchases are unavailable. The daily bonus follows a seven-claim track; missing days preserves your place.

There is no multiplayer service, real-money billing, authentication or active audio playback. Equipped outfit art is used in the lobby/shop; battle fighters retain their classic appearance.

Android JavaScript export is a bundling check, not an APK. Device performance, thermals, native safe areas, rotation and release launcher presentation require installed-device verification. See the QA report for checks actually performed on this revision.
