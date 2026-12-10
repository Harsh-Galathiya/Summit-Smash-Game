# Asset and UX consistency audit — Summit Smash

Reviewed 8 December 2026. Context: landscape mobile game, established illustration system, navigation and arena-selection clarity. Lens: visual aesthetics and consistency in use. This is not a WCAG certification or a claim that every screen state has been tested on physical devices.

## Style verdict

The accurate style name is **Illustrated 2.5D Cartoon Game UI with Faceted Gold Frames**. It is a coherent visual family, with deliberate shape differences by role:

| Asset role | Consistent treatment |
| --- | --- |
| Titles and nameplates | Clipped corners, faceted gold rim, dark plum center, cream Baloo text |
| Panels and normal card labels | Cream surface, cocoa text, gold/cocoa illustrated edging |
| Primary actions | Gold/amber with dark text and the shared pressed treatment |
| Secondary actions | Blue with light text and consistent press motion |
| Highlighted choices | Stronger gold/plum treatment plus a checkmark |
| Unavailable actions | Gray face, explicit disabled wording/state |
| Positive rewards and enabled switches | Green accent, with explicit text/state |
| Coins, gems, gift and trophy artwork | Sculpted highlights, cocoa outlines, shared gold/purple accents |
| Characters and outfits | Preserved original geometric character family |
| Gameplay backgrounds | The six supplied cartoon landmark WebPs, unchanged |

Rounded interactive controls and organic reward silhouettes are intentional. Uniformity does not require turning every coin, character, toggle and button into a clipped rectangle. The shared palette, light direction, typography, outlines and depth keep these roles related.

## Asset coverage

- Reviewed the contact sheet for 47 existing UI masters and the three newer faceted frame/nameplate assets in use.
- Inspected the six supplied map illustrations and verified exact equality with their supplied WebP files.
- Rechecked live use of frames, action buttons, arrows, checkmarks, shop currency art, outfit sprites, toggles, tutorial illustrations, HUD and pause artwork.
- Asset validation covers the retained protected originals, existing density exports, and all static image references. It does not represent manual inspection of every exported pixel at every density.

## Findings and corrections

### Critical

No critical visual-consistency defect found in the inspected settled states.

### Major — corrected

1. **Mixed menu heading patterns** — the arena chooser used an illustrated title plate, while other full-screen menus used an unframed heading. Added shared `GameScreenHeader` and reused it in `Screen` and the chooser. Dialog banners now reuse the same `IllustratedFrame` artwork, with dialog-specific title alignment retained. (Principle: consistency and repetition.)
2. **Unselected arena labels competed with the highlight** — every label had the same strongly accented plum/gold plate. Unselected labels now use cream/cocoa; the highlighted label retains plum/gold and a check. This also matches the selected/unselected language in the shop and roster. (Principles: emphasis and grouping.)

### Minor — corrected

- The same check badge described both the saved arena and a previewed choice as “Selected arena.” Labels now distinguish **Current arena** from **Highlighted arena**, while keeping the existing confirmation behavior.
- Extracted the faceted frame renderer into one shared component instead of retaining an arena-only copy. Its structural artwork loads eagerly on web, including while a dialog entrance animation begins.
- Clarified the style description in `ART-DIRECTION.md` and the design-system comment. A purely flat/faceted description did not accurately describe the soft beveled controls and sculpted reward artwork.

## Visual QA

Live browser review at **640 × 360** covered:

- Lobby: profile, wallet, navigation shortcuts, platform, arena selector and Battle.
- Fighter collection: framed title, selected roster card, preview and Done.
- Arena chooser: shared heading, muted unselected labels, highlighted label, saved/preview distinction and unchanged Back behavior.
- Shop: Characters, Coins, Diamonds and Outfits. Currency and outfit artwork was rechecked after loading; temporary first-paint placeholders were not treated as final artwork.
- Settings: title plate, close control, switches and primary/secondary actions.
- Player profile: avatar, stat panels, typography and close control.
- Daily bonus: title, today/upcoming reward distinction and green claim action. No reward was claimed.
- Help: matching tutorial artwork, card body text and confirmation action.
- Gameplay HUD and pause: shared palette, health bars, controls and updated dialog banner. The test battle was left without completing a match.

Victory/loss states were reviewed through the shared component code and existing QA imagery; they were not induced in the live saved profile during this audit. No purchase, outfit change, settings toggle, or reward claim was performed. Indian Palace, Chai Commander, 12,480 coins, 86 diamonds and zero wins remained in the lobby afterward.

## Working well

- One game text component supplies Baloo throughout the UI.
- Cocoa/cream text contrast, amber actions and plum sections repeat consistently.
- Existing 48-point navigation/action targets were retained; compact arena cards remain 64 points high.
- Existing upper-left highlights and lower-right depth agree across the UI family.
- The six WebP maps and protected character/outfit/terrain artwork remain unchanged.
- Final browser console review found no errors or warnings.

## Verification and limitations

| Check | Result |
| --- | --- |
| Expo lint | PASS |
| TypeScript | PASS |
| Retained artwork integrity | PASS: 81 protected original files unchanged |
| UI export/reference validation | PASS: 600 existing density exports and 248 static references |
| Supplied WebP integrity | PASS: all six files match their supplied originals |
| Browser console | No errors or warnings captured in the final review |

Physical Android rendering, every font-scale setting, all possible scroll positions and every animation frame have not been exhaustively tested. No new artwork or dependencies were added for this audit.

**Overdesign verdict:** controlled after reducing unselected-card emphasis. The shop is intentionally denser than the arena preview; product cards retain equal visual priority while disabled actions are explicit.

**Top three priorities addressed:** shared title treatment, clearer highlighted-state hierarchy, and distinct saved-versus-previewed arena semantics.
