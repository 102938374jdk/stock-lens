import { analyze, verdict } from '/analysis.mjs';
import { PUBLIC, $, main, esc, fmt, pct, tag, api, stockBtn } from '/util.mjs';
import { conf, askAI, aiPanel, prompt } from '/ai.mjs';
export async function image() {
  main.innerHTML = `<h1>放一張圖，幫你確認</h1><p class="mut" style="margin-top:8px">K 線截圖、券商 App 畫面、新聞、別人傳來的飆股訊息都可以。讀完會拿真實股價核對。</p>${PUBLIC ? '<div id="myai"></div>' : ''}<label class="drop" id="drop" style="margin-top:16px"><input class="vh" id="file" type="file" accept="image/png,image/jpeg,image/webp,image/gif"><b>點這裡選圖、拖進來，或按 Ctrl+V 貼上</b><br><small>${PUBLIC ? '圖片只會送到你連接的 AI' : '圖片會送到 Claude 判讀'}；請先遮住帳號和姓名</small></label><div id="out"></div>`;
  if (PUBLIC) aiPanel($('#myai'), async () => (await prompt()).text, true);
  const z = $('#drop'); $('#file').onchange = e => { read(e.target.files[0]); e.target.value = ''; };
  z.ondragover = e => { e.preventDefault(); z.classList.add('on'); }; z.ondragleave = () => z.classList.remove('on'); z.ondrop = e => { e.preventDefault(); z.classList.remove('on'); read(e.dataTransfer.files[0]); };
}
addEventListener('paste', e => { const f = [...e.clipboardData.files].find(f => f.type.startsWith('image/')); if (f && $('#drop')) { e.preventDefault(); read(f); } });
let reading = false;
async function read(f) {
  if (!f || reading) return; const out = $('#out'), live = () => out.isConnected; reading = true;
  try {
    if (PUBLIC && !conf()) throw new Error('請先在上面連接你的 AI，再放圖片');
    let bmp; try { bmp = await createImageBitmap(f); } catch { throw new Error('這個檔案打不開，請換 PNG 或 JPG'); }
    const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas'); c.width = Math.max(1, bmp.width * k); c.height = Math.max(1, bmp.height * k);
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(bmp, 0, 0, c.width, c.height); const url = c.toDataURL('image/jpeg', .9);
    out.innerHTML = `<div class="grid g2"><div class="card"><img class="prev" src="${url}" alt="你上傳的圖片"></div><div class="card" id="ans"><p class="mut">正在判讀圖片…</p></div></div><div id="real"></div>`;
    const ask = async () => { const { text, schema } = await prompt(); return askAI(text, schema, url.split(',')[1]); };
    const r = await (PUBLIC ? ask() : api('/api/vision', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ media: 'image/jpeg', data: url.split(',')[1] }) })); if (!live()) return;
    const T = { 偏多: 80, 中性: 50, 偏空: 0 }, li = a => `<ul>${a.map(t => `<li>${esc(t)}</li>`).join('')}</ul>`;
    $('#ans').innerHTML = `<h2>${esc(r.kind)}${r.trend in T ? '・圖上看起來' + tag(T[r.trend]) : ''}</h2><p>${esc(r.summary)}</p>${r.readable ? '' : '<p class="err">圖片不夠清楚，結果可能有誤。</p>'}<h2>看到什麼</h2>${li(r.observations)}<h2>要小心</h2>${li(r.cautions)}<small>週期：${esc(r.timeframe)}${r.support != null ? '・圖上支撐 ' + fmt(r.support) : ''}${r.resistance != null ? '・圖上壓力 ' + fmt(r.resistance) : ''}</small>`;
    const real = $('#real'); if (!r.stocks.length) return real.innerHTML = '<div class="card" style="margin-top:16px"><h2>和真實股價核對</h2><p>圖上認不出是哪一檔。在右上角搜尋，就能自己對照。</p></div>';
    real.innerHTML = '<div class="card" style="margin-top:16px"><p class="mut">正在拿真實股價核對…</p></div>';
    const rows = await Promise.all(r.stocks.slice(0, 8).map(async q => { try {
      let h = null; for (const t of [q.code, q.name]) if (t && !h) h = (await api('/api/search?q=' + encodeURIComponent(t))).find(x => x.code === t.toUpperCase() || x.name === t);
      if (!h) return { q }; const d = await api('/api/stock?symbol=' + encodeURIComponent(h.symbol)); return { q, d, a: analyze(d.bars, d.bench) };
    } catch { return { q }; } }));
    if (!live()) return; const one = rows.length === 1 && rows[0].d && rows[0], now = one && one.d.bars.at(-1).c, diff = one && r.last_price > 0 ? 100 * (now / r.last_price - 1) : null, v = one && one.a.s && verdict(one.a.s.total)[0];
    real.innerHTML = `<div class="card" style="margin-top:16px"><h2>和真實股價核對</h2>${v && r.trend in T ? `<p>${v === r.trend ? `一致：圖和最新數據都是「${v}」。` : `不一致：圖上看起來「${esc(r.trend)}」，最新數據算出來是「${v}」。`}${diff != null && Math.abs(diff) > 3 ? `圖上價格 ${fmt(r.last_price)} 和最新價 ${fmt(now)} 差 ${Math.abs(diff).toFixed(0)}%，這張圖可能是舊的，或價格讀錯。` : ''}</p>` : ''}<div class="scroll"><table><tr><th>股票</th><th>最新價</th><th>漲跌</th><th>分數</th><th>判斷</th></tr>${rows.map(({ q, d, a }) => d ? `<tr><td>${stockBtn({ symbol: d.symbol, name: d.name })}</td><td>${fmt(d.bars.at(-1).c)}</td><td>${pct(100 * (d.bars.at(-1).c / d.bars.at(-2)?.c - 1))}</td><td>${a.s?.total ?? '–'}</td><td>${tag(a.s?.total)}</td></tr>` : `<tr><td>${esc(q.name || q.code)}</td><td colspan="4">查不到這檔，請確認代號是否正確</td></tr>`).join('')}</table></div></div>`;
  } catch (e) { if (live()) { $('#real')?.replaceChildren(); ($('#ans') || out).innerHTML = `<p class="err">${esc(e.message)}</p>`; } } finally { reading = false; }
}

