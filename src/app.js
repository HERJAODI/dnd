// Klientlogikk: alt regnes ut i nettleseren fra DATA + lagret tilstand (localStorage).
(() => {
const D = DATA, KEY = 'dnd-state-v2';
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const mod = n => Math.floor((n - 10) / 2);
const sgn = n => (n >= 0 ? '+' : '') + n;
const ABS = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
// 2024 Paladin: slots per level (indeks = slot-nivå 1..5) og antall prepared spells
const SLOT_TBL = [[2],[2],[3],[3],[4,2],[4,2],[4,3],[4,3],[4,3,2],[4,3,2],[4,3,3],[4,3,3],[4,3,3,1],[4,3,3,1],[4,3,3,2],[4,3,3,2],[4,3,3,3,1],[4,3,3,3,1],[4,3,3,3,2],[4,3,3,3,2]];
const PREP_TBL = [2,3,4,5,6,6,7,7,9,9,10,10,11,11,12,12,14,14,15,15];

const fresh = () => ({
  level: D.level, abilities: { ...D.abilities }, hpMax: D.hpMax, hp: D.hpMax, ac: D.ac, speed: D.speed, initBonus: 0,
  skills: Object.fromEntries(Object.keys(D.allSkills).map(k => [k, k in D.skills])), prep: {}, used: {}, done: {}
});
let S = (() => {
  const d = fresh();
  try { const r = JSON.parse(localStorage.getItem(KEY)); if (r) return { ...d, ...r, abilities: { ...d.abilities, ...r.abilities }, skills: { ...d.skills, ...r.skills } }; } catch {}
  return d;
})();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} };
let edit = false, mode = 'now', query = '';

const prof = () => Math.ceil(S.level / 4) + 1;
const M = k => mod(S.abilities[k]);
const slots = lv => SLOT_TBL[(lv || S.level) - 1];
const prepMax = lv => PREP_TBL[(lv || S.level) - 1];
const always = () => Object.entries(D.alwaysPrepared).filter(([, l]) => l <= S.level).map(([n]) => n);
const tok = t => t.replace(/\{lay\}/g, 5 * S.level).replace(/\{level\}/g, S.level).replace(/\{cha\}/g, sgn(Math.max(1, M('cha'))))
  .replace(/\{cd\}/g, S.level >= 11 ? 3 : 2).replace(/\{prof\}/g, prof());
const num = (f, v, extra = '') => `<input class="n" type="number" inputmode="numeric" data-f="${f}" value="${v}" ${extra}>`;

// ---------- Påminnelser ----------
function reminders() {
  const out = [];
  D.todos.forEach(t => out.push({ id: 'todo:' + t.id, text: t.text, kind: 'todo', head: 'Åpne valg' }));
  for (let l = D.baseLevel + 1; l <= S.level; l++) {
    const head = 'Level ' + l, p = l - 1;
    out.push({ id: `lv${l}:hp`, kind: 'choice', head, text: `Rull HP: d10 + Con-mod (${sgn(M('con'))}), eller snitt 6 + Con. Oppdater maks HP i Rediger-modus.` });
    const sl = slots(l).map((n, i) => `${n}× nivå ${i + 1}`).join(', ');
    if (prepMax(l) > prepMax(p) || slots(l).length > slots(p).length) out.push({ id: `lv${l}:spells`, kind: 'auto', head, text: `Spell slots: ${sl}. Prepared spells: ${prepMax(l)}.` });
    out.push({ id: `lv${l}:bw`, kind: 'auto', head, text: 'Valgfritt: du kan bytte en Blessed Warrior-cantrip (Guidance / Sacred Flame).' });
    if (Math.ceil(l / 4) > Math.ceil(p / 4)) out.push({ id: `lv${l}:prof`, kind: 'auto', head, text: `Proficiency bonus er nå ${sgn(Math.ceil(l / 4) + 1)} (oppdatert automatisk).` });
    const lv = D.levelup[l] || {};
    (lv.choice || []).forEach((t, i) => out.push({ id: `lv${l}:c${i}`, kind: 'choice', head, text: t }));
    (lv.auto || []).forEach(t => out.push({ id: `lv${l}:a${t.length}`, kind: 'auto', head, text: t }));
  }
  return out;
}

