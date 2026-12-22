import { boll, kd } from '/analysis.mjs';
import { $, fmt, pct, esc } from '/util.mjs';
export function drawChart(el, bars, a, n, opt = {}) {
  const BB = opt.boll && boll(a.I.c), KD = opt.kd && kd(bars);
  const W = Math.max(300, el.clientWidth), from = Math.max(0, bars.length - n), B = bars.slice(from), I = a.I, sl = k => I[k].slice(from), R = 58, w = W - R, st = w / B.length;
  const P = [22, 290], VO = [300, 350], RS = [378, 438], MA = [466, 526], H = 546, col = { ma20: '--s1', ma60: '--s2', ma200: '--s3' }, lab = opt.day === false ? { ma20: '20 均', ma60: '60 均', ma200: '200 均' } : { ma20: '月線', ma60: '季線', ma200: '年線' };
  const bu = BB && BB.up.slice(from), bl = BB && BB.lo.slice(from);
  const vals = [...B.flatMap(b => [b.h, b.l]), ...['ma20', 'ma60', 'ma200'].flatMap(sl), ...(BB ? [...bu, ...bl] : [])].filter(v => v != null), lo = Math.min(...vals), hi = Math.max(...vals), sc = (l, h, [t, b]) => v => b - (b - t) * (v - l) / (h - l || 1);
  const y = sc(lo, hi, P), yv = sc(0, Math.max(...B.map(b => b.v), 1), VO), yr = sc(0, 100, RS), hs = sl('hist'), mm = Math.max(...hs.map(Math.abs), ...sl('macd').map(Math.abs), 1e-9), ym = sc(-mm, mm, MA), x = i => st * (i + .5);
  const line = (v, f, c) => `<path d="${v.map((q, i) => q == null ? '' : (i && v[i - 1] != null ? 'L' : 'M') + x(i).toFixed(1) + ' ' + f(q).toFixed(1)).join('')}" fill="none" stroke="var(${c})" stroke-width="2" stroke-linejoin="round"/>`;
  const txt = (X, Y, t, e = '') => `<text x="${X}" y="${Y}" font-size="12" fill="var(--ink2)" ${e}>${t}</text>`, hl = (Y, e = '') => `<line x1="0" x2="${w}" y1="${Y}" y2="${Y}" stroke="var(--line)" ${e}/>`;
  let g = '';
  for (let k = 0; k < 5; k++) { const v = lo + (hi - lo) * k / 4; g += hl(y(v)) + txt(w + 6, y(v) + 4, fmt(v)); }
  const bw = Math.max(1, Math.min(12, st * .65)), cc = b => b.c >= b.o ? 'var(--up)' : 'var(--down)';
  if (B.length > 300) g += line(B.map(b => b.c), y, '--ink');
  else B.forEach((b, i) => { const t = y(Math.max(b.o, b.c)), h = Math.max(1, Math.abs(y(b.o) - y(b.c))), up = b.c >= b.o; g += `<line x1="${x(i)}" x2="${x(i)}" y1="${y(b.h)}" y2="${y(b.l)}" stroke="${cc(b)}"/><rect x="${x(i) - bw / 2}" y="${t}" width="${bw}" height="${h}" stroke="${cc(b)}" fill="${up && bw > 3 ? 'var(--card)' : cc(b)}"/>`; });
  if (BB) g += [bu, bl].map(v => line(v, y, '--ink2').replace('stroke-width="2"', 'stroke-width="1" stroke-dasharray="2 3"')).join('');
  for (const k in col) g += line(sl(k), y, col[k]);
  for (const [k, t] of [['resistance', '壓力'], ['support', '支撐']]) { const v = a.lv?.[k]; if (v && v >= lo && v <= hi) g += `<line x1="0" x2="${w}" y1="${y(v)}" y2="${y(v)}" stroke="var(--ink2)" stroke-dasharray="5 4"/>` + txt(4, y(v) + (k === 'support' ? 15 : -5), `${t} ${fmt(v)}`, 'stroke="var(--card)" stroke-width="4" paint-order="stroke"'); }
  B.forEach((b, i) => { g += `<rect x="${x(i) - bw / 2}" y="${yv(b.v)}" width="${bw}" height="${VO[1] - yv(b.v)}" fill="${cc(b)}" opacity=".55"/><rect x="${x(i) - bw / 2}" y="${Math.min(ym(0), ym(hs[i]))}" width="${bw}" height="${Math.abs(ym(0) - ym(hs[i]))}" fill="var(--${hs[i] >= 0 ? 'up' : 'down'})" opacity=".55"/>`; });
  g += txt(w + 6, 330, '成交量') + txt(0, RS[0] - 8, KD ? 'KD（藍 K、橘 D；80 以上過熱、20 以下超賣）' : 'RSI（70 以上過熱、30 以下超賣）') + (KD ? [20, 80] : [30, 70]).map(v => hl(yr(v), 'stroke-dasharray="3 3"') + txt(w + 6, yr(v) + 4, v)).join('') + (KD ? line(KD.k.slice(from), yr, '--s1') + line(KD.d.slice(from), yr, '--s2') : line(sl('rsi'), yr, '--s1'));
  g += txt(0, MA[0] - 8, `MACD（柱狀體在零軸上＝動能轉強）`) + hl(ym(0)) + line(sl('macd'), ym, '--s1') + line(sl('sig'), ym, '--s2');
  const tk = Math.max(2, Math.floor(w / 130)); for (let k = 0; k < tk; k++) { const i = Math.round((B.length - 1) * (k + .5) / tk); g += txt(x(i), H - 2, B[i].d.slice(2).replaceAll('-', '/'), 'text-anchor="middle"'); }
  el.innerHTML = `<div class="row" style="font-size:13px">${Object.keys(col).map(k => `<span><i style="display:inline-block;width:14px;height:3px;vertical-align:middle;background:var(${col[k]})"></i> ${lab[k]} ${fmt(sl(k).at(-1))}</span>`).join('')}<span class="mut">紅漲綠跌</span>${B.length > 300 ? '<span><i style="display:inline-block;width:14px;height:3px;vertical-align:middle;background:var(--ink)"></i> 收盤價</span>' : ''}</div><svg viewBox="0 0 ${W} ${H}" height="${H}" role="img" aria-label="股價走勢圖，下方有數據表">${g}<line id="cx" y1="${P[0]}" y2="${MA[1]}" stroke="var(--ink2)" visibility="hidden"/></svg><div id="tip" hidden></div>`;
  const svg = $('svg', el), cx = $('#cx', el), tip = $('#tip', el);
  svg.onpointermove = e => {
    const r = svg.getBoundingClientRect(), i = Math.max(0, Math.min(B.length - 1, Math.floor((e.clientX - r.left) * W / r.width / st))), b = B[i], p = from + i ? bars[from + i - 1].c : null;
    cx.setAttribute('x1', x(i)); cx.setAttribute('x2', x(i)); cx.setAttribute('visibility', 'visible'); tip.hidden = false;
    tip.innerHTML = `<b>${b.d}</b><br>收 ${fmt(b.c)} ${p ? pct(100 * (b.c / p - 1)) : ''}<br>開 ${fmt(b.o)}　高 ${fmt(b.h)}　低 ${fmt(b.l)}<br>量 ${fmt(b.v, 0)}<br>${KD ? `K ${fmt(KD.k[from + i], 0)}　D ${fmt(KD.d[from + i], 0)}` : `RSI ${fmt(sl('rsi')[i], 0)}`}`;
    tip.style.top = '50px'; tip.style.left = (x(i) > w / 2 ? Math.max(0, x(i) - tip.offsetWidth - 12) : x(i) + 12) + 'px';
  };
  svg.onpointerleave = () => { tip.hidden = true; cx.setAttribute('visibility', 'hidden'); };
}

