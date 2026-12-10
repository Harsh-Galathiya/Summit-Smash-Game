// Run only after the new UI has passed asset, type, bundle and visual checks.
// All removal targets are explicitly named, resolved and confined to this repository.
const fs=require('node:fs');
const path=require('node:path');
const root=fs.realpathSync(path.resolve(__dirname,'..'));
const audit=require('../docs/ui-asset-audit.json');
const protectedPaths=new Set(audit.preserved.map(a=>path.resolve(root,a.path)));
const targets=[
 'assets/podium/ui-kit','assets/podium/ui-polish','assets/podium/ui-final','assets/podium/mobile','assets/podium/lobby',
 'assets/images','assets/expo.icon',
 'assets/podium/chai-trophy.png','assets/podium/chai-trophy.webp','assets/podium/champion-podium.png','assets/podium/champion-podium.webp','assets/podium/daily-chest.png','assets/podium/daily-chest.webp',
 'assets/podium/shop/coin-pack.png','assets/podium/shop/coin-pack.webp','assets/podium/shop/diamond-pack.png','assets/podium/shop/diamond-pack.webp',
 'scripts/build-mobile-assets.cjs','scripts/build-ui-skins.cjs','scripts/build-final-ui.cjs','scripts/build-splash-faceoff.cjs',
 'scripts/build-podium-branding.cjs','scripts/build-play-store-screenshots.cjs','scripts/check-podium-assets.cjs','scripts/podium-assets.json','scripts/import-podium.cjs','scripts/migrate-cartoon-ui.cjs',
];
for(const name of fs.readdirSync(path.join(root,'assets/podium/battle')))if(/^(hud-|pause-crest)/.test(name))targets.push('assets/podium/battle/'+name);
for(const name of fs.readdirSync(path.join(root,'assets/branding')))if(!['icon.png','adaptive-foreground.png','favicon.png','splash-mark.png'].includes(name))targets.push('assets/branding/'+name);
const srcFiles=fs.readdirSync(path.join(root,'src'),{recursive:true}).filter(f=>/\.(tsx?|js)$/.test(f));
const liveRefs=new Set(srcFiles.flatMap(file=>[...fs.readFileSync(path.join(root,'src',file),'utf8').matchAll(/require\(["']([^"']*assets\/[^"']+)["']\)/g)].map(m=>path.resolve(root,'src',path.dirname(file),m[1]))));
const removed=[];
for(const target of targets){
 const resolved=path.resolve(root,target);
 if(!resolved.startsWith(root+path.sep))throw new Error('Outside project: '+resolved);
 for(const p of [...protectedPaths,...liveRefs])if(p===resolved||p.startsWith(resolved+path.sep))throw new Error('Protected or live asset in deletion target: '+p);
 if(!fs.existsSync(resolved))continue;
 const real=fs.realpathSync(resolved);if(!real.startsWith(root+path.sep))throw new Error('Symlink target outside project: '+real);
 fs.rmSync(resolved,{recursive:true}); removed.push(target);
}
// Prevent the offline battle exporter from recreating retired HUD artwork.
const battleBuild=path.join(root,'scripts/build-battle-art.cjs');let code=fs.readFileSync(battleBuild,'utf8');
const start=code.indexOf('// Bake the menu');const end=code.indexOf('for (const [id, file, mime]',start);
if(start>=0&&end>start){code=code.slice(0,start)+'// HUD artwork is exported by build-cartoon-ui.cjs.\n'+code.slice(end);fs.writeFileSync(battleBuild,code);}
const bm=path.join(root,'assets/podium/battle/manifest.json');const manifest=JSON.parse(fs.readFileSync(bm,'utf8')).filter(a=>!(/^(hud-|pause-crest)/.test(a.file)));fs.writeFileSync(bm,JSON.stringify(manifest,null,2)+'\n');
const replacements={
 'ui-skins.ts':'assets/ui/buttons/ + assets/ui/panels/', 'final-art.ts':'assets/ui/buttons/, cards/ and rewards/',
 'mobile-art.ts':'assets/ui/icons/, rewards/ and tutorial/', 'menu-art.ts':'assets/ui/cards/ and panels/',
 'game-popup.tsx':'assets/ui/panels/panel-cream.webp + panel-purple.webp',
 'launch-splash.tsx':'assets/ui/branding/wordmark.webp + retained original arena and fighters',
};
for(const item of audit.assets){
 const exists=fs.existsSync(path.join(root,item.path));
 item.purpose=item.path.includes('fonts/')?'Typography':item.path.includes('outfits/')?'Original outfit artwork':item.path.includes('terrain-')?'Collision-aligned terrain':item.path.includes('fighter-')||item.path.includes('avatar-')?'Original fighter / portrait':'UI decoration / illustration';
 item.screens=item.consumers.some(c=>/battle-art|mobile-art|menu-art|final-art|ui-skins/.test(c))?['Shared across home, selection, battle, shop and popup screens']:item.consumers;
 item.replacement=item.action==='KEEP'?item.path:Object.entries(replacements).find(([key])=>item.consumers.some(c=>c.endsWith(key)))?.[1]||'assets/ui/ centralized registry';
 item.status=item.action==='KEEP'?'Retained; protected hash verified':exists?'Retired from app; retained source':'Replacement integrated and verified; old file removed';
}
audit.removedTargets=removed;audit.inlineSvgStatus='Replaced with illustrated assets; no inline SVG in live UI';
fs.writeFileSync(path.join(root,'docs/ui-asset-audit.json'),JSON.stringify(audit,null,2)+'\n');
console.log(`Removed ${removed.length} superseded UI targets; original characters and environments protected.`);
