import { analyze, maxDD } from '/analysis.mjs';
import { $, $$, main, esc, fmt, pct, tag, api, load, table, stockBtn, resolve, cost } from '/util.mjs';
import { lines } from '/chart.mjs';
export let redraw = null;
let repaint = null;
const X = (k, i, t) => `<button class="btn sm" data-del="${k}" data-i="${i}" aria-label="移除 ${esc(t)}">移除</button>`;
export async function mine(_, ok) {
  redraw = null;
  main.innerHTML = `<h1>我的持股與提醒</h1><div class="card" style="margin-top:16px"><h2>持股損益</h2><form class="form" id="hf"><label class="f"><span>股票</span><input name="q" required placeholder="2330 或 AAPL"></label><label class="f"><span>股數</span><input name="n" type="number" min="0" step="any" required></label><label class="f"><span>買進均價</span><input name="p" type="number" min="0" step="any" required></label><button class="btn main">加入</button></form><p class="err" id="he"></p><div id="hold"></div></div>
  <div class="card" style="margin-top:16px"><h2>到價提醒</h2><form class="form" id="af"><label class="f"><span>股票</span><input name="q" required placeholder="2330 或 AAPL"></label><label class="f"><span>條件</span><select name="dir"><option value="1">漲到</option><option value="-1">跌到</option></select></label><label class="f"><span>價格</span><input name="p" type="number" min="0" step="any" required></label><button class="btn main">設定</button></form><p class="err" id="ae"></p><div id="alerts"></div><small>這個網頁開著時每分鐘檢查一次，關掉就不會提醒。報價可能延遲。</small></div>
  <p class="mut" style="margin-top:16px">持股與提醒只存在這台電腦的瀏覽器，不會上傳；清除瀏覽資料會一起消失。</p>`;
  const add = (f, e, key, make) => $(f).onsubmit = async ev => {
    ev.preventDefault(); const form = ev.target, v = Object.fromEntries(new FormData(form)); $(e).textContent = '';
    try { if (!(+v.p > 0) || (v.n != null && !(+v.n > 0))) throw new Error('數字要大於 0'); const x = await resolve(v.q); if (!x) throw new Error('找不到這檔股票'); load.set(key, make(load.get(key, []), x, v)); form.reset(); paint(); } catch (r) { $(e).textContent = r.message; }
  };
  add('#hf', '#he', 'hold', (l, x, v) => { const o = l.find(h => h.symbol === x.symbol), n = +v.n, p = +v.p; if (!o) return [...l, { symbol: x.symbol, name: x.name, n, p }]; o.p = (o.p * o.n + p * n) / (o.n + n); o.n += n; return l; });
  add('#af', '#ae', 'alerts', (l, x, v) => { if (globalThis.Notification?.permission === 'default') Notification.requestPermission(); return [...l, { symbol: x.symbol, name: x.name, dir: +v.dir, p: +v.p }]; });
  const paint = async () => {
    const H = load.get('hold', []), A = load.get('alerts', []);
    const del = () => $$('[data-del]').forEach(b => b.onclick = () => { const l = load.get(b.dataset.del, []); l.splice(+b.dataset.i, 1); load.set(b.dataset.del, l); paint(); });
    $('#alerts').innerHTML = A.length ? table(['股票', '條件', '狀態', ''], A.map((x, i) => [stockBtn(x), `${x.dir > 0 ? '漲到' : '跌到'} ${fmt(x.p)}`, x.hit ? `已觸發（${esc(x.hit)}）` : '等待中', X('alerts', i, x.name)])) : '<p class="mut">還沒有提醒。</p>';
    if (!H.length) { $('#hold').innerHTML = '<p class="mut">還沒有持股。加進來後會算損益，並檢查是不是太集中。</p>'; return del(); }
    $('#hold').innerHTML = '<p class="mut">正在抓報價…</p>'; del();
    let q, info; try { [q, info] = await Promise.all([api('/api/quotes?symbols=' + [...new Set(H.map(h => h.symbol)), 'TWD=X'].map(encodeURIComponent).join(',')), Promise.all(H.map(h => api('/api/stock?symbol=' + encodeURIComponent(h.symbol)).catch(() => null)))]); } catch (e) { if (ok()) $('#hold').innerHTML = `<p class="err">${esc(e.message)}</p>`; return; }
    if (!ok()) return; const Q = new Map(q.map(x => [x.symbol, x])), fx = Q.get('TWD=X')?.price;
    const R = H.map((h, i) => { const x = Q.get(h.symbol), k = cost(h.symbol), rate = x?.currency === 'TWD' ? 1 : x?.currency === 'USD' ? fx : null; if (!x || !rate) return { h, i }; const paid = h.n * h.p * (1 + k[0]), val = h.n * x.price * (1 - k[1]); return { h, i, x, val: val * rate, paid: paid * rate, gain: (val - paid) * rate, ret: 100 * (val / paid - 1), ind: info[i]?.info?.ind, score: info[i] && analyze(info[i].bars, info[i].bench).s?.total }; }), G = R.filter(r => r.x), V = G.reduce((s, r) => s + r.val, 0), C = G.reduce((s, r) => s + r.paid, 0), by = {};
    for (const r of G) if (r.ind) by[r.ind] = (by[r.ind] || 0) + r.val; const warn = [...G.filter(r => r.val / V > .3 && !/^00|ETF/.test(r.h.symbol + r.h.name)).map(r => `${esc(r.h.name)} 占 ${(100 * r.val / V).toFixed(0)}%，單一股票超過三成，一檔出事會傷很重。`), ...Object.entries(by).filter(([, v]) => v / V > .5).map(([k, v]) => `${esc(k)}占 ${(100 * v / V).toFixed(0)}%，超過一半押在同一產業。`)];
    $('#hold').innerHTML = `${V ? `<div class="row"><span class="big">${fmt(V, 0)} 元</span><span class="num">${C ? pct(100 * (V / C - 1)) : ''}</span><span class="mut">損益 ${fmt(V - C, 0)} 元</span></div>` : ''}${warn.map(w => `<p>⚠ ${w}</p>`).join('')}${table(['股票', '股數', '均價', '現價', '損益（元）', '報酬', '占比', '分數', ''], R.map(r => r.x ? [stockBtn(r.h), fmt(r.h.n), fmt(r.h.p), fmt(r.x.price), `<span class="${r.gain > 0 ? 'up' : 'down'}">${fmt(r.gain, 0)}</span>`, pct(r.ret, 1), (100 * r.val / V).toFixed(0) + '%', `${r.score ?? '–'} ${tag(r.score)}`, X('hold', r.i, r.h.name)] : [stockBtn(r.h), fmt(r.h.n), fmt(r.h.p), '抓不到', '–', '–', '–', '–', X('hold', r.i, r.h.name)]))}<small>假設現在全部賣掉，已扣台股手續費與證交稅，不含股息。美股以 ${fmt(fx)} 換算台幣，買進成本也用同一匯率，所以沒有計入匯差。</small>`; del();
  };
  repaint = () => ok() && $('#hold') && paint(); paint();
}
// 開著網頁時每分鐘檢查
export async function checkAlerts() {
  const L = load.get('alerts', []).filter(x => !x.hit); if (!L.length) return;
  let q; try { q = await api('/api/quotes?symbols=' + [...new Set(L.map(x => x.symbol))].map(encodeURIComponent).join(',')); } catch { return; }
  const A = load.get('alerts', []), P = new Map(q.map(x => [x.symbol, x.price])), hit = A.filter(x => !x.hit && P.has(x.symbol) && (P.get(x.symbol) - x.p) * x.dir >= 0); if (!hit.length) return;
  for (const x of hit) { x.hit = new Date().toLocaleString('zh-TW', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }); const t = `${x.name} 已${x.dir > 0 ? '漲到' : '跌到'} ${fmt(x.p)}，現價 ${fmt(P.get(x.symbol))}`; const b = document.createElement('div'); b.className = 'toast'; b.setAttribute('role', 'alert'); b.innerHTML = `<span>${esc(t)}</span><button class="btn sm">知道了</button>`; $('button', b).onclick = () => b.remove(); $('#toasts').append(b); if (globalThis.Notification?.permission === 'granted') new Notification('到價提醒', { body: t }); }
  load.set('alerts', A); repaint?.();
}

