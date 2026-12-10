# Summit Smash: Leader Fight — Soft 2.5D Cartoon UI

Reference: the supplied **Summit Smash Cartoon UI Kit.png**. Mobile landscape first. The kit supplies the UI's shape, lighting, palette and visual weight; it is never used as a screen background.

## Protected artwork and behavior

The geometric fighters, faces, outfits, poses, cached character exports, environment backdrops, terrain and projectile remain intact. `ui-asset-audit.json` records pre-change paths, consumers and 94 protected asset hashes. The cached exports retain the existing SVG appearance without introducing animated SVG rasterization. Physics, AI, wind, damage, turn management, rewards, purchases, wallet values and persistence are outside this change.

## Visual system

- Amber/orange: primary Battle / Throw. Blue: secondary navigation. Green: claim/success. Red: cancel. Purple: headers, selected tabs and progression. Gray: disabled.
- Warm cream content surfaces; dark cocoa body text; cream text on purple headers. No text or changing values baked into UI backgrounds.
- Baloo 2 throughout. Caption 12, body 14, label 16, title 24, display 32 logical pixels; retain compact-screen adjustments.
- Spacing: 4, 8, 12, 16, 20, 24, 32. Touch targets at least 48 logical pixels for primary controls. Central fighters and aiming trajectories take priority over decoration.
- Consistent top-left light, restrained cocoa outline, rounded sculpted bevel, semi-matte face and short contact shadow.
- Nine-slice frames preserve corners and border widths. Use full transparent images for icons and reward illustrations. All production artwork has 1x/2x/3x WebP exports.
- Press feedback uses lightweight compression; primary amber and utility buttons also have generated pressed artwork. Disabled utility artwork is separate. Other colored actions share their default artwork with compression feedback rather than claiming separately generated pressed masters.
- Popup entrance: 180 ms; health/progress: 210 ms. No changes to battle update frequency or fixed-step physics. Currency and claimed-gift feedback use short Reanimated pulses.

Tokens: `src/game/podium/design-system.ts`. Registry: `src/game/podium/cartoon-art.ts`. Rebuild: `npm run build:ui`. Generated masters and exact prompts: `assets/ui/source/` and `assets/ui/generation.json`.

## Asset replacement plan

Status: the replacements below are integrated, the old UI targets are retired, and all 47 generated masters have production exports. `ui-asset-audit.json` includes each pre-change direct asset path and its final status. No assets for existing features are awaiting generation; shared surface/state reuse and device QA limits are listed in `UI-QA.md`.

| Previous asset / component | Purpose / screens | Action | New master / implementation |
| --- | --- | --- | --- |
| `ui-polish/button-gold-*`, `kit-action-face.tsx` SVG | Actions throughout app | REDESIGN | Six amber/blue/green/red/purple/gray buttons; amber pressed state |
| `ui-polish/panel-cream-*` | Help, settings, statistics | REDESIGN | `panel-cream` |
| `lobby/sandstone-modal-frame` | Pause, result, purchase, settings, profile, rewards | REDESIGN | Scalable cream panel with independent purple header |
| `lobby/summit-cream-shortcut`, `summit-cream-match` | Home shortcuts / arena choice | REDESIGN | Shared illustrated cream surface + independent feature icons |
| `lobby/summit-profile-parchment` | Home profile | REDESIGN | Cream frame + unchanged fighter portrait |
| `lobby/summit-gift-parchment` | Home daily gift | REDESIGN | Cream card + generated gift; claimed state uses visible checkmark and label |
| `lobby/summit-weekly-chest` | Seventh daily reward | REDESIGN | Purple/gold chest |
| `lobby/summit-fighter-platform`, `fighter-showcase` | Home / fighter selection | REDESIGN | Lavender/gold platform |
| `lobby/fighter-roster-frame`, `ui-final/location-*` | Fighters / arena cards | REDESIGN | Default purple-tab frame and selected amber-tab frame |
| `lobby-artwork.tsx` SVGs | Battle CTA, fighter name, Shop, check, chevron | REDESIGN | Image-backed amber button, purple nameplate, generated icons |
| `lobby-button-face.tsx` SVGs | Home currency counters / utility | REDESIGN | Cocoa wallet frame, square utility surfaces |
| `ui-final/utility-*` | Back / close / pause / arrows | REDESIGN | Default, pressed and disabled square buttons |
| `ui-final/status-frame` | Loading / turn indicator | REDESIGN | Purple panel |
| `battle/hud-*`, `pause-crest` | Live battle HUD | REDESIGN | Wallet, purple panel, cream control panel, amber action button, pause icon |
| `ui-final/result-*` | Victory / loss | REDESIGN | Gold trophy and silver good-game cup |
| `mobile/icon-*`, badges | Navigation / currencies | REDESIGN | Illustrated icon family, golden coin, purple diamond |
| `shop/coin-pack`, `diamond-pack` | Shop packs | REDESIGN | Coin-stack and diamond-stack illustrations |
| Code-only shop cards/tabs | Shop | REDESIGN | Cream cards, purple inset display, selected purple tabs |
| Code-only reward tiles | Rewards | REDESIGN | Cream/default and amber/current cards + claimed checkmark |
| Code-only toggle controls | Settings | REDESIGN | Illustrated ON/OFF switches, visible state labels |
| Code-only health/loading bars | Battle / launch | REDESIGN | Separate illustrated track and fill |
| `ui-polish/tutorial-*` | How to play | REDESIGN | Pull down-left, aim over ridge, release gesture diagrams; no regenerated fighters |
| Branding title / launch composition | Startup | REDESIGN | New wordmark, retained original fighters and arena background |
| App icon, adaptive foreground, splash, favicon | Native / web launch | REDESIGN | New illustrated framing with original fighter and new wordmark |
| Character SVGs / cached fighters / avatars / outfits | Home, shop, fighters, battle | KEEP | Byte-for-byte protected exports |
| Five arena backdrops / terrain / cup | Arena selection and gameplay | KEEP | Preserve collision alignment and camera coverage |
| Original unused UI atlases and superseded exports | None after migration | REMOVE after verification | New centralized registry replaces old UI folders |

Notification, XP, energy, missions, audio controls, video ads and premium offer features are not added. Their sample kit components are not needed by the existing game. Shared frame masters serve multiple screens rather than generating duplicate artwork for each usage.

## Verification

See `UI-QA.md` for checks actually run, screenshots, regression results and limitations. Generated artwork is independent high-resolution output from the built-in image tool, not cropped from the reference sheet. Asset export performs trimming, resizing, WebP compression and nine-slice extraction only.
