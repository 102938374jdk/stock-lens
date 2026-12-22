import { analyze } from '/analysis.mjs';
import { $, $$, main, esc, fmt, pct, tag, api, load, spark, stockBtn, table, money, day } from '/util.mjs';
export const mk = () => load.get('mkt', 'tw');
export const toggle = () => `<div class="row" role="group" aria-label="市場">${[['tw', '台股'], ['us', '美股']].map(([k, t]) => `<button class="btn" data-m="${k}" aria-pressed="${k === mk()}">${t}</button>`).join('')}</div>`;
const seg = (id, o, on) => `<div class="row" id="${id}" style="margin-bottom:8px">${o.map(([k, t]) => `<button class="btn sm" data-k="${k}" aria-pressed="${k === on}">${t}</button>`).join('')}</div>`;
const bindSeg = (id, fn) => $$(`#${id} button`).forEach(b => b.onclick = () => { $$(`#${id} button`).forEach(x => x.setAttribute('aria-pressed', x === b)); fn(b.dataset.k); });

export async function market(_, ok) {
  const us = mk() === 'us'; main.innerHTML = toggle() + '<p class="mut" style="margin-top:12px">正在抓大盤與全市場資料，第一次約需十幾秒…</p>';
  const m = await api('/api/market?m=' + mk()); if (!ok()) return;
  const t = m.idx.find(x => x.symbol === (us ? '^GSPC' : '^TWII')), N = us ? '美股大盤' : '台股大盤', n = t ? [t.c > t.ma20, t.c > t.ma60, t.c > t.ma200].filter(Boolean).length : 0;
  const say = !t ? '大盤資料暫時抓不到' : n === 3 ? N + '目前走多：月、季、年線都站上' : n === 0 ? N + '目前走空：月、季、年線都跌破' : `${N}方向不一致：${[['月線', t.ma20], ['季線', t.ma60], ['年線', t.ma200]].map(([k, v]) => (t.c > v ? '站上' : '跌破') + k).join('、')}`;
  const v = m.vix?.c, mood = v < 15 ? '平靜，市場不太擔心' : v < 20 ? '正常' : v < 30 ? '緊張，波動會變大' : '恐慌，漲跌都很劇烈';
  main.innerHTML = `<div class="row sp"><h1>${say}</h1>${toggle()}</div><div id="watch"></div>
  <div class="grid g3">${m.idx.map(x => `<div class="card"><div class="row sp"><button class="link" data-s="${x.symbol}">${x.name}</button><small>${x.d.slice(5).replace('-', '/')}</small></div><div class="big">${fmt(x.c)}</div><div class="row sp num"><span>${pct(x.pct)}</span><small>近 20 日 ${pct(x.m1, 1)}</small></div>${spark(x.spark)}</div>`).join('')}</div>
  <div class="grid g2">
    ${m.vix ? `<div class="card"><h2>市場溫度計</h2><div class="row"><span class="big">${v.toFixed(1)}</span><b>${mood}</b></div><div class="meter" role="img" aria-label="恐慌指數 ${v.toFixed(1)}"><i style="left:${Math.min(100, Math.max(0, (v - 10) / 30 * 100))}%"></i></div><div class="row sp mut" style="font-size:13px"><span>10 平靜</span><span>20</span><span>30</span><span>40 恐慌</span></div><small>美股恐慌指數 VIX（${m.vix.d}），20 個交易日前是 ${m.vix.prev.toFixed(1)}。</small></div>` : ''}
    ${m.flow ? `<div class="card"><h2>三大法人今天買還是賣</h2>${[['外資', m.flow.foreign], ['投信', m.flow.trust], ['自營商', m.flow.dealer]].map(([k, x]) => `<div class="item"><span></span><span>${k}</span><b class="num ${x > 0 ? 'up' : 'down'}">${x > 0 ? '買超' : '賣超'} ${money(Math.abs(x))}</b></div>`).join('')}<small>上市股票合計，${day(m.flow.date)}，單位新台幣</small></div>` : us ? `<div class="card"><h2>漲的多還是跌的多</h2><div class="big">${(100 * m.up / (m.up + m.down || 1)).toFixed(0)}% 上漲</div><p>${m.up} 檔上漲、${m.down} 檔下跌。大盤漲但多數股票跌時，代表只有少數大型股在撐。</p><small>市值 20 億美元以上，${m.date}</small></div>` : ''}
  </div>
  ${m.ind.length ? `<div class="card" style="margin-top:16px"><h2>產業熱力圖</h2><p class="mut">${us ? '' : `上市 ${m.up} 檔上漲、${m.down} 檔下跌、${m.flat} 檔平盤（${m.date}）。`}顏色越深漲跌越大，點一格看該產業成交最大的股票。</p><div class="heat">${m.ind.map((x, i) => `<button data-i="${i}" style="background:color-mix(in srgb,var(--${x.pct >= 0 ? 'up' : 'down'}) ${Math.min(45, Math.abs(x.pct) * 13).toFixed(0)}%,var(--card))">${esc(x.name)}<br><b class="num">${x.pct > 0 ? '+' : ''}${x.pct.toFixed(2)}%</b></button>`).join('')}</div><div id="ind"></div></div>` : ''}
  <div class="grid ${m.insti ? 'g2' : ''}">${m.rank.value.length ? `<div class="card"><h2>排行榜</h2>${seg('rk', [['value', '成交金額'], ['up', '漲幅'], ['down', '跌幅']], 'value')}<div id="rank"></div></div>` : ''}
  ${m.insti ? `<div class="card"><h2>法人買賣超排行</h2>${seg('is', [['fb', '外資買'], ['fs', '外資賣'], ['tb', '投信買'], ['ts', '投信賣']], 'fb')}<div id="inst"></div><small>股數乘收盤價估算，${day(m.insti.date)}。法人買超不代表會漲。</small></div>` : ''}</div>`;
  const cur = us ? '億美元' : '億', rt = a => table(['股票', '收盤', '漲跌', `成交（${cur}）`], a.map(x => [stockBtn(x), fmt(x.close), pct(x.pct), fmt(x.value / 1e8, us ? 1 : 0)]));
  if ($('#rank')) { const f = k => $('#rank').innerHTML = rt(m.rank[k]); f('value'); bindSeg('rk', f); }
  if ($('#inst')) { const f = k => $('#inst').innerHTML = table(['股票', '收盤', '漲跌', '買賣超（億）'], m.insti[k].map(x => [stockBtn(x), fmt(x.close), pct(x.pct), `<span class="${x.net > 0 ? 'up' : 'down'}">${x.net > 0 ? '+' : ''}${fmt(x.net / 1e8, 1)}</span>`])); f('fb'); bindSeg('is', f); }
  $$('.heat button').forEach(b => b.onclick = () => { const x = m.ind[b.dataset.i]; $('#ind').innerHTML = `<h2 style="margin-top:16px">${esc(x.name)}（${x.n} 檔的中位數 ${pct(x.pct)}）</h2>` + rt(x.top); });
  const w = load.get('watch', []); if (!w.length) return;
  $('#watch').innerHTML = '<div class="card" style="margin-top:16px"><h2>我的觀察清單</h2><p class="mut">計算中…</p></div>';
  const rows = await Promise.all(w.map(async s => { try { const d = await api('/api/stock?symbol=' + encodeURIComponent(s)); return { d, a: analyze(d.bars, d.bench) }; } catch { return { s }; } }));
  if (ok()) $('#watch').innerHTML = `<div class="card" style="margin-top:16px"><h2>我的觀察清單</h2>${table(['股票', '現價', '漲跌', '分數', '判斷'], rows.map(({ d, a, s }) => d ? [stockBtn({ symbol: d.symbol, name: d.name }), fmt(d.bars.at(-1).c), pct(100 * (d.bars.at(-1).c / d.bars.at(-2)?.c - 1)), a.s?.total ?? '–', tag(a.s?.total)] : [esc(s), '暫時抓不到', '', '', '']))}</div>`;
}