// 多檔比較：起點＝0%，同一條軸
export function lines(el, dates, series) {
  const W = Math.max(300, el.clientWidth), H = 340, R = 90, w = W - R, all = series.flatMap(s => s.v).filter(v => v != null), lo = Math.min(0, ...all), hi = Math.max(0, ...all), y = v => 310 - 295 * (v - lo) / (hi - lo || 1), x = i => w * i / (dates.length - 1 || 1);
  const raw = (hi - lo) / 5 || 1, p = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 5, 10].map(k => k * p).find(k => k >= raw); let g = '';
  for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) g += `<line x1="0" x2="${w}" y1="${y(v)}" y2="${y(v)}" stroke="var(--${Math.abs(v) < 1e-9 ? 'ink2' : 'line'})"/><text x="0" y="${y(v) - 4}" font-size="12" fill="var(--ink2)">${fmt(Math.round(v) || 0, 0)}%</text>`;
  series.forEach(s => { let on = false; g += `<path d="${s.v.map((v, i) => { if (v == null) return ''; const t = (on ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v).toFixed(1); on = true; return t; }).join('')}" fill="none" stroke="var(${s.color})" stroke-width="2" stroke-linejoin="round"/>`; });
  let prev = -99; [...series].sort((a, b) => y(a.v.at(-1)) - y(b.v.at(-1))).forEach(s => { const Y = prev = Math.max(prev + 15, y(s.v.at(-1)) + 4); g += `<text x="${w + 6}" y="${Y}" font-size="12" fill="var(--ink)">${esc(s.code)}</text>`; });
  [.1, .5, .9].forEach(k => { const i = Math.round((dates.length - 1) * k); g += `<text x="${x(i)}" y="${H - 6}" font-size="12" text-anchor="middle" fill="var(--ink2)">${dates[i].slice(2).replaceAll('-', '/')}</text>`; });
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" height="${H}" role="img" aria-label="報酬率比較圖，下方有數據表">${g}<line id="cx" y1="10" y2="310" stroke="var(--ink2)" visibility="hidden"/></svg><div id="tip" hidden></div>`;
  const svg = $('svg', el), cx = $('#cx', el), tip = $('#tip', el);
  svg.onpointermove = e => { const r = svg.getBoundingClientRect(), i = Math.max(0, Math.min(dates.length - 1, Math.round((e.clientX - r.left) * W / r.width / w * (dates.length - 1)))); cx.setAttribute('x1', x(i)); cx.setAttribute('x2', x(i)); cx.setAttribute('visibility', 'visible'); tip.hidden = false; tip.innerHTML = `<b>${dates[i]}</b>` + series.map(s => `<br><i style="display:inline-block;width:10px;height:3px;vertical-align:middle;background:var(${s.color})"></i> ${esc(s.name)} ${pct(s.v[i], 1)}`).join(''); tip.style.top = '20px'; tip.style.left = (x(i) > w / 2 ? Math.max(0, x(i) - tip.offsetWidth - 12) : x(i) + 12) + 'px'; };
  svg.onpointerleave = () => { tip.hidden = true; cx.setAttribute('visibility', 'hidden'); };
}
