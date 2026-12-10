// Bygger karakterark: data/* + character.json + src/app.js + static/* -> dist/index.html (alt inlinet)
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';

const j = f => JSON.parse(readFileSync(f, 'utf8'));
const c = j('character.json');
const DATA = {
  ...c, spells: j('data/spells.json'), notes: j('data/spell-notes.json'), levelup: j('data/levelup.json'),
  alwaysPrepared: c.spellcasting.alwaysPrepared,
  image: 'data:image/png;base64,' + readFileSync('static/seraphel.png').toString('base64')
};
const json = JSON.stringify(DATA).replace(/</g, '\\u003c');

const html = `<!doctype html>
<html lang="nb"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${c.name}</title><style>${readFileSync('static/style.css', 'utf8')}</style></head>
<body><main>
<div id="app"></div>
<h2>Spells</h2><div id="slots"></div>
<input id="q" type="search" placeholder="Søk i spells …" autocomplete="off">
<div class="fl" id="fl"></div>
<p class="meta" id="cnt"></p><ul class="spells" id="splist"></ul><p class="empty" id="none" hidden>Ingen treff.</p>
<footer>herjan.no <span><button data-act="rest">Long rest</button> <button data-act="wipe">Nullstill alt</button></span></footer>
</main>
<script>const DATA=${json};</script>
<script>${readFileSync('src/app.js', 'utf8')}</script>
</body></html>`;

rmSync('dist', { recursive: true, force: true });
mkdirSync('dist', { recursive: true });
writeFileSync('dist/index.html', html);
console.log(`Bygget ${c.name} -> dist/ (${Math.round(html.length / 1024)} KB)`);
