// 公開網站用：連接使用者自己的 AI。金鑰只留在瀏覽器，直接送到 AI 公司，不經過本站伺服器。
import { $, $$, esc, api } from '/util.mjs';
const post = (u, h, b) => [u, { method: 'POST', headers: { 'content-type': 'application/json', ...h }, body: JSON.stringify(b) }];
const G = 'https://generativelanguage.googleapis.com/v1beta/', C = 'https://api.anthropic.com/v1/', O = 'https://api.openai.com/v1/';
const cut = () => new Error('AI 的回答太長被切斷，請再試一次'), refuse = () => new Error('AI 拒絕回答這個內容');
const AI = {
  gemini: { name: 'Gemini', note: 'Google，有免費額度', site: 'https://gemini.google.com/app', keys: 'https://aistudio.google.com/apikey', pre: 'AIza… 或 AQ.…', best: ['gemini-3.8-flash', 'gemini-flash-latest'],
    how: '用 Google 帳號登入，按「建立 API 金鑰」再複製。免費額度的內容可能被 Google 用來改進產品，圖片請先遮住個人資料。',
    head: k => ({ 'x-goog-api-key': k }), list: G + 'models?pageSize=1000', ids: j => (j.models || []).filter(m => m.supportedGenerationMethods?.includes('generateContent')).map(m => m.name.replace('models/', '')).filter(x => /^gemini-/.test(x) && !/tts|image|audio|live|embed|robot|computer/.test(x)),
    req: (c, t, i, s) => post(`${G}models/${encodeURIComponent(c.model)}:generateContent`, { 'x-goog-api-key': c.key }, { contents: [{ role: 'user', parts: [...(i ? [{ inlineData: { mimeType: 'image/jpeg', data: i } }] : []), { text: t }] }], generationConfig: { responseMimeType: 'application/json', responseJsonSchema: s } }),
    read: j => { const c = j.candidates?.[0]; if (c?.finishReason === 'MAX_TOKENS') throw cut(); if (!c || (c.finishReason && c.finishReason !== 'STOP')) throw refuse(); return (c.content?.parts || []).filter(p => !p.thought).map(p => p.text || '').join(''); } },
  claude: { name: 'Claude', note: 'Anthropic，要儲值', site: 'https://claude.ai/new', keys: 'https://platform.claude.com/settings/keys', pre: 'sk-ant-…', best: ['claude-opus-5-6'],
    how: '在 Claude Console 儲值後建立金鑰。這和 claude.ai 的月費是分開計費的。',
    head: k => ({ 'x-api-key': k, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' }), list: C + 'models?limit=100', ids: j => (j.data || []).map(m => m.id),
    req: (c, t, i, s) => post(C + 'messages', AI.claude.head(c.key), { model: c.model, max_tokens: 16000, output_config: { format: { type: 'json_schema', schema: s } }, messages: [{ role: 'user', content: [...(i ? [{ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: i } }] : []), { type: 'text', text: t }] }] }),
    read: j => { if (j.stop_reason === 'max_tokens') throw cut(); if (j.stop_reason === 'refusal') throw refuse(); if (j.stop_reason !== 'end_turn') throw new Error('AI 沒有照格式回答，請再試一次'); return j.content.filter(b => b.type === 'text').at(-1)?.text; } },
  openai: { name: 'ChatGPT', note: 'OpenAI，要儲值', site: 'https://chatgpt.com/', keys: 'https://platform.openai.com/api-keys', pre: 'sk-…', best: ['gpt-6.2-sol'],
    how: '在 OpenAI 開發者平台儲值後建立金鑰。這和 ChatGPT 的月費是分開計費的。',
    head: k => ({ authorization: 'Bearer ' + k }), list: O + 'models', ids: j => (j.data || []).map(m => m.id).filter(x => /^gpt-([5-9]|\d\d)/.test(x) && !/audio|image|realtime|transcribe|tts|search|codex/.test(x)),
    req: (c, t, i, s) => post(O + 'responses', AI.openai.head(c.key), { model: c.model, store: false, input: [{ role: 'user', content: [...(i ? [{ type: 'input_image', image_url: 'data:image/jpeg;base64,' + i }] : []), { type: 'input_text', text: t }] }], text: { format: { type: 'json_schema', name: 'result', strict: true, schema: s } } }),
    read: j => { if (j.status === 'incomplete') throw cut(); const p = (j.output || []).filter(x => x.type === 'message').flatMap(x => x.content); if (p.some(x => x.type === 'refusal')) throw refuse(); return p.filter(x => x.type === 'output_text').map(x => x.text).join(''); } },
};
const K = 'myai', boxes = () => { try { return [sessionStorage, localStorage]; } catch { return []; } };
export function conf() { for (const b of boxes()) try { const c = JSON.parse(b.getItem(K)); if (Object.hasOwn(AI, c?.p) && c.key && c.model) return c; } catch {} return null; }
const forget = () => boxes().forEach(b => b.removeItem(K));
const save = (c, keep) => { forget(); (keep ? localStorage : sessionStorage).setItem(K, JSON.stringify(c)); };
async function send(p, [u, o]) {
  const n = AI[p].name; let r, j;
  try { r = await fetch(u, { ...o, signal: AbortSignal.timeout(180_000), referrerPolicy: 'no-referrer' }); j = await r.json(); }
  catch (e) { throw new Error(e.name === 'TimeoutError' ? 'AI 超過 3 分鐘沒有回應' : `連不到 ${n}，請檢查網路，或關掉擋廣告外掛再試`); }
  if (r.ok) return j;
  const m = String(j?.error?.message || ''), raw = m.slice(0, 160);
  if (r.status === 401 || /API.?key not valid|API_KEY_INVALID/i.test(JSON.stringify(j))) throw new Error(`${n} 說金鑰不正確，請重新複製貼上`);
  if (/credit balance|insufficient_quota|billing/i.test(JSON.stringify(j.error || ''))) throw new Error(`${n} 帳號的額度或餘額不足（${raw}）`);
  if (r.status === 429) throw new Error(`${n} 的額度用完，或請求太頻繁，請稍後再試`);
  if (r.status >= 500) throw new Error(`${n} 目前忙碌，請稍後再試`);
  throw new Error(`${n} 回應錯誤 ${r.status}：${raw}`);
}
export async function askAI(text, schema, image) {
  const c = conf(); if (!c) throw new Error('請先在上面連接你的 AI');
  const t = AI[c.p].read(await send(c.p, AI[c.p].req(c, text, image, schema))); let r;
  try { r = JSON.parse(t); } catch { throw new Error('AI 的回答讀不懂，請再試一次'); }
  if (!r || schema.required.some(k => !(k in r) || (schema.properties[k].type === 'array' && !Array.isArray(r[k])))) throw new Error('AI 的回答不完整，請再試一次');
  return r;
}
// 連接設定；getText 用來產生「複製去問」的內容
export function aiPanel(el, getText, image, change = () => {}) {
  let p = conf()?.p || 'gemini';
  const draw = () => {
    const c = conf(), a = AI[c?.p || p];
    el.innerHTML = c ? `<div class="card" style="margin-top:16px"><div class="row sp"><span>已連接你的 <b>${a.name}</b> <small>${esc(c.model)}</small></span><button class="btn sm" id="aioff">中斷連接</button></div></div>`
      : `<div class="card" style="margin-top:16px"><h2>連接你自己的 AI</h2><div class="row" id="aip">${Object.entries(AI).map(([k, x]) => `<button class="btn" data-p="${k}" aria-pressed="${k === p}">${x.name} <small>${x.note}</small></button>`).join('')}</div>
      <ol style="margin-top:14px"><li>打開 <a href="${a.keys}" target="_blank" rel="noopener noreferrer">${a.name} 的金鑰頁面</a>。${a.how}</li><li>把金鑰貼到下面，按「連接」。</li></ol>
      <form id="aif"><label class="f"><span>API 金鑰（${a.pre}）</span><input id="aik" type="password" autocomplete="off" spellcheck="false" required></label><label><input type="checkbox" id="aikeep" checked> 在這台裝置記住 <small>公用電腦請取消勾選</small></label><p style="margin-top:12px"><button class="btn main" id="aigo">連接</button></p></form><p class="err" id="aie" role="alert"></p>
      <small>金鑰只存在你的瀏覽器，直接送到 ${a.name}，不會經過本站伺服器。用量算在你的帳號。</small></div>`;
    el.insertAdjacentHTML('beforeend', `<details class="card" style="margin-top:16px"${c ? '' : ' open'}><summary><b>不用金鑰：複製去問你平常用的 AI</b></summary><p style="margin-top:10px">${image ? '按下後會複製問題並打開 AI。在那邊貼上，再附上你的圖片。' : '按下後會複製整理好的資料並打開 AI，在那邊貼上就好。免費帳號也能用。'}</p><div class="row">${Object.entries(AI).map(([k, x]) => `<button class="btn" data-h="${k}">複製並打開 ${x.name}</button>`).join('')}</div><p id="aih" role="status" style="margin-top:10px"></p></details>`);
    $$('[data-p]', el).forEach(b => b.onclick = () => { p = b.dataset.p; draw(); });
    $$('[data-h]', el).forEach(b => b.onclick = async () => {
      const s = $('#aih', el), x = AI[b.dataset.h]; s.textContent = '正在整理資料…';
      try {
        const t = await getText() + '\n\n請直接用文字條列回答，不要輸出程式碼或 JSON。', link = `<a href="${x.site}" target="_blank" rel="noopener noreferrer">打開 ${x.name}</a>`;
        try { await navigator.clipboard.writeText(t); s.innerHTML = `已複製。沒有自動跳轉的話，請按這裡${link}，再貼上。`; open(x.site, '_blank', 'noopener'); }
        catch { s.innerHTML = `瀏覽器不讓網頁自動複製，請手動全選複製下面的文字，再${link}。<textarea readonly rows="6" style="width:100%"></textarea>`; const ta = $('textarea', s); ta.value = t; ta.select(); }
      } catch (e) { s.textContent = e.message; }
    });
    if (c) return $('#aioff', el).onclick = () => { forget(); draw(); change(); };
    $('#aif', el).onsubmit = async e => {
      e.preventDefault(); const key = $('#aik', el).value.trim(), keep = $('#aikeep', el).checked, go = $('#aigo', el), err = $('#aie', el), me = p; if (!key) return;
      if (/[^\x21-\x7e]/.test(key)) return err.textContent = '金鑰只會有英文、數字和符號，請重新複製';
      go.disabled = true; go.textContent = '連接中…'; err.textContent = '';
      try { const ids = AI[me].ids(await send(me, [AI[me].list, { headers: AI[me].head(key) }])), model = AI[me].best.find(x => ids.includes(x)) || ids[0]; if (!model) throw new Error('這把金鑰沒有可用的模型'); save({ p: me, key, model }, keep); if (el.isConnected) { draw(); change(); } }
      catch (x) { if (go.isConnected) { err.textContent = x.message; go.disabled = false; go.textContent = '連接'; } }
    };
  };
  draw();
}
export const prompt = sym => api('/api/prompt' + (sym ? '?symbol=' + encodeURIComponent(sym) : ''));
