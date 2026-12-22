// 分析引擎：伺服器與瀏覽器共用。輸入 bars=[{d,o,h,l,c,v}]（由舊到新）
export const sma = (a, n) => { let s = 0; return a.map((x, i) => { s += x; if (i >= n) s -= a[i - n]; return i >= n - 1 ? s / n : null; }); };
export const ema = (a, n) => { const k = 2 / (n + 1); let p; return a.map((x, i) => (p = i ? x * k + p * (1 - k) : x)); };
export function rsi(c, n = 14) {
  let g = 0, l = 0; const out = c.map(() => null);
  for (let i = 1; i < c.length; i++) {
    const d = c[i] - c[i - 1], u = Math.max(d, 0), w = Math.max(-d, 0);
    if (i <= n) { g += u / n; l += w / n; } else { g = (g * (n - 1) + u) / n; l = (l * (n - 1) + w) / n; }
    if (i >= n) out[i] = g + l === 0 ? 50 : 100 * g / (g + l);
  }
  return out;
}
export function indicators(bars) {
  const c = bars.map(b => b.c), e12 = ema(c, 12), e26 = ema(c, 26);
  const macd = c.map((_, i) => e12[i] - e26[i]), sig = ema(macd, 9);
  const tr = bars.map((b, i) => i ? Math.max(b.h - b.l, Math.abs(b.h - c[i - 1]), Math.abs(b.l - c[i - 1])) : b.h - b.l);
  const up = bars.map((b, i) => i && c[i] > c[i - 1] ? b.v : 0), dn = bars.map((b, i) => i && c[i] < c[i - 1] ? b.v : 0);
  const r = c.map((x, i) => i ? x / c[i - 1] - 1 : 0), m = sma(r, 60), m2 = sma(r.map(x => x * x), 60);
  return {
    c, ma20: sma(c, 20), ma60: sma(c, 60), ma200: sma(c, 200), rsi: rsi(c), macd, sig,
    hist: macd.map((x, i) => x - sig[i]), atr: sma(tr, 14), upV: sma(up, 20), dnV: sma(dn, 20),
    vol: m.map((x, i) => x == null ? null : Math.sqrt(Math.max(0, m2[i] - x * x) * 252) * 100),
  };
}
// 把大盤收盤價對齊到個股日期（缺日沿用前一日，不偷看未來）
export function align(bars, bench) {
  let j = -1; return bars.map(b => { while (j + 1 < bench.length && bench[j + 1].d <= b.d) j++; return j < 0 ? null : bench[j].c; });
}
const f1 = x => (x > 0 ? '+' : '') + x.toFixed(1) + '%';
// 滿分 100。每一項都有分數與白話理由；bm 為對齊後的大盤（沒有就用 0% 當比較基準）
export function scoreAt(I, i, bm) {
  if (i < 200) return null;
  const c = I.c[i], a = I.ma20[i], b = I.ma60[i], y = I.ma200[i], R = I.rsi[i], V = I.vol[i];
  const ret = 100 * (c / I.c[i - 60] - 1), bret = bm?.[i] && bm[i - 60] ? 100 * (bm[i] / bm[i - 60] - 1) : 0;
  const gap = 100 * (c / a - 1), vr = I.dnV[i] ? I.upV[i] / I.dnV[i] : (I.upV[i] ? 9 : 1);
  const items = [
    ['趨勢', '站上月線', 10, c > a ? 10 : 0, `股價在 20 日均線${c > a ? '上' : '下'}方（${f1(gap)}）`],
    ['趨勢', '月線高於季線', 10, a > b ? 10 : 0, a > b ? '短期均價高於中期，買盤願意追價' : '短期均價低於中期，近期買的人多半套牢'],
    ['趨勢', '季線往上', 10, b > I.ma60[i - 10] ? 10 : 0, `60 日均線近兩週${b > I.ma60[i - 10] ? '上升' : '沒有上升'}`],
    ['趨勢', '站上年線', 10, c > y ? 10 : 0, `股價在 200 日均線${c > y ? '上方，長期偏多' : '下方，長期偏弱'}`],
    ['動能', 'MACD 柱狀體', 10, I.hist[i] > 0 ? 10 : 0, I.hist[i] > 0 ? '短期動能正在加速' : '短期動能正在減弱'],
    ['動能', 'RSI 強弱', 10, R >= 50 && R <= 70 ? 10 : (R > 70 && R <= 80) || (R >= 40 && R < 50) ? 5 : 0, `RSI ${R.toFixed(0)}：${R > 80 ? '嚴重過熱' : R > 70 ? '偏熱，追高小心' : R >= 50 ? '強勢且未過熱' : R >= 40 ? '略弱' : R >= 30 ? '弱勢' : '超賣，可能反彈也可能續跌'}`],
    ['動能', '贏過大盤', 10, ret > bret ? 10 : 0, `近 60 日 ${f1(ret)}，同期大盤 ${f1(bret)}`],
    ['量能', '上漲日量較大', 15, vr >= 1.2 ? 15 : vr >= 0.9 ? 7 : 0, `近 20 日上漲日量是下跌日的 ${vr.toFixed(2)} 倍`],
    ['風險', '沒有離月線太遠', 8, Math.abs(gap) <= 8 ? 8 : Math.abs(gap) <= 15 ? 4 : 0, `乖離 ${f1(gap)}${gap > 8 ? '，容易拉回' : gap < -8 ? '，跌勢急' : '，在合理範圍'}`],
    ['風險', '波動度', 7, V < 35 ? 7 : V < 55 ? 3 : 0, `年化波動約 ${V.toFixed(0)}%${V >= 55 ? '，非常劇烈' : V >= 35 ? '，偏大' : '，相對平穩'}`],
  ].map(([group, name, max, pts, why]) => ({ group, name, max, pts, why }));
  return { total: items.reduce((s, x) => s + x.pts, 0), items, ret60: ret, bret60: bret, gap, rsi: R, vol: V };
}
export const verdict = s => s == null ? ['資料不足', 'flat'] : s >= 70 ? ['偏多', 'up'] : s >= 45 ? ['中性', 'flat'] : ['偏空', 'down'];
// 近 120 日轉折高低點中，離現價最近的壓力與支撐
export function levels(bars) {
  const b = bars.slice(-120), c = b.at(-1).c, hi = [], lo = [], w = 5;
  for (let i = w; i < b.length - w; i++) {
    const s = b.slice(i - w, i + w + 1);
    if (b[i].h === Math.max(...s.map(x => x.h))) hi.push(b[i].h);
    if (b[i].l === Math.min(...s.map(x => x.l))) lo.push(b[i].l);
  }
  const all = [...hi, ...lo], above = all.filter(x => x > c * 1.005), below = all.filter(x => x < c * 0.995);
  return { resistance: above.length ? Math.min(...above) : null, support: below.length ? Math.max(...below) : null };
}
// 這套分數過去在這檔股票上準不準：當天收盤算分，看之後 h 個交易日的報酬
export function backtest(I, bm, h = 20) {
  const g = { 偏多: [], 中性: [], 偏空: [] }, all = [];
  for (let i = 200; i + h < I.c.length; i++) {
    const r = 100 * (I.c[i + h] / I.c[i] - 1); g[verdict(scoreAt(I, i, bm).total)[0]].push(r); all.push(r);
  }
  const st = (name, a) => ({ name, n: a.length, avg: a.length ? a.reduce((x, y) => x + y, 0) / a.length : null, win: a.length ? 100 * a.filter(x => x > 0).length / a.length : null });
  return { h, rows: [...Object.entries(g).map(([k, a]) => st(k, a)), st('任何一天', all)] };
}
export function analyze(bars, bench) {
  const I = indicators(bars), bm = bench ? align(bars, bench) : null, i = bars.length - 1;
  return { I, bm, s: scoreAt(I, i, bm), lv: bars.length > 20 ? levels(bars) : {}, atr: I.atr[i] };
}
export function boll(c, n = 20, k = 2) {
  const m = sma(c, n), s = sma(c.map(x => x * x), n), sd = m.map((x, i) => x == null ? null : Math.sqrt(Math.max(0, s[i] - x * x)));
  return { up: m.map((x, i) => x == null ? null : x + k * sd[i]), lo: m.map((x, i) => x == null ? null : x - k * sd[i]) };
}
export function kd(bars, n = 9) {
  let K = 50, D = 50; const k = [], d = [];
  bars.forEach((b, i) => {
    if (i < n - 1) { k.push(null); d.push(null); return; }
    const w = bars.slice(i - n + 1, i + 1), h = Math.max(...w.map(x => x.h)), l = Math.min(...w.map(x => x.l)), r = h === l ? 50 : 100 * (b.c - l) / (h - l);
    K = K * 2 / 3 + r / 3; D = D * 2 / 3 + K / 3; k.push(K); d.push(D);
  });
  return { k, d };
}
export function group(bars, by) {
  const out = []; let key;
  for (const b of bars) {
    let k = b.d.slice(0, 7); if (by === 'w') { const t = new Date(b.d + 'T00:00Z'); t.setUTCDate(t.getUTCDate() - (t.getUTCDay() + 6) % 7); k = t.toISOString().slice(0, 10); }
    if (k !== key) { out.push({ ...b }); key = k; } else { const x = out.at(-1); x.d = b.d; x.h = Math.max(x.h, b.h); x.l = Math.min(x.l, b.l); x.c = b.c; x.v += b.v; }
  }
  return out;
}
// 近期 K 線與均線訊號。dir: 1 偏多、-1 偏空、0 中性
export function patterns(bars, I) {
  const n = bars.length - 1, out = [], add = (i, name, dir, why) => out.push({ d: bars[i].d, name, dir, why }); if (n < 61) return out;
  for (let i = n; i > n - 5; i--) {
    const b = bars[i], p = bars[i - 1], q = bars[i - 2], body = Math.abs(b.c - b.o), rng = b.h - b.l, avgV = bars.slice(i - 20, i).reduce((s, x) => s + x.v, 0) / 20, pb = Math.abs(p.c - p.o), at = I.atr[i];
    if (b.c > b.o && p.c < p.o && b.c > p.o && b.o < p.c && body > at * .5) add(i, '多頭吞噬', 1, '紅 K 完全包住前一天黑 K，買盤反攻');
    if (b.c < b.o && p.c > p.o && b.c < p.o && b.o > p.c && body > at * .5) add(i, '空頭吞噬', -1, '黑 K 完全包住前一天紅 K，賣壓轉強');
    if (rng > at * .6 && body < rng * .1) add(i, '十字線', 0, '開收幾乎同價，多空拉鋸，常見於轉折前');
    if (rng > at * .8 && body >= rng * .1 && Math.min(b.o, b.c) - b.l > body * 2 && b.h - Math.max(b.o, b.c) < body * .5 && b.c < I.ma20[i]) add(i, '錘子線', 1, '盤中殺低後拉回，低檔有人接');
    if (b.l > p.h) add(i, '向上跳空', 1, '今天最低價高於昨天最高價，買氣急'); if (b.h < p.l) add(i, '向下跳空', -1, '今天最高價低於昨天最低價，賣壓急');
    if (b.v > avgV * 2) add(i, '爆量', b.c >= p.c ? 1 : -1, `成交量是前 20 日平均的 ${(b.v / avgV).toFixed(1)} 倍，${b.c >= p.c ? '上漲' : '下跌'}有量`);
    if ([b, p, q].every(x => x.c > x.o) && b.c > p.c && p.c > q.c && body + pb > at) add(i, '紅三兵', 1, '連三天收紅且收盤一天比一天高');
    if ([b, p, q].every(x => x.c < x.o) && b.c < p.c && p.c < q.c && body + pb > at) add(i, '黑三兵', -1, '連三天收黑且收盤一天比一天低');
    const w = bars.slice(i - 60, i); if (b.c > Math.max(...w.map(x => x.h))) add(i, '突破 60 日新高', 1, '收盤越過近三個月最高價'); if (b.c < Math.min(...w.map(x => x.l))) add(i, '跌破 60 日新低', -1, '收盤跌破近三個月最低價');
    const g = I.ma20[i] - I.ma60[i], h = I.ma20[i - 1] - I.ma60[i - 1]; if (I.ma60[i - 1] != null) { if (g > 0 && h <= 0) add(i, '黃金交叉', 1, '月線由下往上穿過季線'); if (g < 0 && h >= 0) add(i, '死亡交叉', -1, '月線由上往下穿過季線'); }
  }
  return out;
}
export function maxDD(c) { let p = -Infinity, d = 0; for (const x of c) { p = Math.max(p, x); d = Math.min(d, x / p - 1); } return 100 * d; }
export function risk(bars, bench) {
  const c = bars.map(b => b.c), y = bars.slice(-245), hi = Math.max(...y.map(b => b.h)), lo = Math.min(...y.map(b => b.l)), last = c.at(-1); let worst = { r: 0 }, beta = null;
  for (let i = Math.max(1, bars.length - 245); i < bars.length; i++) { const r = 100 * (c[i] / c[i - 1] - 1); if (r < worst.r) worst = { r, d: bars[i].d }; }
  if (bench) {
    const m = new Map(bench.map(b => [b.d, b.c])), p = bars.slice(-250).filter(b => m.has(b.d)), a = [], q = [];
    for (let i = 1; i < p.length; i++) { a.push(p[i].c / p[i - 1].c - 1); q.push(m.get(p[i].d) / m.get(p[i - 1].d) - 1); }
    if (a.length > 100) { const A = a.reduce((x, z) => x + z) / a.length, B = q.reduce((x, z) => x + z) / q.length; let u = 0, v = 0; a.forEach((x, i) => { u += (x - A) * (q[i] - B); v += (q[i] - B) ** 2; }); beta = v ? u / v : null; }
  }
  return { hi, lo, pos: hi > lo ? 100 * (last - lo) / (hi - lo) : 50, dd1: maxDD(y.map(b => b.c)), dd5: maxDD(c), worst, beta };
}
// 策略回測：收盤出訊號、隔天收盤才成交；cost 為 [買, 賣] 成本比例
export function strategies(I, bm, cost) {
  const s0 = 200, N = I.c.length; if (N < s0 + 60) return null;
  const run = (name, sig) => {
    let held = 0, eq = 1, trades = 0, inDays = 0, want = sig(s0, 0) ? 1 : 0; const curve = [1];
    for (let i = s0 + 1; i < N; i++) {
      if (held) { eq *= I.c[i] / I.c[i - 1]; inDays++; }
      if (want !== held) { eq *= 1 - cost[want ? 0 : 1]; held = want; trades++; }
      want = sig(i, want) ? 1 : 0; curve.push(eq);
    }
    return { name, ret: 100 * (eq - 1), dd: maxDD(curve), trades, inPct: 100 * inDays / (N - s0 - 1) };
  };
  return [run('買進後一直抱著', () => true), run('月線高於季線才持有', i => I.ma20[i] > I.ma60[i]), run('站上年線才持有', i => I.c[i] > I.ma200[i]), run('分數 70 買、45 以下賣', (i, h) => { const t = scoreAt(I, i, bm).total; return h ? t >= 45 : t >= 70; })];
}
// 定期定額：每月第一個交易日買；股息在除息日依收盤價再投入
export function dca(bars, divs, amt, years) {
  const y = new Date(bars.at(-1).d); y.setFullYear(y.getFullYear() - years); const from = y.toISOString().slice(0, 10), D = new Map((divs || []).map(x => [x.d, x.amt])); let sh = 0, paid = 0, mon = '', first = null;
  for (const b of bars) { if (b.d < from) continue; first ??= b; if (sh && D.has(b.d)) sh += sh * D.get(b.d) / b.c; const m = b.d.slice(0, 7); if (m !== mon) { sh += amt / b.c; paid += amt; mon = m; } }
  return { paid, value: sh * bars.at(-1).c, ret: paid ? 100 * (sh * bars.at(-1).c / paid - 1) : 0, from: first?.d };
}
