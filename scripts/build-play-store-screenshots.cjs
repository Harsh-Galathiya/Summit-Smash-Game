// Build official 1920x1080 landscape screenshots for Google Play Store listing.
const fs = require("node:fs");
const path = require("node:path");
const { Resvg } = require("@resvg/resvg-js");
const root = path.resolve(__dirname, "..");
const outputDir = path.join(root, "assets/branding/screenshots");
fs.mkdirSync(outputDir, { recursive: true });

const fontPath = path.join(root, "assets/fonts/Baloo2.ttf");
const resvgOptions = {
  font: {
    fontFiles: [fontPath],
    loadSystemFonts: false,
    defaultFontFamily: "Baloo 2",
  },
  fitTo: { mode: "width", value: 1920 },
};

function readBase64(file, mime) {
  const p = path.join(root, file);
  if (!fs.existsSync(p)) throw new Error(`Missing asset: ${file}`);
  const b = fs.readFileSync(p);
  const m = mime || (file.endsWith(".jpg") ? "image/jpeg" : file.endsWith(".webp") ? "image/webp" : "image/png");
  return `data:${m};base64,${b.toString("base64")}`;
}

const assets = {
  globalArenaJpg: readBase64("assets/podium/global-arena.jpg"),
  illustratedGlobal: readBase64("assets/podium/battle/illustrated-global.jpg"),
  illustratedDunes: readBase64("assets/podium/battle/illustrated-dunes.jpg"),
  rosePalace: readBase64("assets/podium/locations/rose-palace.webp"),
  sunsetDunes: readBase64("assets/podium/sunset-dunes.webp"),
  pineValley: readBase64("assets/podium/pine-valley.webp"),
  palmCoast: readBase64("assets/podium/locations/palm-coast.webp"),
  terrainGlobal: readBase64("assets/podium/battle/terrain-global.webp"),
  terrainDunes: readBase64("assets/podium/battle/terrain-dunes.webp"),
  fighterChai: readBase64("assets/podium/battle/fighter-chai.webp"),
  fighterRival: readBase64("assets/podium/battle/fighter-rival.webp"),
  fighterScout: readBase64("assets/podium/shop/fighter-scout.webp"),
  avatarChai: readBase64("assets/podium/battle/avatar-chai.webp"),
  avatarRival: readBase64("assets/podium/battle/avatar-rival.webp"),
  avatarScout: readBase64("assets/podium/shop/avatar-scout.webp"),
  cup: readBase64("assets/podium/battle/cup.webp"),
  hudPlayer: readBase64("assets/podium/battle/hud-player.webp"),
  hudCpu: readBase64("assets/podium/battle/hud-cpu.webp"),
  hudTurn: readBase64("assets/podium/battle/hud-turn.webp"),
  hudAdjust: readBase64("assets/podium/battle/hud-adjust.webp"),
  hudThrow: readBase64("assets/podium/battle/hud-throw.webp"),
  badgeCoin: readBase64("assets/podium/mobile/badge-coin.webp"),
  badgeGem: readBase64("assets/podium/mobile/badge-gem.webp"),
  weeklyChest: readBase64("assets/podium/lobby/summit-weekly-chest.webp"),
  platform: readBase64("assets/podium/lobby/summit-fighter-platform.webp"),
  modalFrame: readBase64("assets/podium/lobby/sandstone-modal-frame.webp"),
  resultVictory: readBase64("assets/podium/ui-final/result-victory.webp"),
  chaiRoyal: readBase64("assets/podium/outfits/chai-royal.webp"),
  rivalJade: readBase64("assets/podium/outfits/rival-jade.webp"),
  chaiMidnight: readBase64("assets/podium/outfits/chai-midnight.webp"),
  wordmark: readBase64("assets/branding/wordmark.webp"),
};

