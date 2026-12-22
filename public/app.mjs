import { PUBLIC, $, $$, main, esc, api, load } from '/util.mjs';
import { market, screen } from '/home.mjs';
import * as S from '/stock.mjs';
import * as M from '/mine.mjs';
import { image } from '/image.mjs';
const { checkAlerts } = M, VIEWS = { market, screen, stock: S.stock, compare: M.compare, mine: M.mine, image, terms: M.terms };
if (PUBLIC) { delete VIEWS.image; $('[data-v=image]').remove(); }
let token = 0;
function go(v, arg) { const h = '#' + v + (arg ? '/' + encodeURIComponent(arg) : ''); location.hash === h ? route() : location.hash = h; }
async function route() {
  const [v = 'market', a = ''] = location.hash.slice(1).split('/'), view = VIEWS[v] ? v : 'market', me = ++token;
  $$('nav button').forEach(b => b.dataset.v === view ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  scrollTo(0, 0);
  try { await VIEWS[view](decodeURIComponent(a), () => me === token); }
  catch (e) { if (me === token) main.innerHTML = `<div class="card"><h2>載入失敗</h2><p class="err">${esc(e.message)}</p><button class="btn" id="retry">再試一次</button></div>`, $('#retry').onclick = route; }
}
const q = $('#q'), hits = $('#hits'); let st, seq = 0, sel = 0;
const mark = () => $$('button', hits).forEach((b, i) => b.classList.toggle('on', i === sel));
async function find() { const t = q.value.trim(), me = ++seq; if (!t) return hits.hidden = true; const r = await api('/api/search?q=' + encodeURIComponent(t)).catch(() => []); if (me !== seq) return; sel = 0; hits.innerHTML = r.map(x => `<button data-s="${esc(x.symbol)}"><b>${esc(x.code)}</b><span>${esc(x.name)}</span><small>${esc(x.ex)}</small></button>`).join('') || '<p style="padding:8px 12px;margin:0">找不到</p>'; hits.hidden = false; mark(); }
q.oninput = () => { clearTimeout(st); st = setTimeout(find, 200); };
q.onkeydown = async e => {
  const n = $$('button', hits).length;
  if (e.key === 'Escape') hits.hidden = true;
  else if (/^Arrow(Up|Down)$/.test(e.key) && n) { e.preventDefault(); sel = (sel + (e.key === 'ArrowDown' ? 1 : n - 1)) % n; mark(); }
  else if (e.key === 'Enter' && !e.isComposing) { clearTimeout(st); if (hits.hidden || !n) await find(); $$('button', hits)[sel]?.click(); }
};
addEventListener('click', e => {
  const b = e.target.closest('button'); if (!e.target.closest('.find')) hits.hidden = true; if (!b) return;
  if (b.dataset.v) go(b.dataset.v); else if (b.dataset.m) { load.set('mkt', b.dataset.m); route(); } else if (b.dataset.go) go('screen', b.dataset.go); else if (b.dataset.s) { hits.hidden = true; q.value = ''; seq++; go('stock', b.dataset.s); }
});
addEventListener('hashchange', route); route();
let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => $('#chart') && (S.redraw || M.redraw)?.(), 150); });
setTimeout(checkAlerts, 3000); setInterval(checkAlerts, 60_000);