// ---------- Rendering av ark ----------
function render() {
  const rem = reminders(), pending = rem.filter(r => r.kind !== 'auto' && !S.done[r.id]);
  const P = prof(), pass = 10 + M('wis') + (S.skills.Perception ? P : 0);
  const cell = (label, body) => `<div><small>${label}</small><b>${body}</b></div>`;
  const abil = ABS.map(k => {
    const sv = D.saves.includes(k);
    return `<div class="ab"><small>${k.toUpperCase()}</small><b>${sgn(M(k))}</b>${edit ? num('', S.abilities[k], `data-ab="${k}" min="1" max="30"`) : `<span>${S.abilities[k]}</span>`}<em class="${sv ? 'p' : ''}">Save ${sgn(M(k) + (sv ? P : 0))}</em></div>`;
  }).join('');
  const skills = Object.entries(D.allSkills).map(([n, a]) => {
    const p = S.skills[n];
    return `<li class="${p ? 'p' : ''}"><span>${edit ? `<input type="checkbox" data-sk="${esc(n)}" ${p ? 'checked' : ''}> ` : (p ? '● ' : '○ ')}${esc(n)} <small>${a.toUpperCase()}</small></span><b>${sgn(M(a) + (p ? P : 0))}</b></li>`;
  }).join('');
  const atkN = S.level >= 5 ? 2 : 1, rs = S.level >= 11 ? '+1d8 radiant' : '';
  const dmg = (d, w) => `${d}${sgn(M(w.ability) + w.bonus).replace('+0', '')}`;
  const wrows = D.weapons.map(w => `<li><b>${esc(w.name)}</b><span class="hit">${sgn(M(w.ability) + P + w.bonus)}<small>treff</small></span><span class="dmg">${dmg(w.dice, w)}<small>${esc(w.type)}${rs ? ' ' + rs : ''}</small></span>
<small class="wn">Hender: ${dmg(w.twoHanded, w)} · Mastery: ${esc(w.mastery)}. ${esc(w.note)}</small></li>`).join('');
  const smite = slots().map((_, i) => `nivå ${i + 1}: ${i + 2}d8`).join(' · ');
  const atk = `<h2>Angrep</h2><div class="atkn"><b>${atkN}</b><span>angrep per Attack-handling${atkN === 1 ? ' <small>(2 fra level 5)</small>' : ' <small>(Extra Attack)</small>'}</span></div>
<ul class="atk">${wrows}</ul>
<p class="meta"><b>Divine Smite</b> (bonushandling, bruker spell slot): ${smite} radiant · +1d8 mot fiend/undead.<br>
<b>Spells:</b> save DC ${8 + P + M('cha')} · spell attack ${sgn(P + M('cha'))}</p>`;
  const feats = D.features.filter(f => (f.minLevel || 1) <= S.level)
    .map(f => `<details><summary>${esc(tok(f.name))}</summary><p>${esc(tok(f.text))}</p></details>`).join('');
  const remHtml = (() => {
    const mk = r => `<li class="${S.done[r.id] ? 'done' : ''}"><label><input type="checkbox" data-done="${esc(r.id)}" ${S.done[r.id] ? 'checked' : ''}> <span>${r.head !== 'Åpne valg' ? `<i class="tag">${esc(r.head)}</i> ` : ''}${esc(r.text)}</span></label></li>`;
    const todo = rem.filter(r => r.kind !== 'auto'), auto = rem.filter(r => r.kind === 'auto');
    return `<ul class="rem">${todo.map(mk).join('') || '<li class="none">Ingenting å gjøre akkurat nå.</li>'}</ul>` +
      (auto.length ? `<details><summary>Oppdatert automatisk (${auto.length})</summary><ul class="rem">${auto.map(r => `<li><i class="tag">${esc(r.head)}</i> ${esc(r.text)}</li>`).join('')}</ul></details>` : '');
  })();
  $('#app').innerHTML = `
<header class="hero"><img src="${D.image}" alt=""><div><h1>${esc(D.name)}</h1>
<p class="meta">${esc(D.race)} ${esc(D.class)} ${S.level} · ${esc(D.subclass)} · ${esc(D.background)}</p>
<button class="btn" data-act="edit">${edit ? '✓ Ferdig' : '✎ Rediger'}</button></div></header>
${pending.length ? `<a class="banner" href="#todo">⚠ ${pending.length} ting å ta stilling til</a>` : ''}
${edit ? '<p class="editnote">Redigermodus: endre level, stats, HP-maks, AC og skill-proficiency. Alt lagres i denne nettleseren.</p>' : ''}
<section class="stats">
${cell('Level', edit ? `<select data-f="level">${Array.from({ length: 20 }, (_, i) => `<option ${i + 1 === S.level ? 'selected' : ''}>${i + 1}</option>`).join('')}</select>` : S.level)}
${cell('AC', edit ? num('ac', S.ac) : S.ac)}
${cell('HP', `<input class="n hp" type="number" inputmode="numeric" data-f="hp" value="${S.hp}"> <span>/ ${edit ? num('hpMax', S.hpMax) : S.hpMax}</span>`)}
${cell('Initiative', sgn(M('dex') + S.initBonus) + (edit ? ` <small>+${num('initBonus', S.initBonus)}</small>` : ''))}
${cell('Speed', edit ? num('speed', S.speed) : S.speed)}
${cell('Prof.', sgn(P))}
${cell('Passive Perc.', pass)}
</section>
<p class="meta">Size ${esc(D.size)} · Språk: ${esc(D.languages.join(', '))} ${D.tools.length ? ' · Verktøy: ' + esc(D.tools.join(', ')) : ''}</p>
<h2 id="todo">Level-up og ting å ta stilling til</h2>${remHtml}
${atk}
<h2>Ability scores</h2><section class="abs">${abil}</section>
<h2>Skills</h2><ul class="skills">${skills}</ul>
<h2>Utstyr</h2><ul class="plain">${D.equipment.map(e => `<li>${esc(e)}</li>`).join('')}</ul>
<h2>Features</h2>${feats}`;
}

