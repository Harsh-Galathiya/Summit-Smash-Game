const sharp=require('sharp');
const fs=require('node:fs');
async function run(){
 const files=fs.readdirSync('assets/ui/source').filter(f=>f.endsWith('.webp'));
 const images=[];
 for(let i=0;i<files.length;i++){
  const art=await sharp('assets/ui/source/'+files[i]).resize(220,130,{fit:'contain',background:'#eee7f7'}).png().toBuffer();
  const label=Buffer.from(`<svg width="240" height="24"><text x="8" y="17" font-size="12" fill="#43245f">${files[i]}</text></svg>`);
  images.push({input:art,left:(i%5)*240+10,top:Math.floor(i/5)*164+2},{input:label,left:(i%5)*240,top:Math.floor(i/5)*164+136});
 }
 await sharp({create:{width:1200,height:Math.ceil(files.length/5)*164,channels:4,background:'#eee7f7'}}).composite(images).webp({quality:90}).toFile('docs/ui-artwork-contact-sheet.webp');
 console.log('Created contact sheet for '+files.length+' generated masters.');
}run().catch(e=>{console.error(e);process.exitCode=1;});
