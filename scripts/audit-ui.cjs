const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const root = path.resolve(__dirname, '..');
const files = fs.readdirSync(path.join(root, 'src'), {recursive:true}).filter(p => /\.(tsx?|js)$/.test(p));
const entries = new Map();
for (const file of files) {
  const code = fs.readFileSync(path.join(root, 'src', file), 'utf8');
  for (const m of code.matchAll(/require\(["']([^"']*assets\/[^"']+)["']\)/g)) {
    const asset = path.relative(root, path.resolve(root, 'src', path.dirname(file), m[1])).replaceAll('\\','/');
    const item = entries.get(asset) || {path:asset, consumers:[], action:/battle\/(fighter|avatar|terrain|illustrated)|shop\/(fighter|avatar)|outfits\/|fonts\//.test(asset)?'KEEP':'REDESIGN', style:/battle\/(fighter|avatar)|outfits\/|shop\/(fighter|avatar)/.test(asset)?'Original geometric character':'Legacy illustrated UI / environment', status:'Audited before changes'};
    item.consumers.push('src/'+file.replaceAll('\\','/'));
    entries.set(asset,item);
  }
}
const preserved = fs.readdirSync(path.join(root,'assets'),{recursive:true}).filter(p => /characters\/|characters\\|outfits[/\\]|battle[/\\](fighter|avatar|terrain|illustrated)|shop[/\\](fighter|avatar)/.test(p)).filter(p=>fs.statSync(path.join(root,'assets',p)).isFile()).map(p=>({path:'assets/'+p.replaceAll('\\','/'), sha256:crypto.createHash('sha256').update(fs.readFileSync(path.join(root,'assets',p))).digest('hex')}));
fs.writeFileSync(path.join(root,'docs/ui-asset-audit.json'),JSON.stringify({created:'2026-12-06',assets:[...entries.values()],inlineSvg:['lobby-artwork.tsx','lobby-button-face.tsx','kit-action-face.tsx'],preserved},null,2)+'\n');
console.log(`Audited ${entries.size} direct asset paths; recorded ${preserved.length} protected file hashes.`);