const STY = {
  growth: ['找成長', { tw: '單月營收年增 20% 以上、累計年增 15% 以上、本益比 40 以下', us: '分析師預估獲利成長 15% 以上、本益比 60 以下' }, '公司正在變大。股價通常也較貴、波動較大。'],
  dividend: ['找配息', { tw: '殖利率 4% 以上、本益比 20 以下、累計營收沒有衰退', us: '殖利率 3% 以上、本益比 25 以下' }, '適合想領股息的人。過去配息不保證明年照發；美股股息會先扣 30% 稅。'],
  value: ['找便宜', { tw: '本益比 12 以下、股價淨值比 1.5 以下、累計營收沒有衰退', us: '本益比 15 以下、股價淨值比 2 以下' }, '價格相對獲利偏低。便宜可能有原因，要查清楚為什麼沒人買。'],
  custom: ['自訂條件', { tw: '自己設門檻，留空就是不限制', us: '自己設門檻，留空就是不限制' }, ''],
};
export async function screen(style, ok) {
  if (!STY[style]) style = 'growth'; const m = mk(), us = m === 'us', [, rule, note] = STY[style], G = us ? '預估獲利成長' : '營收年增', c = load.get('cond' + m, {});
  main.innerHTML = `<div class="row sp"><h1>先決定你要哪一種股票</h1>${toggle()}</div><div class="row" style="margin:14px 0">${Object.entries(STY).map(([k, v]) => `<button class="btn" data-go="${k}" aria-pressed="${k === style}">${v[0]}</button>`).join('')}</div><p>${rule[m]}。<br><span class="mut">${note}</span></p>
  ${style === 'custom' ? `<form class="card form" id="cf">${[['pe', '本益比不超過'], ['pb', '淨值比不超過'], ['dy', '殖利率至少 %'], ['g', G + '至少 %']].map(([k, t]) => `<label class="f"><span>${t}</span><input name="${k}" type="number" step="any" value="${esc(c[k] ?? '')}"></label>`).join('')}<label class="f"><span>產業</span><select name="ind"><option value="">全部</option>${(load.get('inds' + m, [])).map(x => `<option ${x === c.ind ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></label><button class="btn main">開始篩選</button></form>` : ''}
  <div id="res" class="card" style="margin-top:16px"></div>
  <div class="card" style="margin-top:16px"><h2>名單出來之後，怎麼決定</h2><ol><li>點進個股的「回測」，看偏多時有沒有贏過「任何一天」。沒有的話，別靠分數判斷。</li><li>看「公司」：獲利能力和負債有沒有過關，成長是本業還是一次性。</li><li>看「籌碼新聞」：法人是買是賣，最近有沒有壞消息。</li><li>把兩三檔放進「比較」，同產業不要買超過兩檔。</li><li>用「買多少」先算好停損和股數。說不出為什麼選它，就拿 <button class="link" data-s="${us ? 'VOO' : '0050.TW'}">${us ? 'VOO' : '0050'}</button> 這類大盤 ETF 當替代方案。</li></ol></div>`;
  const run = async c => {
    $('#res').innerHTML = '<p class="mut">正在篩選並計算走勢，第一次約需十幾秒…</p>';
    try {
      const r = await api(`/api/screen?m=${m}&style=${style}` + (style === 'custom' ? '&' + new URLSearchParams(c) : '')); if (!ok()) return;
      load.set('inds' + m, r.inds); const sel = $('#cf select'); if (sel && sel.options.length < 2) for (const x of r.inds) sel.add(new Option(x, x));
      $('#res').innerHTML = !r.rows.length ? '<p>沒有股票符合，放寬一兩個條件再試。</p>' : `<p class="mut">${us ? '美股市值前 ' : ''}${r.total} 檔中有 ${r.passed} 檔符合且日成交超過 5 千萬${us ? '美元' : ''}，以下是成交最熱絡的 ${r.analyzed} 檔，按走勢分數排序。${r.actual ? '成長欄是最近一季實際獲利年增，不是分析師預估。' : ''}</p>` + table(['股票', '走勢分數', '股價', '漲跌', '近 60 日', G, '本益比', '殖利率', '淨值比', '波動'].map(h => h === G && r.actual ? '獲利年增' : h), r.rows.map(x => [`${stockBtn(x)}<br><small>${esc(x.ind || '')}</small>`, `<b>${x.score}</b> ${tag(x.score)}`, fmt(x.close), pct(x.pct), pct(x.ret60, 1), pct(x.yoy, 0), fmt(x.pe, 1), x.dy == null ? '–' : x.dy.toFixed(1) + '%', fmt(x.pb, 1), x.vol.toFixed(0) + '%']));
    } catch (e) { if (ok()) $('#res').innerHTML = `<p class="err">${esc(e.message)}</p>`; }
  };
  if (style !== 'custom') return run();
  $('#cf').onsubmit = e => { e.preventDefault(); const c = Object.fromEntries([...new FormData(e.target)].filter(([, v]) => v !== '')); load.set('cond' + m, c); run(c); };
  if (Object.keys(c).length) run(c); else { $('#res').innerHTML = '<p class="mut">填好條件後按「開始篩選」。</p>'; if (!load.get('inds' + m)) api(`/api/screen?m=${m}&style=value`).then(r => { load.set('inds' + m, r.inds); const s = $('#cf select'); if (s && ok() && s.options.length < 2) for (const x of r.inds) s.add(new Option(x, x)); }).catch(() => {}); }
}