// ---------- Spells ----------
const short = s => D.notes[s.name] || s.desc.split(/(?<=\.)\s/)[0].slice(0, 160);
function renderSpells() {
  const maxSlot = slots().length, al = always();
  const sl = slots().map((n, i) => `<div class="slots">Nivå ${i + 1}: ${Array.from({ length: n }, (_, j) => `<label><input type="checkbox" data-used="${i + 1}-${j}" ${S.used[(i + 1) + '-' + j] ? 'checked' : ''}></label>`).join('')}</div>`).join('');
  $('#slots').innerHTML = sl;
  $('#splist').innerHTML = D.spells.map(s => {
    const a = al.includes(s.name), on = a || S.prep[s.name];
    const tags = [s.conc ? 'Conc.' : '', s.ritual ? 'Ritual' : ''].filter(Boolean).map(t => `<i class="tag">${t}</i>`).join('');
    const full = esc(s.desc).replace(/\n+/g, '<br>') + (s.higher ? `<br><b>Høyere nivå:</b> ${esc(s.higher)}` : '') + `<br><small>Komponenter: ${esc(s.comps)}${s.material ? ' (' + esc(s.material) + ')' : ''}</small>`;
    return `<li class="sp${a ? ' always' : ''}${on ? ' on' : ''}${s.level > maxSlot ? ' high' : ''}" data-l="${s.level}" data-n="${esc(s.name)}" data-s="${esc((s.name + ' ' + short(s)).toLowerCase())}">
<label class="pick"><input type="checkbox" ${a ? 'checked disabled' : `data-prep="${esc(s.name)}" ${on ? 'checked' : ''}`}></label>
<div><b>${esc(s.name)}</b> ${a ? '<i class="tag oath">alltid</i>' : ''}${tags}
<small>${esc(s.school)} · ${esc(s.time.split(',')[0])} · ${esc(s.range)} · ${esc(s.duration)}</small>
<p>${esc(short(s))}</p><details><summary>Full tekst</summary><p>${full}</p></details></div></li>`;
  }).join('');
  const levels = [...new Set(D.spells.map(s => s.level))].sort((x, y) => x - y);
  $('#fl').innerHTML = `<button data-m="now">Kan caste nå</button><button data-m="0">Cantrips</button>${levels.filter(l => l).map(l => `<button data-m="${l}">Nivå ${l}</button>`).join('')}<button data-m="prep">Kun prepared</button><button data-m="all">Alle</button>`;
  applyFilter();
}
function applyFilter() {
  const maxSlot = slots().length;
  document.querySelectorAll('#fl button').forEach(b => b.classList.toggle('on', b.dataset.m === mode));
  let n = 0;
  document.querySelectorAll('.sp').forEach(li => {
    const l = +li.dataset.l, on = li.classList.contains('on');
    const lv = mode === 'now' ? l <= maxSlot : mode === 'prep' ? on : mode === 'all' ? true : l === +mode;
    const ok = lv && li.dataset.s.includes(query);
    li.hidden = !ok; if (ok) n++;
  });
  $('#none').hidden = n > 0;
  const al = always(), p = Object.entries(S.prep).filter(([k, v]) => v && !al.includes(k) && (D.spells.find(s => s.name === k) || {}).level > 0).length;
  const c = $('#cnt'); c.textContent = `Prepared (utenom alltid-prepared): ${p} / ${prepMax()}`; c.style.color = p > prepMax() ? '#c0392b' : '';
}

// ---------- Events ----------
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (b) {
    if (b.dataset.act === 'edit') { edit = !edit; render(); }
    if (b.dataset.act === 'rest') { S.hp = S.hpMax; S.used = {}; save(); render(); renderSpells(); }
    if (b.dataset.act === 'wipe' && confirm('Nullstille ALT (level, stats, HP, prepared, avkrysninger) til standard?')) { S = fresh(); save(); edit = false; render(); renderSpells(); }
  }
  const m = e.target.closest('[data-m]'); if (m) { mode = m.dataset.m; applyFilter(); }
});
document.addEventListener('change', e => {
  const t = e.target, d = t.dataset;
  if (d.f) { let v = Math.round(+t.value) || 0; if (d.f === 'level') v = Math.min(20, Math.max(1, v)); S[d.f] = v; save(); render(); if (d.f === 'level') renderSpells(); }
  else if (d.ab) { S.abilities[d.ab] = Math.min(30, Math.max(1, +t.value || 10)); save(); render(); }
  else if (d.sk) { S.skills[d.sk] = t.checked; save(); render(); }
  else if (d.done) { S.done[d.done] = t.checked; save(); render(); }
  else if (d.used) { S.used[d.used] = t.checked; save(); }
  else if (d.prep) { S.prep[d.prep] = t.checked; save(); t.closest('.sp').classList.toggle('on', t.checked); applyFilter(); }
});
$('#q').addEventListener('input', e => { query = e.target.value.toLowerCase().trim(); applyFilter(); });
render(); renderSpells();
})();
