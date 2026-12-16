// Keep supplied vector paths intact; only extract the existing articulated layers.
const fs = require('node:fs');
const path = require('node:path');
const characters = require('../src/game/podium/characters.json');
const root = path.resolve(__dirname, '..');
const names = ['legL', 'legR', 'armL', 'armR', 'torso', 'head'];
const chai = characters.chai;
const result = {
  chai: {
    defs: Object.entries(chai.parts).map(([name, p]) => p.m ? `<clipPath id="${name}"><path d="${p.m}"/></clipPath>` : '').join(''),
    parts: {},
  },
  rival: { defs: '', parts: {} },
};
const specs = { legL: ['legL'], legR: ['legR'], armL: ['armL'], armR: ['armR'], torso: ['pelvis', 'filler', 'torso'], head: ['head'] };
const extras = {
  chai: {
    torso: '<circle cx="332" cy="500" r="62" fill="#F8D4A9"/><circle cx="745" cy="500" r="62" fill="#F8D4A9"/><circle cx="425" cy="1005" r="56" fill="#FCE2BD"/><circle cx="650" cy="1005" r="56" fill="#FCE2BD"/>',
    armL: '<circle cx="336" cy="498" r="50" fill="#FCE2BD"/>',
    armR: '<circle cx="738" cy="498" r="50" fill="#FCE2BD"/>',
  },
  rival: {
    torso: '<circle cx="348" cy="510" r="56" fill="#EAE6E5"/><circle cx="722" cy="510" r="56" fill="#EAE6E5"/><ellipse cx="535" cy="852" rx="185" ry="42" fill="#2F4063"/>',
    armL: '<circle cx="346" cy="504" r="44" fill="#EAE6E5"/>',
    armR: '<circle cx="734" cy="504" r="44" fill="#EAE6E5"/>',
  },
};
for (const name of names) {
  result.chai.parts[name] = (extras.chai[name] || '') + specs[name].map(key => {
    if (key === 'filler') return chai.filler ? `<path d="${chai.filler[0]}" fill="${chai.filler[1]}"/>` : '';
    const p = chai.parts[key];
    return `<g ${p.m ? `clip-path="url(#${key})"` : ''}>${p.ids.map(i => `<path d="${chai.pool[i][0]}" fill="${chai.pool[i][1]}"/>`).join('')}</g>`;
  }).join('');
}
const svg = fs.readFileSync(path.join(root, 'assets/podium/characters/rival-motion.svg'), 'utf8');
result.rival.defs = [...svg.matchAll(/<mask\b[\s\S]*?<\/mask>/g)].map(m => m[0]).join('');
const groups = [...svg.matchAll(/<g\b[\s\S]*?<\/g>/g)].map(m => m[0]);
if (groups.length !== names.length) throw new Error('Expected six articulated groups in supplied rival SVG');
names.forEach((name, i) => { result.rival.parts[name] = (extras.rival[name] || '') + groups[i]; });
fs.writeFileSync(path.join(root, 'src/game/podium/fighter-vectors.json'), JSON.stringify(result) + '\n');
console.log('Extracted twelve native SVG layers from the supplied character vectors.');