function escapeXml(unsafe) {
  return String(unsafe)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function banner(title, subtitle) {
  return `
    <g transform="translate(960 75)">
      <rect x="-420" y="-45" width="840" height="74" rx="22" fill="#21152bd8" stroke="#d5a153" stroke-width="3"/>
      <text x="0" y="-10" text-anchor="middle" font-family="Baloo 2" font-size="28" font-weight="bold" fill="#ffd16e" letter-spacing="1">${escapeXml(title)}</text>
      <text x="0" y="18" text-anchor="middle" font-family="Baloo 2" font-size="16" fill="#fdf0d5" opacity="0.92">${escapeXml(subtitle)}</text>
    </g>
  `;
}

// ==========================================
// SCREENSHOT 1: Real-time Physics Duels
// ==========================================
function screenshot1() {
  const points = [];
  // Trajectory arc from chai origin (340, 560) to peak (900, 310) to rival (1480, 520)
  for (let i = 0; i <= 24; i++) {
    const t = i / 24;
    const x = 340 + t * (1480 - 340);
    const y = 560 - 4 * 320 * t * (1 - t) - t * 40;
    points.push([x, y]);
  }
  const dots = points.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${i === 16 ? 0 : 5}" fill="#ffd16e" opacity="${0.4 + (i / 24) * 0.6}" filter="drop-shadow(0 0 4px #ffd16e)"/>`).join("");
  const cupPos = points[16];

  return `
    <svg width="1920" height="1080" viewBox="0 0 1920 1080" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="skyGrad1" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#2d1c3a"/>
          <stop offset="0.6" stop-color="#492d56"/>
          <stop offset="1" stop-color="#7a4a62"/>
        </linearGradient>
      </defs>
      <rect width="1920" height="1080" fill="url(#skyGrad1)"/>
      <image href="${assets.illustratedGlobal}" x="0" y="0" width="1920" height="720" preserveAspectRatio="xMidYMid slice" opacity="0.85"/>
      <rect width="1920" height="1080" fill="#2d1b32" opacity="0.2"/>
      
      <!-- Collision Terrain -->
      <image href="${assets.terrainGlobal}" x="0" y="320" width="1920" height="760" preserveAspectRatio="none"/>

      <!-- Chai Commander (Player) -->
      <g transform="translate(220 440)">
        <image href="${assets.fighterChai}" x="0" y="0" width="240" height="340"/>
        <!-- Aim Pointer Guide -->
        <g transform="translate(180 120) rotate(-42)">
          <line x1="0" y1="0" x2="110" y2="0" stroke="#ffd16e" stroke-width="6" stroke-linecap="round" stroke-dasharray="8 6"/>
          <polygon points="115,0 100,-8 100,8" fill="#ffd16e"/>
        </g>
      </g>

      <!-- Projectile Trajectory & Flying Cup -->
      <g stroke="#ffd16e" stroke-width="3" fill="none" opacity="0.8">
        ${dots}
      </g>
      <g transform="translate(${cupPos[0]} ${cupPos[1]}) rotate(35)">
        <circle cx="0" cy="0" r="28" fill="#ffd16e" opacity="0.35"/>
        <image href="${assets.cup}" x="-28" y="-28" width="56" height="56"/>
      </g>

      <!-- Chai Rival (CPU) -->
      <g transform="translate(1440 380) scale(-1 1)">
        <image href="${assets.fighterRival}" x="-240" y="0" width="240" height="340"/>
      </g>

      <!-- Top Battle HUD -->
      <g transform="translate(60 140)">
        <!-- Player Plate -->
        <g transform="translate(0 0)">
          <image href="${assets.hudPlayer}" x="0" y="0" width="460" height="85"/>
          <image href="${assets.avatarChai}" x="14" y="8" width="68" height="68"/>
          <text x="96" y="38" font-family="Baloo 2" font-size="22" font-weight="bold" fill="#fff3d9">Chai Commander</text>
          <text x="96" y="66" font-family="Baloo 2" font-size="18" font-weight="bold" fill="#75e297">100 / 100 HP</text>
          <rect x="230" y="46" width="200" height="18" rx="9" fill="#1b1220"/>
          <rect x="232" y="48" width="196" height="14" rx="7" fill="#4caf50"/>
        </g>
        <!-- Center Turn Crest -->
        <g transform="translate(730 -8)">
          <image href="${assets.hudTurn}" x="0" y="0" width="280" height="92"/>
          <text x="140" y="40" text-anchor="middle" font-family="Baloo 2" font-size="20" font-weight="bold" fill="#ffd16e">TURN 2</text>
          <text x="140" y="68" text-anchor="middle" font-family="Baloo 2" font-size="16" fill="#fdf0d5">WIND: 2.4 m/s ➔</text>
        </g>
        <!-- CPU Plate -->
        <g transform="translate(1340 0)">
          <image href="${assets.hudCpu}" x="0" y="0" width="460" height="85"/>
          <image href="${assets.avatarRival}" x="378" y="8" width="68" height="68"/>
          <text x="364" y="38" text-anchor="end" font-family="Baloo 2" font-size="22" font-weight="bold" fill="#fff3d9">Chai Rival</text>
          <text x="364" y="66" text-anchor="end" font-family="Baloo 2" font-size="18" font-weight="bold" fill="#f48270">75 / 100 HP</text>
          <rect x="30" y="46" width="200" height="18" rx="9" fill="#1b1220"/>
          <rect x="32" y="48" width="146" height="14" rx="7" fill="#e57373"/>
        </g>
      </g>

      <!-- Bottom Aim Dial Controls -->
      <g transform="translate(60 930)">
        <image href="${assets.hudAdjust}" x="0" y="0" width="230" height="88"/>
        <text x="115" y="38" text-anchor="middle" font-family="Baloo 2" font-size="16" fill="#ffd16e">AIM ANGLE</text>
        <text x="115" y="68" text-anchor="middle" font-family="Baloo 2" font-size="24" font-weight="bold" fill="#ffffff">44°</text>
      </g>
      <g transform="translate(310 930)">
        <image href="${assets.hudAdjust}" x="0" y="0" width="230" height="88"/>
        <text x="115" y="38" text-anchor="middle" font-family="Baloo 2" font-size="16" fill="#ffd16e">TOSS POWER</text>
        <text x="115" y="68" text-anchor="middle" font-family="Baloo 2" font-size="24" font-weight="bold" fill="#ffffff">72%</text>
      </g>
      <g transform="translate(1620 930)">
        <image href="${assets.hudThrow}" x="0" y="0" width="230" height="88"/>
        <text x="115" y="54" text-anchor="middle" font-family="Baloo 2" font-size="24" font-weight="bold" fill="#2d170b">TOSS CUP!</text>
      </g>

      ${banner("PHYSICS-BASED CHAI TOSSING", "Adjust aim angle & power, read real-time wind, and out-toss your opponent!")}
    </svg>
  `;
}

// ==========================================
// SCREENSHOT 2: 5 Spectacular Arenas
// ==========================================
function screenshot2() {
  const cards = [
    { name: "Global Arena", sub: "Mountain Terraces", img: assets.illustratedGlobal, selected: false, x: 230 },
    { name: "Rose Palace", sub: "Courtyard &amp; Gardens", img: assets.rosePalace, selected: true, x: 740 },
    { name: "Sunset Dunes", sub: "Desert Canyons &amp; Mesas", img: assets.sunsetDunes, selected: false, x: 1250 }
  ];

  const renderedCards = cards.map(c => `
    <g transform="translate(${c.x} 270)">
      <rect x="-10" y="-10" width="460" height="580" rx="24" fill="#23172e" stroke="${c.selected ? "#ffd16e" : "#5a3a60"}" stroke-width="${c.selected ? 6 : 3}"/>
      <clipPath id="clip-${c.name}">
        <rect x="0" y="0" width="440" height="380" rx="16"/>
      </clipPath>
      <image href="${c.img}" x="0" y="0" width="440" height="380" preserveAspectRatio="xMidYMid slice" clip-path="url(#clip-${c.name})"/>
      <rect x="0" y="320" width="440" height="60" fill="linear-gradient(to bottom, transparent, #23172ecc)"/>
      <text x="220" y="435" text-anchor="middle" font-family="Baloo 2" font-size="28" font-weight="bold" fill="#ffd16e">${c.name}</text>
      <text x="220" y="470" text-anchor="middle" font-family="Baloo 2" font-size="18" fill="#e6d4e8">${c.sub}</text>
      ${c.selected
        ? `<rect x="70" y="495" width="300" height="52" rx="14" fill="#ffd16e"/>
           <text x="220" y="530" text-anchor="middle" font-family="Baloo 2" font-size="20" font-weight="bold" fill="#2d170b">✓ CURRENT ARENA</text>`
        : `<rect x="110" y="495" width="220" height="52" rx="14" fill="#4d3056" stroke="#b688c2" stroke-width="2"/>
           <text x="220" y="530" text-anchor="middle" font-family="Baloo 2" font-size="18" font-weight="bold" fill="#ffd16e">SELECT</text>`}
    </g>
  `).join("");

  return `
    <svg width="1920" height="1080" viewBox="0 0 1920 1080" xmlns="http://www.w3.org/2000/svg">
      <image href="${assets.rosePalace}" x="0" y="0" width="1920" height="1080" preserveAspectRatio="xMidYMid slice"/>
      <rect width="1920" height="1080" fill="#1b1022" opacity="0.68"/>

      <!-- Modal container backdrop -->
      <rect x="150" y="150" width="1620" height="840" rx="32" fill="#25162ff0" stroke="#d5a153" stroke-width="4"/>

      <!-- Header Ribbon -->
      <g transform="translate(960 210)">
        <rect x="-240" y="-30" width="480" height="54" rx="16" fill="#8d563a" stroke="#ffd16e" stroke-width="3"/>
        <text x="0" y="8" text-anchor="middle" font-family="Baloo 2" font-size="26" font-weight="bold" fill="#ffd16e">ARENA SELECTION</text>
      </g>

      ${renderedCards}

      <!-- Bottom Arena Navigation Pills -->
      <g transform="translate(960 920)">
        <text x="-480" y="0" font-family="Baloo 2" font-size="20" fill="#ffd16e" font-weight="bold">ALL 5 LOCATIONS:</text>
        <text x="-260" y="0" font-family="Baloo 2" font-size="18" fill="#e6d4e8">Global Arena  •  Sunset Dunes  •  Pine Valley  •  Rose Palace  •  Palm Coast</text>
      </g>

      ${banner("5 DYNAMIC BATTLE ARENAS", "Master unique terrain curves, elevations, and scenic backdrops!")}
    </svg>
  `;
}

// ==========================================
// SCREENSHOT 3: Champion Lobby & Daily Rewards
// ==========================================
function screenshot3() {
  return `
    <svg width="1920" height="1080" viewBox="0 0 1920 1080" xmlns="http://www.w3.org/2000/svg">
      <image href="${assets.globalArenaJpg}" x="0" y="0" width="1920" height="1080" preserveAspectRatio="xMidYMid slice"/>
      <rect width="1920" height="1080" fill="#1f1426" opacity="0.45"/>

      <!-- Center Champion Podium & Chai -->
      <g transform="translate(960 520)">
        <image href="${assets.platform}" x="-220" y="160" width="440" height="160"/>
        <image href="${assets.fighterChai}" x="-130" y="-80" width="260" height="370"/>
      </g>

      <!-- Left Profile Stats Card -->
      <g transform="translate(100 200)">
        <rect x="0" y="0" width="420" height="260" rx="24" fill="#2d1b32f2" stroke="#d5a153" stroke-width="3"/>
        <image href="${assets.avatarChai}" x="24" y="24" width="80" height="80"/>
        <text x="120" y="56" font-family="Baloo 2" font-size="24" font-weight="bold" fill="#ffd16e">Chai Commander</text>
        <text x="120" y="86" font-family="Baloo 2" font-size="16" fill="#75e297">Rank: Master Fighter</text>
        <line x1="24" y1="124" x2="396" y2="124" stroke="#5a3a60" stroke-width="2"/>
        <g transform="translate(40 160)">
          <text x="0" y="0" font-family="Baloo 2" font-size="16" fill="#d9c3df">Battles</text>
          <text x="0" y="32" font-family="Baloo 2" font-size="24" font-weight="bold" fill="#ffffff">24</text>
        </g>
        <g transform="translate(160 160)">
          <text x="0" y="0" font-family="Baloo 2" font-size="16" fill="#d9c3df">Victories</text>
          <text x="0" y="32" font-family="Baloo 2" font-size="24" font-weight="bold" fill="#ffd16e">20</text>
        </g>
        <g transform="translate(280 160)">
          <text x="0" y="0" font-family="Baloo 2" font-size="16" fill="#d9c3df">Win Streak</text>
          <text x="0" y="32" font-family="Baloo 2" font-size="24" font-weight="bold" fill="#ff7675">🔥 5</text>
        </g>
      </g>

      <!-- Left Bottom Daily Gift Card -->
      <g transform="translate(100 700)">
        <rect x="0" y="0" width="420" height="190" rx="20" fill="#2b1a35f0" stroke="#f39c12" stroke-width="3"/>
        <image href="${assets.weeklyChest}" x="20" y="24" width="110" height="110"/>
        <text x="145" y="60" font-family="Baloo 2" font-size="24" font-weight="bold" fill="#ffd16e">Daily Reward</text>
        <text x="145" y="90" font-family="Baloo 2" font-size="16" fill="#fdf0d5">Day 3: +350 Coins, +2 Gems</text>
        <rect x="145" y="112" width="240" height="48" rx="12" fill="#f39c12"/>
        <text x="265" y="144" text-anchor="middle" font-family="Baloo 2" font-size="18" font-weight="bold" fill="#2d170b">CLAIM GIFT!</text>
      </g>

      <!-- Top Right Wallet Badges -->
      <g transform="translate(1420 180)">
        <rect x="0" y="0" width="180" height="56" rx="20" fill="#221626e8" stroke="#d5a153" stroke-width="2"/>
        <image href="${assets.badgeCoin}" x="10" y="8" width="40" height="40"/>
        <text x="110" y="38" text-anchor="middle" font-family="Baloo 2" font-size="22" font-weight="bold" fill="#ffd16e">12,480</text>

        <rect x="200" y="0" width="180" height="56" rx="20" fill="#221626e8" stroke="#74b9ff" stroke-width="2"/>
        <image href="${assets.badgeGem}" x="210" y="8" width="40" height="40"/>
        <text x="310" y="38" text-anchor="middle" font-family="Baloo 2" font-size="22" font-weight="bold" fill="#74b9ff">86</text>
      </g>

      <!-- Right Action Shortcuts -->
      <g transform="translate(1460 300)">
        <g transform="translate(0 0)">
          <rect x="0" y="0" width="340" height="66" rx="16" fill="#3a2245" stroke="#b688c2" stroke-width="2"/>
          <text x="170" y="42" text-anchor="middle" font-family="Baloo 2" font-size="22" font-weight="bold" fill="#ffd16e">⚔ FIGHTERS ROSTER</text>
        </g>
        <g transform="translate(0 90)">
          <rect x="0" y="0" width="340" height="66" rx="16" fill="#3a2245" stroke="#b688c2" stroke-width="2"/>
          <text x="170" y="42" text-anchor="middle" font-family="Baloo 2" font-size="22" font-weight="bold" fill="#ffd16e">🛍 SHOP &amp; OUTFITS</text>
        </g>
        <g transform="translate(0 180)">
          <rect x="0" y="0" width="340" height="66" rx="16" fill="#3a2245" stroke="#b688c2" stroke-width="2"/>
          <text x="170" y="42" text-anchor="middle" font-family="Baloo 2" font-size="22" font-weight="bold" fill="#ffd16e">🏟 CHANGE ARENA</text>
        </g>
      </g>

      <!-- Huge Bottom Right Battle Button -->
      <g transform="translate(1420 730)">
        <rect x="0" y="0" width="380" height="140" rx="28" fill="#d35400" stroke="#f39c12" stroke-width="5" filter="drop-shadow(0 8px 16px #00000088)"/>
        <rect x="8" y="8" width="364" height="124" rx="22" fill="#e67e22"/>
        <text x="190" y="82" text-anchor="middle" font-family="Baloo 2" font-size="48" font-weight="bold" fill="#fff5cc" letter-spacing="2">BATTLE!</text>
      </g>

      ${banner("CHAMPION LOBBY & REWARDS", "Earn streak bonuses, claim daily chests, and jump straight into action!")}
    </svg>
  `;
}

// ==========================================
// SCREENSHOT 4: Heroes & Legendary Outfits
// ==========================================
function screenshot4() {
  const fighters = [
    { name: "Chai Commander", outfit: "Royal Violet", img: assets.chaiRoyal, cost: "STARTER HERO", x: 280, color: "#8e44ad" },
    { name: "Chai Rival", outfit: "Jade Champion", img: assets.rivalJade, cost: "UNLOCKED", x: 800, color: "#27ae60" },
    { name: "Saffron Scout", outfit: "Classic Saffron", img: assets.fighterScout, cost: "6,000 COINS", x: 1320, color: "#d35400" },
  ];

  const cards = fighters.map(f => `
    <g transform="translate(${f.x} 230)">
      <rect x="-10" y="-10" width="460" height="640" rx="28" fill="#24152dd0" stroke="${f.color}" stroke-width="4"/>
      <!-- Background aura -->
      <circle cx="220" cy="230" r="170" fill="${f.color}" opacity="0.2"/>
      <image href="${f.img}" x="90" y="70" width="260" height="340"/>
      <text x="220" y="460" text-anchor="middle" font-family="Baloo 2" font-size="28" font-weight="bold" fill="#ffd16e">${f.name}</text>
      <text x="220" y="495" text-anchor="middle" font-family="Baloo 2" font-size="18" fill="#f5e6fa">Outfit: ${f.outfit}</text>
      <rect x="70" y="525" width="300" height="54" rx="14" fill="${f.color}"/>
      <text x="220" y="560" text-anchor="middle" font-family="Baloo 2" font-size="20" font-weight="bold" fill="#ffffff">${f.cost}</text>
    </g>
  `).join("");

  return `
    <svg width="1920" height="1080" viewBox="0 0 1920 1080" xmlns="http://www.w3.org/2000/svg">
      <image href="${assets.pineValley}" x="0" y="0" width="1920" height="1080" preserveAspectRatio="xMidYMid slice"/>
      <rect width="1920" height="1080" fill="#1b1220" opacity="0.6"/>

      <!-- Main Panel Backdrop -->
      <rect x="140" y="150" width="1640" height="840" rx="32" fill="#201326f5" stroke="#d5a153" stroke-width="4"/>

      <!-- Header Title -->
      <g transform="translate(960 195)">
        <text x="0" y="0" text-anchor="middle" font-family="Baloo 2" font-size="32" font-weight="bold" fill="#ffd16e">FIGHTERS &amp; OUTFIT COLLECTION</text>
      </g>

      ${cards}

      <!-- Bottom Swatches -->
      <g transform="translate(960 920)">
        <text x="0" y="0" text-anchor="middle" font-family="Baloo 2" font-size="18" fill="#e0d0e6">AVAILABLE STYLES:  Classic Gold  •  Royal Violet  •  Jade Champion  •  Midnight Gold</text>
      </g>

      ${banner("HEROES & EXCLUSIVE STYLES", "Select your fighter and equip bold outfits without altering silhouettes!")}
    </svg>
  `;
}

// ==========================================
// SCREENSHOT 5: Victory & Win Streak Rewards
// ==========================================
function screenshot5() {
  return `
    <svg width="1920" height="1080" viewBox="0 0 1920 1080" xmlns="http://www.w3.org/2000/svg">
      <image href="${assets.sunsetDunes}" x="0" y="0" width="1920" height="1080" preserveAspectRatio="xMidYMid slice"/>
      <rect width="1920" height="1080" fill="#1e1124" opacity="0.65"/>

      <!-- Center Victory Frame -->
      <g transform="translate(960 520)">
        <rect x="-420" y="-320" width="840" height="640" rx="32" fill="#26162ff2" stroke="#d5a153" stroke-width="5" filter="drop-shadow(0 12px 28px #000000bb)"/>
        
        <!-- Victory Trophy Crest -->
        <image href="${assets.resultVictory}" x="-80" y="-270" width="160" height="160"/>
        
        <text x="0" y="-80" text-anchor="middle" font-family="Baloo 2" font-size="48" font-weight="bold" fill="#ffd16e" letter-spacing="2">VICTORY!</text>
        <text x="0" y="-40" text-anchor="middle" font-family="Baloo 2" font-size="20" fill="#75e297">FLAWLESS DIRECT KNOCKOUT</text>
        
        <!-- Reward Items Row -->
        <g transform="translate(-320 20)">
          <!-- Coins Reward -->
          <rect x="0" y="0" width="190" height="100" rx="16" fill="#3b2347" stroke="#d5a153" stroke-width="2"/>
          <image href="${assets.badgeCoin}" x="16" y="24" width="52" height="52"/>
          <text x="125" y="46" text-anchor="middle" font-family="Baloo 2" font-size="14" fill="#ffd16e">COINS</text>
          <text x="125" y="78" text-anchor="middle" font-family="Baloo 2" font-size="26" font-weight="bold" fill="#ffffff">+50</text>
        </g>
        <g transform="translate(-95 20)">
          <!-- Gems Reward -->
          <rect x="0" y="0" width="190" height="100" rx="16" fill="#3b2347" stroke="#74b9ff" stroke-width="2"/>
          <image href="${assets.badgeGem}" x="16" y="24" width="52" height="52"/>
          <text x="125" y="46" text-anchor="middle" font-family="Baloo 2" font-size="14" fill="#74b9ff">GEMS</text>
          <text x="125" y="78" text-anchor="middle" font-family="Baloo 2" font-size="26" font-weight="bold" fill="#ffffff">+2</text>
        </g>
        <g transform="translate(130 20)">
          <!-- Streak Bonus -->
          <rect x="0" y="0" width="190" height="100" rx="16" fill="#3b2347" stroke="#ff7675" stroke-width="2"/>
          <text x="36" y="66" font-family="Baloo 2" font-size="36">🔥</text>
          <text x="125" y="46" text-anchor="middle" font-family="Baloo 2" font-size="14" fill="#ff7675">STREAK</text>
          <text x="125" y="78" text-anchor="middle" font-family="Baloo 2" font-size="26" font-weight="bold" fill="#ffffff">5 WINS</text>
        </g>

        <!-- Action Buttons -->
        <g transform="translate(-320 170)">
          <rect x="0" y="0" width="300" height="70" rx="18" fill="#d35400" stroke="#f39c12" stroke-width="3"/>
          <text x="150" y="45" text-anchor="middle" font-family="Baloo 2" font-size="24" font-weight="bold" fill="#fff3d9">REPLAY DUEL</text>
        </g>
        <g transform="translate(20 170)">
          <rect x="0" y="0" width="300" height="70" rx="18" fill="#4a2850" stroke="#b688c2" stroke-width="3"/>
          <text x="150" y="45" text-anchor="middle" font-family="Baloo 2" font-size="24" font-weight="bold" fill="#ffd16e">RETURN TO LOBBY</text>
        </g>
      </g>

      ${banner("VICTORY & WIN STREAK BONUSES", "Dominate matches to claim coins, rare gems, and climb the leaderboard!")}
    </svg>
  `;
}

const renders = [
  { name: "screenshot-1-duel-battle.png", svg: screenshot1() },
  { name: "screenshot-2-five-arenas.png", svg: screenshot2() },
  { name: "screenshot-3-champion-lobby.png", svg: screenshot3() },
  { name: "screenshot-4-fighters-outfits.png", svg: screenshot4() },
  { name: "screenshot-5-victory-rewards.png", svg: screenshot5() },
];

const sharp = require("sharp");

async function buildAll() {
  for (const { name, svg } of renders) {
    const file = path.join(outputDir, name);
    const rawPng = new Resvg(svg, resvgOptions).render().asPng();
    const finalPng = await sharp(rawPng)
      .flatten({ background: "#1c1022" })
      .toFormat("png", { progressive: false })
      .toBuffer();
    fs.writeFileSync(file, finalPng);
    console.log(`Generated Play Store Screenshot: ${name} (${finalPng.length} bytes, 1920x1080, 24-bit RGB)`);
  }
  console.log("All 5 Google Play Store screenshots built successfully!");
}

buildAll().catch((err) => {
  console.error(err);
  process.exit(1);
});
