// Compose generated UI framing with the unchanged original fighter export.
const fs=require('node:fs');
const sharp=require('sharp');
// The game's logo, sized so that Android's round splash window does not cut it.
async function splashMark(){
 const logo=await sharp('assets/ui/source/wordmark.webp').trim().resize(820,820,{fit:'inside'}).png().toBuffer();
 await sharp({create:{width:1024,height:1024,channels:4,background:'#00000000'}})
   .composite([{input:logo,gravity:'centre'}]).png({palette:true,quality:92}).toFile('assets/branding/splash-mark.png');
}
async function run(){
 fs.mkdirSync('assets/branding',{recursive:true});
 const fighter=await sharp('art/original-pictures/battle/fighter-chai@3x.webp').trim().resize(560,680,{fit:'inside'}).png().toBuffer();
 const frame=await sharp('art/original-ui/source/utility.webp').trim().resize(960,960).png().toBuffer();
 const bustSource=await sharp('art/original-pictures/battle/fighter-chai@3x.webp').trim().png().toBuffer();
 const bm=await sharp(bustSource).metadata();
 const bust=await sharp(bustSource).extract({left:0,top:0,width:bm.width,height:Math.round(bm.height*0.49)}).resize(740,740,{fit:'inside'}).png().toBuffer();
 const bum=await sharp(bust).metadata();
 const innerMask=Buffer.from('<svg width="960" height="960"><rect x="92" y="92" width="776" height="776" rx="140" ry="140" fill="#fff"/></svg>');
 const clippedBust=await sharp({create:{width:960,height:960,channels:4,background:'#00000000'}})
   .composite([{input:bust,left:Math.round((960-bum.width)/2),top:868-bum.height},{input:innerMask,blend:'dest-in'}])
   .png().toBuffer();
 const badge=await sharp(frame).composite([{input:clippedBust,left:0,top:0}]).png().toBuffer();
 await sharp({create:{width:1024,height:1024,channels:4,background:'#302039'}})
   .composite([{input:badge,left:32,top:32}])
   .png().toFile('assets/branding/icon.png');
 const fm=await sharp(fighter).metadata();
 await sharp({create:{width:1024,height:1024,channels:4,background:'#00000000'}}).composite([{input:fighter,left:Math.round((1024-fm.width)/2),top:Math.round((1024-fm.height)/2)}]).png().toFile('assets/branding/adaptive-foreground.png');
 await sharp('assets/branding/icon.png').resize(64,64).png().toFile('assets/branding/favicon.png');
 await splashMark();
 console.log('Built launcher icon, adaptive foreground, favicon and splash; original fighters preserved.');
}(process.argv.includes('--splash')?splashMark():run()).catch(e=>{console.error(e);process.exitCode=1;});