const COL = ['--s1', '--s2', '--c3', '--c4'];
export async function compare(_, ok) {
  redraw = null; const L = load.get('cmp', ['0050.TW', 'VOO']);
  main.innerHTML = `<h1>放在一起比比看</h1><form class="form" id="cf" style="margin-top:12px"><label class="f"><span>加入股票（最多 4 檔，台美股可混）</span><input name="q" required placeholder="2330、輝達、VOO"></label><button class="btn main">加入</button></form><p class="err" id="ce"></p><div id="out"><p class="mut">正在抓資料…</p></div>`;
  $('#cf').onsubmit = async e => { e.preventDefault(); $('#ce').textContent = ''; try { if (L.length >= 4) throw new Error('最多 4 檔，請先移除一檔'); const x = await resolve(new FormData(e.target).get('q')); if (!x) throw new Error('找不到這檔股票'); if (!L.includes(x.symbol)) load.set('cmp', [...L, x.symbol]); compare(_, ok); } catch (r) { $('#ce').textContent = r.message; } };
  if (!L.length) return $('#out').innerHTML = '<p class="mut">先加入兩檔股票。</p>';
  const D = await Promise.all(L.map(s => api('/api/stock?symbol=' + encodeURIComponent(s)).catch(() => null))); if (!ok() || !$('#out')) return;
  let yr = load.get('cy', 1);
  const S = D.map((d, i) => d && { d, a: analyze(d.bars, d.bench), color: COL[i], code: d.symbol.replace(/\.TWO?$/, ''), name: d.name }).filter(Boolean), bad = L.filter((_, i) => !D[i]);
  const ret = (b, n) => b.length > n ? 100 * (b.at(-1).c / b.at(-1 - n).c - 1) : null;
  $('#out').innerHTML = `<div class="card"><div class="row" style="margin-bottom:8px">${[1, 3, 5].map(y => `<button class="btn sm" data-y="${y}">${y} 年</button>`).join('')}</div><div class="row" style="font-size:14px">${S.map(s => `<span><i style="display:inline-block;width:14px;height:3px;vertical-align:middle;background:var(${s.color})"></i> ${esc(s.name)}</span>`).join('')}</div><div id="chart"></div><small id="cn"></small></div>
  <div class="card" style="margin-top:16px">${bad.length ? `<p class="err">${bad.map(esc).join('、')} 暫時抓不到。</p>` : ''}${table(['股票', '近 1 月', '近 3 月', '近 1 年', '近 3 年', '波動', '五年最慘跌幅', '分數', ''], S.map(s => [stockBtn({ symbol: s.d.symbol, name: s.name }), ...[20, 60, 245, 735].map(n => pct(ret(s.d.bars, n), 1)), s.a.s ? s.a.s.vol.toFixed(0) + '%' : '–', pct(maxDD(s.d.bars.map(b => b.c)), 0), `${s.a.s?.total ?? '–'} ${tag(s.a.s?.total)}`, `<button class="btn sm" data-rm="${esc(s.d.symbol)}">移除</button>`]))}<small>用各自幣別計算，不含股息與匯差。報酬高的通常波動和跌幅也大，三欄要一起看。</small></div>`;
  $$('[data-rm]').forEach(b => b.onclick = () => { load.set('cmp', L.filter(x => x !== b.dataset.rm)); compare(_, ok); });
  if (!S.length) return;
  const draw = () => {
    $$('[data-y]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.y === yr)); const t = new Date(); t.setFullYear(t.getFullYear() - yr);
    // 從大家都有資料的那天起算，缺日沿用前一日
    const from = [t.toISOString().slice(0, 10), ...S.map(s => s.d.bars[0].d)].sort().at(-1), dates = [...new Set(S.flatMap(s => s.d.bars.map(b => b.d)))].filter(x => x >= from).sort();
    lines($('#chart'), dates, S.map(s => { const m = new Map(s.d.bars.map(b => [b.d, b.c])); let p = s.d.bars.findLast(b => b.d <= from)?.c, base = p; return { ...s, v: dates.map(x => { p = m.get(x) ?? p; base ??= p; return p == null ? null : 100 * (p / base - 1); }) }; })); $('#cn').textContent = `${from} 起算的漲跌幅`;
  };
  $$('[data-y]').forEach(b => b.onclick = () => { yr = +b.dataset.y; load.set('cy', yr); draw(); }); redraw = draw; draw();
}

const T = [['看走勢', [['K 線', '一根代表一天。紅色是收盤高於開盤，綠色相反；上下細線是當天最高和最低價。美國網站的顏色通常相反。'], ['月線、季線、年線', '過去 20、60、200 天的平均價。股價在上面，代表這段時間買的人平均是賺的。'], ['黃金交叉、死亡交叉', '月線由下往上穿過季線是黃金交叉，反過來是死亡交叉。訊號通常比股價慢。'], ['RSI、KD', '衡量最近漲得多急。過高代表短線過熱，過低代表跌過頭，但強勢股可以一直過熱。'], ['MACD', '看動能是在加速還是減速。柱狀體翻到零軸上方代表短期轉強。'], ['布林通道', '均價上下兩倍標準差。通道變窄代表波動縮小，之後常有較大的行情，但方向不一定。'], ['支撐、壓力', '過去多次跌到就反彈，或漲到就回頭的價位。']]],
  ['看公司', [['本益比 PE', '股價除以每股一年獲利。20 倍可以粗略想成照現在獲利要 20 年回本。適合和同產業比。'], ['股價淨值比 PB', '股價除以每股淨資產。景氣循環股和金融股常用。'], ['殖利率', '一年股息除以股價。股價大跌時殖利率會變高，不一定是好事。'], ['ROE', '公司用股東的錢賺錢的效率。長期 15% 以上算優秀。'], ['自由現金流', '賺進來的現金扣掉設備投資後剩下的錢，比帳面獲利難造假。']]],
  ['看籌碼與風險', [['三大法人', '外資、投信、自營商。買超是買比賣多。'], ['融資、融券', '融資是借錢買股票，跌太多會被強制賣出（斷頭）。融券是借股票來賣，賭它跌。新手建議不要用。'], ['停損', '事先決定跌到多少就賣，避免小賠變大賠。'], ['最大回撤', '從最高點跌到最低點的幅度。問自己：帳上少這麼多時，抱得住嗎？'], ['VIX', '美股恐慌指數，數字越高代表市場預期波動越大。'], ['ETF', '一次買進一籃子股票，像 0050 或 VOO。不會挑股票時的常見起點。'], ['ADR', '外國公司在美國掛牌的憑證，例如 1 股 TSM 等於 5 股台積電。']]]];
export async function terms() { redraw = null; main.innerHTML = `<h1>看不懂的詞，這裡查</h1>${T.map(([h, l]) => `<div class="card" style="margin-top:16px"><h2>${h}</h2>${l.map(([k, v]) => `<div class="news"><b>${k}</b><br>${v}</div>`).join('')}</div>`).join('')}`; }
