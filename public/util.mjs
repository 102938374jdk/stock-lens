import { verdict } from '/analysis.mjs';
export const PUBLIC = 'public' in document.documentElement.dataset;
export const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], main = $('#main');
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`);
export const fmt = (x, d) => x == null ? '–' : x.toLocaleString('zh-TW', { minimumFractionDigits: 0, maximumFractionDigits: d ?? (Math.abs(x) < 100 ? 2 : 1) });
export const pct = (x, d = 2) => x == null ? '–' : `<span class="${x > 0 ? 'up' : x < 0 ? 'down' : ''}">${x > 0 ? '▲' : x < 0 ? '▼' : ''}${Math.abs(x).toFixed(d)}%</span>`;
export const tag = s => { const [t, c] = verdict(s); return `<span class="${c}">${c === 'up' ? '▲' : c === 'down' ? '▼' : '●'} ${t}</span>`; };
export const roc = d => d ? `${+d.slice(0, -4) + 1911}/${d.slice(-4, -2)}/${d.slice(-2)}` : '';
export const api = async (u, o) => { let r; try { r = await fetch(u, o); } catch { throw new Error(PUBLIC ? '連不到伺服器，請稍等一分鐘再試' : '連不到看板程式，請確認「啟動.bat」的視窗還開著'); } const j = await r.json(); if (!r.ok) throw new Error(j.error); return j; };
export const load = { get: (k, d) => { try { return JSON.parse(localStorage[k]) ?? d; } catch { return d; } }, set: (k, v) => localStorage[k] = JSON.stringify(v) };
export const spark = a => { const lo = Math.min(...a), hi = Math.max(...a), y = v => 37 - 34 * (v - lo) / (hi - lo || 1); return `<svg class="spark" viewBox="0 0 200 40" preserveAspectRatio="none" aria-hidden="true"><path d="M${a.map((v, i) => (200 * i / (a.length - 1)).toFixed(1) + ' ' + y(v).toFixed(1)).join('L')}" fill="none" stroke="var(--ink2)" stroke-width="1.5" vector-effect="non-scaling-stroke"/></svg>`; };
export const stockBtn = x => `<button class="link" data-s="${esc(x.symbol)}">${esc(x.name)}</button> <small>${esc(x.code || x.symbol)}</small>`;
export const money = (x, cur) => x == null ? '–' : (Math.abs(x) >= 1e12 ? fmt(x / 1e12, 2) + ' 兆' : Math.abs(x) >= 1e8 ? fmt(x / 1e8, 1) + ' 億' : fmt(x, 0)) + (cur ? ' ' + cur : '');
export const isTW = s => /\.TWO?$/.test(s);
export const cost = s => isTW(s) ? [0.001425, 0.001425 + (s.startsWith('00') ? 0.001 : 0.003)] : [0, 0]; // 台股手續費＋證交稅；美股各券商不同，先當 0
export const resolve = async t => { const r = await api('/api/search?q=' + encodeURIComponent(t.trim())), T = t.trim().toUpperCase(); return r.find(x => x.code === T || x.symbol === T || x.name === t.trim()) || r[0] || null; };
export const table = (head, rows) => `<div class="scroll"><table><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</table></div>`;
export const day = s => s ? `${s.slice(4, 6)}/${s.slice(6, 8)}` : '';
