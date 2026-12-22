import { analyze, backtest, indicators, group, patterns, risk, strategies, dca } from '/analysis.mjs';
import { PUBLIC, $, $$, main, esc, fmt, pct, tag, api, load, table, money, isTW, cost, day } from '/util.mjs';
import { conf, askAI, aiPanel, prompt } from '/ai.mjs';
import { drawChart } from '/chart.mjs';
export let redraw = null;
let tab = 'chart';
const per = (x, d = 1) => x == null ? '–' : x.toFixed(d) + '%', mark = v => v == null ? '–' : v ? '✓' : '✕';
export async function stock(sym, ok) {
  sym ||= load.get('last', '2330.TW'); main.innerHTML = '<p class="mut">正在抓五年股價並計算…</p>';
  const d = await api('/api/stock?symbol=' + encodeURIComponent(sym)); if (!ok()) return; load.set('last', sym);
  const { bars } = d, b = bars.at(-1), a = analyze(bars, d.bench), s = a.s, i = d.info, tradable = !/^\^|=X$/.test(d.symbol), watch = () => load.get('watch', []);
  const tabs = [['chart', '走勢'], ...(tradable ? [['co', '公司'], ['chip', isTW(d.symbol) ? '籌碼新聞' : '新聞']] : []), ['test', '回測'], ...(tradable ? [['size', '買多少'], ['ai', 'AI 總評']] : [])]; if (!tabs.some(t => t[0] === tab)) tab = 'chart';
  main.innerHTML = `<div class="row sp"><div><h1>${esc(d.name)} <small>${esc(d.symbol)}${i?.ind ? '・' + esc(i.ind) : ''}</small></h1><div class="row num"><span class="big">${fmt(b.c)}</span><span>${bars.length > 1 ? pct(100 * (b.c / bars.at(-2).c - 1)) : ''}</span>${s ? `<b>${s.total} 分 ${tag(s.total)}</b>` : ''}<small>${esc(d.currency)}・${b.d}</small></div></div>${tradable ? '<div class="row"><button class="btn" id="cmp">加入比較</button><button class="btn" id="star"></button></div>' : ''}</div>
  <div class="tabs" role="tablist">${tabs.map(([k, t]) => `<button role="tab" data-t="${k}">${t}</button>`).join('')}</div><div id="pane"></div>`;
  let det; const detail = () => det ??= api('/api/detail?symbol=' + encodeURIComponent(d.symbol)).catch(e => { det = null; throw e; });
  const P = { chart: paneChart, co: paneCo, chip: paneChip, test: paneTest, size: paneSize, ai: paneAi };
  const show = async k => {
    tab = k; redraw = null; $$('[data-t]').forEach(x => x.setAttribute('aria-selected', x.dataset.t === k)); const el = $('#pane'), live = () => ok() && tab === k;
    try { await P[k](el, live); } catch (e) { if (live()) el.innerHTML = `<div class="card err">${esc(e.message)}</div>`; }
  };
  $$('[data-t]').forEach(x => x.onclick = () => show(x.dataset.t));
  if (tradable) {
    const st = $('#star'), paint = () => st.textContent = watch().includes(d.symbol) ? '★ 已在觀察清單' : '☆ 加入觀察清單'; paint();
    st.onclick = () => { const w = watch(); load.set('watch', w.includes(d.symbol) ? w.filter(x => x !== d.symbol) : [...w, d.symbol].slice(-20)); paint(); };
    $('#cmp').onclick = () => { const l = load.get('cmp', []).filter(x => x !== d.symbol); load.set('cmp', [...l, d.symbol].slice(-4)); location.hash = '#compare'; };
  }
  show(tab);

  function paneChart(el) {
    const pt = patterns(bars, a.I), r = risk(bars, d.bench), opt = load.get('opt', {});
    el.innerHTML = `<div class="grid side"><div><div class="card"><div class="row" style="margin-bottom:10px">${[['60', '3 個月'], ['120', '6 個月'], ['245', '1 年'], ['735', '3 年'], ['w', '週 K'], ['m', '月 K']].map(([n, t]) => `<button class="btn sm" data-n="${n}">${t}</button>`).join('')}<button class="btn sm" data-o="boll">布林通道</button><button class="btn sm" data-o="kd">KD</button></div><div id="chart"></div>
      <details><summary>近 20 日數據表</summary>${table(['日期', '開', '高', '低', '收', '量'], bars.slice(-20).reverse().map(x => [x.d, fmt(x.o), fmt(x.h), fmt(x.l), fmt(x.c), fmt(x.v, 0)]))}</details></div>
      <div class="card" style="margin-top:16px"><h2>近五天出現的訊號</h2>${pt.length ? pt.map(x => `<div class="item"><span class="${x.dir > 0 ? 'up' : x.dir < 0 ? 'down' : ''}">${x.dir > 0 ? '▲' : x.dir < 0 ? '▼' : '●'}</span><span>${x.name}</span><span class="mut num">${x.d.slice(5).replace('-', '/')}</span><small>${x.why}</small></div>`).join('') : '<p>沒有明顯的 K 線或均線訊號。</p>'}<small>型態只描述已經發生的事，單獨使用的準確度不高。</small></div></div>
      <div><div class="card"><h2>走勢分數</h2>${s ? `<p class="mut">${s.total} / 100。70 以上偏多，45 以下偏空。</p>${s.items.map(x => `<div class="item"><span aria-label="${x.pts === x.max ? '達標' : x.pts ? '部分' : '沒過'}">${x.pts === x.max ? '✓' : x.pts ? '△' : '✕'}</span><span>${x.name}</span><span class="num mut">${x.pts}/${x.max}</span><small>${x.why}</small></div>`).join('')}` : '<p>上市不滿 200 個交易日，資料不足以評分。</p>'}</div>
      <div class="card" style="margin-top:16px"><h2>風險體檢</h2><p>一年內最高 ${fmt(r.hi)}、最低 ${fmt(r.lo)}，現在位於區間的 ${r.pos.toFixed(0)}%。</p><div class="meter flat"><i style="left:${r.pos}%"></i></div><table>${[['一年內最慘從高點跌', pct(r.dd1, 0)], ['五年內最慘從高點跌', pct(r.dd5, 0)], [`一年內單日最大跌幅${r.worst.d ? `（${r.worst.d.slice(5).replace('-', '/')}）` : ''}`, pct(r.worst.r, 1)], ['大盤動 1%，它約動', r.beta == null ? '–' : r.beta.toFixed(1) + '%']].map(([k, v]) => `<tr><td>${k}</td><td>${v}</td></tr>`).join('')}</table></div></div></div>`;
    let n = String(load.get('range', '120'));
    const draw = () => {
      $$('[data-n]').forEach(x => x.setAttribute('aria-pressed', x.dataset.n === n)); $$('[data-o]').forEach(x => x.setAttribute('aria-pressed', !!opt[x.dataset.o]));
      if (n === 'w' || n === 'm') { const g = group(bars, n); drawChart($('#chart'), g, { I: indicators(g) }, 300, { ...opt, day: false }); } else drawChart($('#chart'), bars, a, +n, opt);
    };
    $$('[data-n]').forEach(x => x.onclick = () => { n = x.dataset.n; load.set('range', n); draw(); }); $$('[data-o]').forEach(x => x.onclick = () => { opt[x.dataset.o] = !opt[x.dataset.o]; load.set('opt', opt); draw(); }); redraw = draw; draw();
  }

  async function paneCo(el, live) {
    el.innerHTML = '<p class="mut">正在抓財報…</p>'; const { fin: f } = await detail(); if (!live()) return;
    const tw = isTW(d.symbol), pe = tw && i ? i.pe : f?.pe, pb = tw && i ? i.pb : f?.pb, yr = new Date(Date.now() - 365 * 864e5).toISOString().slice(0, 10), paid = d.divs.filter(x => x.d > yr).reduce((p, x) => p + x.amt, 0), dy = (tw ? i?.dy : null) ?? f?.dy ?? (paid ? 100 * paid / b.c : null), bank = /金融|銀行|保險/.test(i?.ind || ''), hasF = f && (f.roe != null || f.net != null);
    const H = hasF ? [['股東報酬率 ROE', per(f.roe), f.roe == null ? null : f.roe >= 15, '15% 以上算優秀：每 100 元股東資金一年賺多少'], ['淨利率', per(f.net), f.net == null ? null : f.net >= 10, '10% 以上：賣 100 元真正留下多少'], ['負債權益比', per(f.debt, 0), bank || f.debt == null ? null : f.debt <= 100, bank ? '金融業本來就高，不適用' : '100% 以下：借的錢沒有超過自有資金'], ['最近一季營收年增', per(f.rev), f.rev == null ? null : f.rev > 0, '大於 0：生意有在變大'], ['最近一季獲利年增', per(f.eps), f.eps == null ? null : f.eps > 0, '大於 0：賺的錢有變多'], ['自由現金流', money(f.fcf), bank || f.fcf == null ? null : f.fcf > 0, bank ? '金融業不適用' : '大於 0：扣掉投資後還有現金進來']] : [], okN = H.filter(h => h[2]).length, all = H.filter(h => h[2] != null).length;
    const up = f?.target ? 100 * (f.target / b.c - 1) : null, by = {}; for (const x of d.divs) (by[x.d.slice(0, 4)] ??= []).push(x.amt);
    el.innerHTML = `<div class="grid g2"><div class="card"><h2>公司體質</h2>${H.length ? `<p>${all} 項中有 ${okN} 項過關。</p>${H.map(([k, v, g, w]) => `<div class="item"><span>${mark(g)}</span><span>${k}</span><b class="num">${v}</b><small>${w}</small></div>`).join('')}` : `<p>${i?.etf || /^00/.test(d.symbol) ? 'ETF 是一籃子股票，沒有單一公司的財報。' : '財報資料暫時抓不到。'}</p>`}</div>
    <div><div class="card"><h2>現在貴不貴</h2><table>${[['本益比', pe == null ? '–（虧損或無資料）' : fmt(pe, 1)], ['預估本益比', fmt(f?.fpe, 1)], ['股價淨值比', fmt(pb, 2)], ['殖利率', per(dy, 2)], ['市值', money(f?.cap, d.currency)], ...(i?.yoy != null && tw ? [[`${+i.revMonth.slice(-2)} 月營收年增`, pct(i.yoy, 1)], ['今年累計營收年增', pct(i.cum, 1)]] : []), ...(f?.earn ? [[`下次財報日（${f.earnNote || '預估'}）`, f.earn]] : [])].map(([k, v]) => `<tr><td>${k}</td><td>${v}</td></tr>`).join('')}</table>${up != null ? `<p style="margin-top:12px">${f.analysts ? f.analysts + ' 位' : ''}分析師平均目標價 ${fmt(f.target)}，比現價${up >= 0 ? '高' : '低'} ${Math.abs(up).toFixed(0)}%。</p>${f.low && f.high ? `<p>最低 ${fmt(f.low)}${f.median ? `，中位數 ${fmt(f.median)}` : ''}，最高 ${fmt(f.high)}。</p>` : ''}<small>分析師整體習慣偏樂觀，當參考就好。${f.targetSrc ? `來源：${esc(f.targetSrc)}${f.targetDate ? '，' + esc(f.targetDate) : ''}。` : ''}</small>` : i?.etf || /^00/.test(d.symbol) ? '' : '<p style="margin-top:12px">查不到分析師目標價，可能沒有分析師追蹤這檔。</p>'}</div>
    <div class="card" style="margin-top:16px"><h2>歷年股息</h2>${d.divs.length ? table(['年度', '次數', '每股合計'], Object.entries(by).reverse().map(([y, x]) => [y, x.length, fmt(x.reduce((p, q) => p + q, 0), 2) + ' ' + esc(d.currency)])) + `<small>近五年，依除息日計算，頭尾年度可能不完整。最近一次除息 ${d.divs.at(-1).d}。</small>` : '<p>近五年沒有配息紀錄。</p>'}</div></div></div>`;
  }

  async function paneChip(el, live) {
    el.innerHTML = '<p class="mut">正在抓籌碼與新聞…</p>'; const { insti: t, margin: g, news } = await detail(); if (!live()) return; const tw = isTW(d.symbol), lot = x => fmt(x / 1000, 0) + ' 張';
    el.innerHTML = `<div class="grid ${tw ? 'g2' : ''}">${tw ? `<div><div class="card"><h2>三大法人</h2>${t ? `${[['外資', t.foreign, '國外大型機構，影響力最大'], ['投信', t.trust, '國內基金公司，常連續買賣同一檔'], ['自營商', t.dealer, '券商自己操作，多半短線或避險']].map(([k, x, w]) => `<div class="item"><span></span><span>${k}</span><b class="num ${x > 0 ? 'up' : x < 0 ? 'down' : ''}">${x > 0 ? '買超' : x < 0 ? '賣超' : ''} ${lot(Math.abs(x))}</b><small>${w}</small></div>`).join('')}<small>${day(t.date)} 單日</small>` : '<p>沒有這檔的法人資料。</p>'}</div>
    <div class="card" style="margin-top:16px"><h2>融資融券</h2>${g?.long != null ? `${table(['', '餘額（張）', '比前一日'], [['融資（借錢買）', fmt(g.long, 0), pct(g.longPrev ? 100 * (g.long / g.longPrev - 1) : null, 1)], ['融券（借股票賣）', fmt(g.short, 0), pct(g.shortPrev ? 100 * (g.short / g.shortPrev - 1) : null, 1)]])}<p style="margin-top:10px">${g.long > g.longPrev && b.c < bars.at(-6).c ? '股價下跌但融資增加：散戶借錢接刀，若續跌容易引發斷頭賣壓。' : g.long < g.longPrev && b.c > bars.at(-6).c ? '股價上漲但融資減少：籌碼較穩。' : '融資與股價沒有明顯背離。'}</p><small>${day(g.date)} 資料，股價比較近五日</small>` : '<p>沒有融資融券資料。</p>'}</div></div>` : ''}
    <div class="card"><h2>最近新聞</h2>${news?.length ? news.map(n => `<div class="news"><a href="${esc(n.link)}" target="_blank" rel="noopener noreferrer">${esc(n.title)}</a><br><small>${esc(n.src)}・${new Date(n.at).toLocaleDateString('zh-TW', { month: 'numeric', day: 'numeric' })}</small></div>`).join('') : '<p>近兩週沒有找到相關新聞。</p>'}<small>來自 Google 新聞的關鍵字搜尋，可能混入不相關的文章。</small></div></div>`;
  }

  function paneTest(el) {
    const bt = s && backtest(a.I, a.bm), st = strategies(a.I, a.bm, cost(d.symbol)), hot = bt?.rows[0], base = bt?.rows[3];
    const say = !bt || !base.n ? '' : hot.n < 40 ? '「偏多」的樣本太少，無法判斷。' : hot.avg > base.avg + .5 ? `「偏多」之後平均比隨便一天買多 ${(hot.avg - base.avg).toFixed(1)} 個百分點，過去有參考價值。` : hot.avg < base.avg - .5 ? `「偏多」之後反而比隨便一天買少 ${(base.avg - hot.avg).toFixed(1)} 個百分點，這檔不適合靠分數追。` : '「偏多」之後和隨便一天買差不多，分數在這檔幫助不大。';
    const best = st && [...st].sort((x, y) => y.ret - x.ret)[0];
    el.innerHTML = !bt ? '<div class="card"><p>上市不滿 200 個交易日，無法回測。</p></div>' : `<div class="grid g2"><div class="card"><h2>分數過去準不準</h2><p>${say}</p>${table(['當天分數', '天數', `${bt.h} 個交易日後平均`, '上漲機率'], bt.rows.map(x => [x.name, x.n, pct(x.avg, 1), per(x.win, 0)]))}<small>近五年，未扣成本與股息。相鄰日期高度重疊，獨立樣本比天數少很多。</small></div>
    <div class="card"><h2>照規則買賣會怎樣</h2>${st ? `<p>${best === st[0] ? '過去這段時間，一直抱著的報酬最高，進進出出沒有比較好。' : `過去這段時間，「${best.name}」報酬最高。`}</p>${table(['做法', '總報酬', '最慘跌幅', '買賣次數', '持有時間'], st.map(x => [x.name, pct(x.ret, 0), pct(x.dd, 0), x.trades, per(x.inPct, 0)]))}<small>${bars[200].d} 起。收盤出訊號、隔天收盤成交${isTW(d.symbol) ? '，已扣手續費與證交稅' : '，未計美股券商手續費'}，未含股息。</small>` : '<p>資料不足。</p>'}</div></div>
    ${tradable ? `<div class="card" style="margin-top:16px"><h2>如果每個月定期定額</h2><div class="form"><label class="f"><span>每月投入（${esc(d.currency)}）</span><input id="da" type="number" min="1" value="${esc(load.get('dca' + d.currency, d.currency === 'TWD' ? 5000 : 200))}"></label></div><div id="dr"></div></div>` : ''}`;
    if (!tradable) return;
    const calc = () => { const v = +$('#da').value; if (!(v > 0)) return $('#dr').innerHTML = '<p class="err">請填大於 0 的金額。</p>'; load.set('dca' + d.currency, v); const Y = [1, 3, 5].filter(y => y === 1 || bars.length > y * 235), bb = d.bench?.map(x => ({ d: x.d, c: x.c }));
      $('#dr').innerHTML = table(['期間', '投入', '現在價值', '報酬', `同期${esc(d.benchName)}`], Y.map(y => { const r = dca(bars, d.divs, v, y), q = bb && dca(bb, [], v, y); return [`${y} 年`, fmt(r.paid, 0), fmt(r.value, 0), pct(r.ret, 1), q ? pct(q.ret, 1) : '–']; })) + '<small>每月第一個交易日買進，個股股息再投入；大盤指數不含股息，所以會略為低估。未扣手續費與股息稅。</small>'; };
    $('#da').oninput = calc; calc();
  }

  function paneSize(el) {
    const ck = 'cap' + d.currency;
    el.innerHTML = `<div class="card" style="margin-top:16px;max-width:560px"><h2>買多少</h2><p class="mut">先決定最多願意賠多少，再反推股數。</p><label class="f"><span>可投資總資金（${esc(d.currency)}）</span><input id="cap" type="number" min="0" value="${esc(load.get(ck, d.currency === 'TWD' ? 100000 : 3000))}"></label><label class="f"><span>這筆最多賠總資金的幾 %</span><input id="risk" type="number" min="0.1" max="100" step="0.5" value="${esc(load.get('risk', 2))}"></label><label class="f"><span>停損價（預設為現價減兩倍日均波動）</span><input id="stop" type="number" min="0" step="any" value="${a.atr ? Math.max(0, b.c - 2 * a.atr).toFixed(2) : ''}"></label><div id="size"></div></div>`;
    const size = () => {
      const c = +$('#cap').value, r = +$('#risk').value, p = +$('#stop').value; load.set(ck, c); load.set('risk', r);
      if (!(c > 0 && r > 0 && r <= 100 && p > 0 && p < b.c)) return $('#size').innerHTML = '<p class="err">請填正數，停損價要低於現價。</p>';
      const q = Math.min(Math.floor(c * r / 100 / (b.c - p)), Math.floor(c / b.c)), k = cost(d.symbol), fee = q * b.c * k[0] + q * p * k[1];
      $('#size').innerHTML = q ? `<div class="big">${fmt(q, 0)} 股</div><p>約 ${fmt(q * b.c, 0)}，占資金 ${(100 * q * b.c / c).toFixed(0)}%。跌到停損約賠 ${fmt(q * (b.c - p) + fee, 0)}${fee ? '（含手續費與稅）' : ''}。</p><small>${isTW(d.symbol) ? (q < 1000 ? '不到 1 張，要用零股買。' : `等於 ${Math.floor(q / 1000)} 張又 ${q % 1000} 股。`) : '有些券商可以買不到 1 股的碎股。'}跳空時實際虧損可能更大。</small>` : '<p>照這個條件連 1 股都買不起，或風險太高。</p>';
    };
    ['cap', 'risk', 'stop'].forEach(k => $('#' + k).oninput = size); size();
  }

  function paneAi(el, live) {
    el.innerHTML = `${PUBLIC ? '<div id="myai"></div>' : ''}<div class="card" style="margin-top:16px"><h2>AI 總評</h2><p>把走勢、財報、籌碼、新聞標題一次交給${PUBLIC ? '你的 AI' : ' Claude'}，整理成正反兩面。會用到你的${PUBLIC ? '' : '訂閱'}額度，約需 30 秒。</p><button class="btn main" id="go">開始分析</button><div id="air"></div></div>`;
    if (PUBLIC) { const sync = () => { const g = $('#go'); if (g) g.disabled = !conf(); }; aiPanel($('#myai'), async () => (await prompt(d.symbol)).text, false, sync); sync(); }
    const mine = async () => { const { text, schema } = await prompt(d.symbol); return askAI(text, schema); };
    $('#go').onclick = async () => {
      $('#go').disabled = true; $('#air').innerHTML = '<p class="mut" style="margin-top:12px">分析中…</p>'; const li = x => `<ul>${x.map(t => `<li>${esc(t)}</li>`).join('')}</ul>`;
      try { const r = await (PUBLIC ? mine() : api('/api/ai', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ symbol: d.symbol }) })); if (live() && $('#air')) { $('#go').remove(); $('#air').innerHTML = `<p style="font-size:18px">${esc(r.summary)}</p><div class="grid g2"><div><h2 class="up">▲ 支持的理由</h2>${li(r.bull)}</div><div><h2 class="down">▼ 反對的理由</h2>${li(r.bear)}</div></div><h2>接下來看什麼</h2>${li(r.watch)}<h2>適合誰</h2><p>${esc(r.fit)}</p><small>AI 可能看錯或漏掉重要資訊，下決定前請自己查證。</small>`; } }
      catch (e) { if (live() && $('#air')) { $('#go').disabled = false; $('#air').innerHTML = `<p class="err">${esc(e.message)}</p>`; } }
    };
  }
}
