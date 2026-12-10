const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const sharp=require('sharp');
const root=path.resolve(__dirname,'..');
async function run(){
 const audit=require('../docs/ui-asset-audit.json');
 for(const item of audit.preserved)assert.equal(crypto.createHash('sha256').update(fs.readFileSync(path.join(root,item.path))).digest('hex'),item.sha256,'Protected original unchanged: '+item.path);
 console.log(`PASS ${audit.preserved.length} original character, outfit and environment assets unchanged`);
 const manifest=require('../assets/ui/manifest.json');
 for(const item of manifest){
  const source=sharp(path.join(root,item.source)); const meta=await source.metadata(); const stats=await source.stats();
  assert.ok(meta.hasAlpha,'Generated master has alpha: '+item.name);
  assert.equal(stats.channels[3].min,0,'Genuine transparent pixels: '+item.name);
  assert.ok(meta.width>=1024 || meta.height>=1024,'High-resolution source: '+item.name);
  for(const file of item.files){const p=path.join(root,'assets/ui',file.file),m=await sharp(p).metadata();assert.equal(m.width,file.width);assert.equal(m.height,file.height);assert.ok(m.width<=2048&&m.height<=2048,'GPU dimensions');}
  const full=item.files.filter(f=>f.file.endsWith(item.name+'.webp')||f.file.endsWith(item.name+'@2x.webp')||f.file.endsWith(item.name+'@3x.webp'));
  assert.equal(full.length,3,'Three full-image densities: '+item.name);
  if(item.cap)assert.equal(item.files.length,30,'Nine slices and full image at each density');
 }
 // A frame center must remain transparent so scenery / original fighter artwork shows through.
 for(const name of ['frame-card','frame-selected']){const {data,info}=await sharp(path.join(root,'assets/ui/cards',name+'.webp')).ensureAlpha().raw().toBuffer({resolveWithObject:true});assert.equal(data[(Math.floor(info.height/2)*info.width+Math.floor(info.width/2))*4+3],0,'Empty card window: '+name);}
 const files=fs.readdirSync(path.join(root,'src'),{recursive:true}).filter(p=>/\.(tsx?|js)$/.test(p));let count=0;
 for(const file of files){const p=path.join(root,'src',file),code=fs.readFileSync(p,'utf8');
  assert.ok(!/assets\/podium\/(?:ui-kit|ui-polish|ui-final|mobile|lobby)\//.test(code),'No superseded UI references: '+file);
  for(const m of code.matchAll(/require\(["']([^"']*assets\/[^"']+)["']\)/g)){assert.ok(fs.existsSync(path.resolve(path.dirname(p),m[1])),'Asset exists: '+m[1]);count++;}
 }
 console.log(`PASS ${manifest.length} generated masters, transparency, ${manifest.reduce((n,a)=>n+a.files.length,0)} density exports, empty card windows and ${count} static references`);
 const terrain=require('../src/game/podium/duel-terrain');
 for(const [id,profile] of [['palace','global']]){
  const {data,info}=await sharp(path.join(root,'assets/podium/battle',`terrain-${id}.webp`)).ensureAlpha().raw().toBuffer({resolveWithObject:true});const ground=terrain.create(profile);
  for(let x=30;x<3570;x+=60){const y=Math.round((ground.height(x)-300)/2),px=Math.floor(x/2);assert.ok(data[((y+15)*info.width+px)*4+3]>250,'Ground is opaque');assert.equal(data[((y-20)*info.width+px)*4+3],0,'Sky above collision remains clear');}
 }
 console.log('PASS palace terrain texture matches its unchanged collision surface');
 const app=require('../app.json').expo;
 for(const p of [app.icon,app.android.adaptiveIcon.foregroundImage,app.web.favicon,app.plugins.find(p=>Array.isArray(p)&&p[0]==='expo-splash-screen')[1].image])assert.ok(fs.existsSync(path.join(root,p)),'Branding exists');
 assert.ok(fs.existsSync(path.join(root,'assets/fonts/Baloo2.ttf')));assert.ok(fs.existsSync(path.join(root,'assets/fonts/OFL.txt')));
 console.log('PASS native branding references and licensed Baloo 2 font');
}run().catch(e=>{console.error(e);process.exitCode=1;});
