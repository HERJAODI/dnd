// Bygger karakterark: character.json + static/* -> dist/
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';

const c = JSON.parse(readFileSync('character.json', 'utf8'));
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const mod = s => Math.floor((s - 10) / 2);
const sgn = n => (n >= 0 ? '+' : '') + n;
const prof = Math.ceil(c.level / 4) + 1;
// 2024 Paladin: spell slots per level (index = slot-nivå 1..5) og antall prepared spells
const SLOT_TBL = [[2],[2],[3],[3],[4,2],[4,2],[4,3],[4,3],[4,3,2],[4,3,2],[4,3,3],[4,3,3],[4,3,3,1],[4,3,3,1],[4,3,3,2],[4,3,3,2],[4,3,3,3,1],[4,3,3,3,1],[4,3,3,3,2],[4,3,3,3,2]];
const PREP_TBL = [2,3,4,5,6,6,7,7,9,9,10,10,11,11,12,12,14,14,15,15];
const spellSlots = Object.fromEntries(SLOT_TBL[c.level - 1].map((n, i) => [i + 1, n]));
const preparedMax = PREP_TBL[c.level - 1];
const alwaysPrepared = Object.entries(c.spellcasting.alwaysPrepared).filter(([, l]) => l <= c.level).map(([n]) => n);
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

const slots = Object.entries(spellSlots).map(([lvl, n]) =>
  `<div class="slots">Nivå ${lvl}: ${Array.from({ length: n }, (_, i) => `<label><input type="checkbox" data-k="slot${lvl}-${i}"></label>`).join('')}</div>`).join('');

const SP = JSON.parse(readFileSync('data/spells.json', 'utf8'));
const NOTES = JSON.parse(readFileSync('data/spell-notes.json', 'utf8'));
const maxSlot = Math.max(...Object.keys(spellSlots).map(Number));
const short = s => NOTES[s.name] || (s.desc.split(/(?<=\.)\s/)[0].slice(0, 160));
const spellCard = s => {
  const always = alwaysPrepared.includes(s.name);
  const tags = [s.conc ? 'Conc.' : '', s.ritual ? 'Ritual' : ''].filter(Boolean).map(t => `<i class="tag">${t}</i>`).join('');
  const full = esc(s.desc).replace(/\n+/g, '<br>') + (s.higher ? `<br><b>Høyere nivå:</b> ${esc(s.higher)}` : '') +
    `<br><small>Komponenter: ${esc(s.comps)}${s.material ? ' (' + esc(s.material) + ')' : ''}</small>`;
  return `<li class="sp${always ? ' always' : ''}" data-l="${s.level}" data-s="${esc((s.name + ' ' + short(s)).toLowerCase())}">
<label class="pick"><input type="checkbox" ${always ? 'checked disabled' : `data-k="prep-${esc(s.name)}" data-prep`}></label>
<div><b>${esc(s.name)}</b> ${always ? '<i class="tag oath">alltid</i>' : ''}${tags}
<small>${esc(s.school)} · ${esc(s.time.split(',')[0])} · ${esc(s.range)} · ${esc(s.duration)}</small>
<p>${esc(short(s))}</p><details><summary>Full tekst</summary><p>${full}</p></details></div></li>`;
};
const levels = [...new Set(SP.map(s => s.level))].sort((x, y) => x - y);
const spells = `<div class="fl"><button data-l="now" class="on">Kan caste nå</button><button data-l="0">Cantrips</button>${levels.map(l => `<button data-l="${l}">Nivå ${l}</button>`).join('')}<button data-l="prep">Kun prepared</button></div>
<p class="meta" id="cnt"></p><ul class="spells">${SP.map(spellCard).join('')}</ul><p class="empty" id="none">Ingen treff.</p>`;

