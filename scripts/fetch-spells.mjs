// Henter 2024-paladinlista fra dnd5eapi.co -> data/spells.json. Kjør: node scripts/fetch-spells.mjs
import { writeFileSync } from 'node:fs';
const B = 'https://www.dnd5eapi.co';
const j = u => fetch(B + u).then(r => r.json());
const list = (await j('/api/2024/classes/paladin/spells')).results.map(s => s.url);
// Cantrips: paladin har ingen selv, men Blessed Warrior / Magic Initiate bruker cleric-lista
for (const s of (await j('/api/2024/classes/cleric/spells')).results) if (s.level === 0) list.push(s.url);
for (const extra of ['/api/2024/spells/guiding-bolt', '/api/2024/spells/enhance-ability',
  // Glory oath-spells for høyere level (hoppes over hvis de ikke finnes i 2024-datasettet)
  ...['haste', 'protection-from-energy', 'compulsion', 'freedom-of-movement', 'commune', 'flame-strike'].map(i => '/api/2024/spells/' + i)]) if (!list.includes(extra)) list.push(extra); // Glory oath-spell
const out = [];
for (const u of list) {
  const s = await j(u);
  if (!s.name || !s.description) { console.log('Hopper over', u); continue; }
  out.push({
    name: s.name, level: s.level, school: s.school?.name, time: s.casting_time, range: s.range,
    duration: s.duration, conc: s.concentration, ritual: s.ritual, comps: s.components.join(', '),
    material: s.material || '', desc: s.description, higher: s.higher_level || ''
  });
}
out.sort((a, b) => a.level - b.level || a.name.localeCompare(b.name));
writeFileSync('data/spells.json', JSON.stringify(out, null, 1));
console.log(`Hentet ${out.length} spells`);
