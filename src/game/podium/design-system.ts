/** Illustrated 2.5D cartoon UI: faceted gold frames, soft beveled controls, shared cream/cocoa/plum palette. */
export const gameTheme = {
  colors: {
    ink: '#482b40', cream: '#fff0d2', paper: '#fff6df', muted: '#795842',
    gold: '#ffbe36', orange: '#f68b24', blue: '#39b5f8', green: '#83d525',
    red: '#ff6259', purple: '#8e4dce', plum: '#43245f', gray: '#9e98aa',
    scrim: '#21132c99', white: '#fffaf0',
  },
  spacing: [0, 4, 8, 12, 16, 20, 24, 32] as const,
  type: { caption: 12, body: 14, label: 16, title: 24, display: 32 },
  target: 48,
  icon: { small: 20, normal: 28, large: 40 },
  motion: { press: 90, popup: 180, progress: 210, reward: 320 },
  breakpoints: { narrow: 510, compact: 720, short: 420 },
} as const;