const html = `<!doctype html>
<html lang="nb"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(c.name)}</title><style>${readFileSync("static/style.css", "utf8")}</style></head>
<body><main>
<header class="hero"><img src="data:image/png;base64,${readFileSync("static/seraphel.png").toString("base64")}" alt=""><div>
<h1>${esc(c.name)}</h1><p class="meta">${esc(c.race)} ${esc(c.class)} ${c.level} · ${esc(c.subclass)} · ${esc(c.background)}</p></div></header>

<section class="stats">
<div><small>AC</small><b>${c.ac}</b></div>
<div><small>HP</small><b><input id="hp" type="number" inputmode="numeric" data-k="hp" value="${c.hpMax}"> <span>/ ${c.hpMax}</span></b></div>
<div><small>Initiative</small><b>${sgn(c.initiative)}</b></div>
<div><small>Speed</small><b>${c.speed}</b></div>
<div><small>Prof.</small><b>${sgn(prof)}</b></div>
<div><small>Passive Perc.</small><b>${passive}</b></div>
</section>
<p class="meta">Size ${esc(c.size)} · Språk: ${esc(c.languages.join(', '))} · Verktøy: ${esc(c.tools.join(', '))}</p>

<h2>Ability scores</h2><section class="abs">${abil}</section>
<h2>Skills</h2><ul class="skills">${skills}</ul>
<h2>Utstyr</h2><ul class="plain">${c.equipment.map(e => `<li>${esc(e)}</li>`).join('')}</ul>
<h2>Features</h2>${c.features.filter(f => (f.minLevel || 1) <= c.level).map(f => `<details><summary>${esc(f.name)}</summary><p>${esc(f.text.replace('{lay}', 5 * c.level).replace('{level}', c.level).replace('{cha}', sgn(M.cha)))}</p></details>`).join('')}
<h2>Spells</h2>${slots}
<input id="q" type="search" placeholder="Søk i spells …" autocomplete="off">${spells}
<p class="meta">${esc(c.notes || '')}</p>
<footer>herjan.no <button id="reset">Nullstill HP/slots</button></footer>
</main>
<script>
const g=k=>{try{return localStorage.getItem(k)}catch{}},s=(k,v)=>{try{localStorage.setItem(k,v)}catch{}};
document.querySelectorAll('[data-k]').forEach(e=>{const v=g('dnd-'+e.dataset.k);if(v!==null){e.type==='checkbox'?e.checked=v==='1':e.value=v}
e.onchange=()=>s('dnd-'+e.dataset.k,e.type==='checkbox'?(e.checked?'1':'0'):e.value)});
document.getElementById('reset').onclick=()=>{document.querySelectorAll('[data-k]:not([data-prep])').forEach(e=>{e.type==='checkbox'?e.checked=false:e.value=${c.hpMax};e.onchange()})};
const q=document.getElementById('q'),btns=[...document.querySelectorAll('.fl button')],items=[...document.querySelectorAll('.sp')];let mode='now';
const MAXSLOT=${maxSlot},PMAX=${preparedMax};
function f(){const t=q.value.toLowerCase().trim();let n=0;
items.forEach(li=>{const l=+li.dataset.l,cb=li.querySelector('input'),on=cb.checked;
const lv=mode==='now'?l<=MAXSLOT:mode==='prep'?on:l===+mode;
const ok=lv&&li.dataset.s.includes(t);li.hidden=!ok;if(ok)n++;li.classList.toggle('on',on)});
document.getElementById('none').style.display=n?'none':'block';
const p=document.querySelectorAll('.sp:not(.always):not([data-l="0"]) input:checked').length;
document.getElementById('cnt').textContent='Prepared (utenom alltid-prepared): '+p+' / '+PMAX;
document.getElementById('cnt').style.color=p>PMAX?'#c0392b':''}
q.oninput=f;btns.forEach(b=>b.onclick=()=>{mode=b.dataset.l;btns.forEach(x=>x.classList.toggle('on',x===b));f()});
document.querySelectorAll('[data-prep]').forEach(e=>e.addEventListener('change',f));
f();
</script></body></html>`;

rmSync('dist', { recursive: true, force: true });
mkdirSync('dist', { recursive: true });
writeFileSync('dist/index.html', html);
console.log(`Bygget ${c.name} -> dist/`);
