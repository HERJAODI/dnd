// Bygger karakterark: character.json + static/* -> dist/
import { readFileSync, writeFileSync, mkdirSync, rmSync, cpSync } from 'node:fs';

const c = JSON.parse(readFileSync('character.json', 'utf8'));
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const mod = s => Math.floor((s - 10) / 2);
const sgn = n => (n >= 0 ? '+' : '') + n;
const prof = Math.ceil(c.level / 4) + 1;
const A = c.abilities, M = Object.fromEntries(Object.entries(A).map(([k, v]) => [k, mod(v)]));
const passive = 10 + M.wis + (c.skills.Perception ? prof : 0);

const abil = Object.entries(A).map(([k, v]) => {
  const saved = c.saves.includes(k);
  return `<div class="ab"><small>${k.toUpperCase()}</small><b>${sgn(M[k])}</b><span>${v}</span><em class="${saved ? 'p' : ''}">Save ${sgn(M[k] + (saved ? prof : 0))}</em></div>`;
}).join('');

const skills = Object.entries(c.allSkills).map(([n, a]) => {
  const p = n in c.skills;
  return `<li class="${p ? 'p' : ''}"><span>${p ? '●' : '○'} ${esc(n)} <small>${a.toUpperCase()}</small></span><b>${sgn(M[a] + (p ? prof : 0))}</b></li>`;
}).join('');

const slots = Object.entries(c.spellSlots).map(([lvl, n]) =>
  `<div class="slots">Nivå ${lvl}: ${Array.from({ length: n }, (_, i) => `<label><input type="checkbox" data-k="slot${lvl}-${i}"></label>`).join('')}</div>`).join('');

const spellLevels = [...new Set(c.spells.map(s => s.level))].sort();
const spells = spellLevels.map(l => `<h3>${l === 0 ? 'Cantrips' : 'Nivå ' + l}</h3><ul class="spells">` +
  c.spells.filter(s => s.level === l).map(s => `<li data-s="${esc((s.name + ' ' + s.text).toLowerCase())}"><b>${esc(s.name)}</b>${s.oath ? ' <i class="oath">oath</i>' : ''}<small>${esc(s.meta)}</small><p>${esc(s.text)}</p></li>`).join('') + '</ul>').join('');

const html = `<!doctype html>
<html lang="nb"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(c.name)}</title><link rel="stylesheet" href="style.css"></head>
<body><main>
<header class="hero"><img src="portrait.jpg" alt="" onerror="this.remove()"><div>
<h1>${esc(c.name)}</h1><p class="meta">${esc(c.race)} ${esc(c.class)} ${c.level} · ${esc(c.subclass)}</p></div></header>

<section class="stats">
<div><small>AC</small><b>${c.ac}</b></div>
<div><small>HP</small><b><input id="hp" type="number" inputmode="numeric" data-k="hp" value="${c.hpMax}"> <span>/ ${c.hpMax}</span></b></div>
<div><small>Initiative</small><b>${sgn(c.initiative)}</b></div>
<div><small>Speed</small><b>${c.speed}</b></div>
<div><small>Prof.</small><b>${sgn(prof)}</b></div>
<div><small>Passive Perc.</small><b>${passive}</b></div>
</section>
<p class="meta">Size ${esc(c.size)} · Språk: ${esc(c.languages.join(', '))}</p>

<h2>Ability scores</h2><section class="abs">${abil}</section>
<h2>Skills</h2><ul class="skills">${skills}</ul>
<h2>Utstyr</h2><ul class="plain">${c.equipment.map(e => `<li>${esc(e)}</li>`).join('')}</ul>
<h2>Features</h2>${c.features.map(f => `<details><summary>${esc(f.name)}</summary><p>${esc(f.text)}</p></details>`).join('')}
<h2>Spells</h2>${slots}
<input id="q" type="search" placeholder="Søk i spells …" autocomplete="off">${spells}
<p class="meta">${esc(c.notes || '')}</p>
<footer>herjan.no <button id="reset">Nullstill HP/slots</button></footer>
</main>
<script>
const g=k=>{try{return localStorage.getItem(k)}catch{}},s=(k,v)=>{try{localStorage.setItem(k,v)}catch{}};
document.querySelectorAll('[data-k]').forEach(e=>{const v=g('dnd-'+e.dataset.k);if(v!==null){e.type==='checkbox'?e.checked=v==='1':e.value=v}
e.onchange=()=>s('dnd-'+e.dataset.k,e.type==='checkbox'?(e.checked?'1':'0'):e.value)});
document.getElementById('reset').onclick=()=>{document.querySelectorAll('[data-k]').forEach(e=>{e.type==='checkbox'?e.checked=false:e.value=${c.hpMax};e.onchange()})};
const q=document.getElementById('q');q.oninput=()=>{const t=q.value.toLowerCase().trim();document.querySelectorAll('.spells li').forEach(li=>li.hidden=!li.dataset.s.includes(t))};
</script></body></html>`;

rmSync('dist', { recursive: true, force: true });
mkdirSync('dist', { recursive: true });
cpSync('static', 'dist', { recursive: true });
writeFileSync('dist/index.html', html);
console.log(`Bygget ${c.name} -> dist/`);
