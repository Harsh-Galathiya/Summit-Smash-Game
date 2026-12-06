# Summit Smash — Home screen UI review

**Review date:** 28 November 2026  
**Scope:** Updated home screen, Global Arena, Chai Commander in the Classic outfit. The live web view was inspected at 1280 × 720.

## Design review

| Area | Result |
| --- | --- |
| Profile | New top-left illustrated nameplate shows the selected fighter portrait and real win count. It opens the local player profile with battles, wins, and win streak. |
| Fighters and Shop | Each shortcut now has its own beveled face, icon, and live label. The vertical stack remains clear of the fighter and the Daily Gift card. |
| Wallet and utilities | Coin and gem badges use individual faces. Help and Settings keep the approved icons on dedicated 48 × 48 buttons. The counters are read-only. |
| Fighter showcase | Equal side columns center the podium. Offsets account for transparent padding around the sprites; Chai Commander’s feet visibly sit on the platform in the reviewed view. |
| Match entry | Battle remains the strongest control, with Change Arena immediately above it and Daily Gift in a separate area. |
| Visual consistency | Bronze and gold edges, dark insets, and the existing character and arena artwork tie the new controls into the approved game kit. |

## Verification

- Lint and TypeScript checks passed.
- Visually checked the rendered lobby after reload. The profile, both rail shortcuts, wallet, main controls, fighter, and podium were visible and did not overlap in the reviewed view.
- Opened Profile and confirmed its stats rendered. Opened Shop and confirmed its outfit catalog. Opened Fighters and returned to the lobby.
- Confirmed routing from the lobby to Help, Settings, Change Arena, and Daily Gift. Battle reached the match route; a complete match was outside this review.

## Before release

1. Check the lobby on the Samsung A52s in landscape, including clearance from the camera cutout and the reachability of the bottom controls.
2. Switch to Chai Rival and try a non-Classic outfit on-device to confirm foot placement for the other sprites.
3. Check compact landscape and long wallet values. Verify a reward claim and a completed battle separately if doing a full release smoke test.

**Verdict:** Ready for device QA. This review does not certify the Android layout.
