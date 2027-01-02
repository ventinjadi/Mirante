'use strict';
/* Mirante · painel que reúne os apps da Jadi. Só lê os dados dos outros apps (mesma conta Supabase, RLS por usuário). */
const SB = 'https://xnqhbicvmjzqxzqnatqp.supabase.co', KEY = 'sb_publishable_mVvI7bFqNltSEXdX_qjPGw_zyK8v6Q4', GH = 'https://ventinjadi.github.io/';
// a cópia dos dados ficava no localStorage (5 MB divididos por todos os apps) e enchia o espaço do login; agora fica no IndexedDB
try { Object.keys(localStorage).filter(k => k.startsWith('mirante-cache-v1:')).forEach(k => localStorage.removeItem(k)); } catch { }
const sb = window.MIRANTE_MOCK || supabase.createClient(SB, KEY, { auth: { storageKey: 'mirante-auth-v1', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = v => v == null || v === '' ? null : Number.isFinite(Number(v)) ? Number(v) : null;
const fmt = (v, d = 0) => v == null ? '—' : Number(v).toLocaleString('pt-BR', { maximumFractionDigits: d });
const money = v => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
const sum = a => a.reduce((t, x) => t + (Number(x) || 0), 0);
const pct = (n, t) => t ? Math.max(0, Math.min(100, n / t * 100)) : 0;
const safeUrl = v => { try { const u = new URL(v); return ['https:', 'http:'].includes(u.protocol) ? u.href : ''; } catch { return ''; } };

/* ---------- datas (fuso local) ---------- */
const pad = n => String(n).padStart(2, '0');
const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const pd = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };
const dayStart = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const today = () => ymd(new Date());
const addDays = (s, n) => { const d = pd(s); d.setDate(d.getDate() + n); return ymd(d); };
const monday = s => addDays(s, -((pd(s).getDay() + 6) % 7));
const monthEnd = m => { const [y, k] = m.split('-').map(Number); return m + '-' + pad(new Date(y, k, 0).getDate()); };
const addMonths = (s, n) => { const [y, m] = s.split('-').map(Number); const d = new Date(y, m - 1 + n, 1, 12); return ymd(d); };
const diffDays = (a, b) => Math.round((pd(a) - pd(b)) / 864e5);
const MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const SEM = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const br = s => s ? s.slice(8, 10) + '/' + s.slice(5, 7) : '—';
const brDay = s => SEM[pd(s).getDay()] + ', ' + br(s);
const longDay = s => { const d = pd(s); return ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'][d.getDay()] + ', ' + d.getDate() + ' de ' + MES[d.getMonth()]; };
const hm = min => min == null ? '—' : Math.floor(min / 60) + 'h' + pad(Math.round(min % 60));
const timeOf = iso => { const d = new Date(iso); return isNaN(d) ? '' : pad(d.getHours()) + ':' + pad(d.getMinutes()); };
const seeded = (s, n) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return n ? (h >>> 0) % n : 0; };

/* ---------- períodos ---------- */
const VIEWS = [
  ['dia', 'Diária', 'M12 4v2M12 18v2M4 12h2M18 12h2M6.3 6.3l1.4 1.4M16.3 16.3l1.4 1.4M6.3 17.7l1.4-1.4M16.3 7.7l1.4-1.4M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z'],
  ['semana', 'Semanal', 'M4 6h16M4 10h16M8 14h3M8 18h3M13 14h3M4 4v16h16V4'],
  ['mes', 'Mensal', 'M4 5h16v15H4zM4 9h16M8 3v4M16 3v4'],
  ['trimestre', 'Trimestral', 'M4 19V9M10 19V5M16 19v-7M22 19H2'],
  ['semestre', 'Semestral', 'M12 3a9 9 0 1 0 9 9h-9z'],
  ['ano', 'Anual', 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18']
];
function rangeOf(v, ref) {
  const y = +ref.slice(0, 4), m = +ref.slice(5, 7);
  if (v === 'dia') return [ref, ref];
  if (v === 'semana') { const a = monday(ref); return [a, addDays(a, 6)]; }
  if (v === 'mes') { const k = ref.slice(0, 7); return [k + '-01', monthEnd(k)]; }
  if (v === 'trimestre') { const q = Math.floor((m - 1) / 3); return [y + '-' + pad(q * 3 + 1) + '-01', monthEnd(y + '-' + pad(q * 3 + 3))]; }
  if (v === 'semestre') { const s = m <= 6 ? 0 : 6; return [y + '-' + pad(s + 1) + '-01', monthEnd(y + '-' + pad(s + 6))]; }
  return [y + '-01-01', y + '-12-31'];
}
function shiftRef(v, ref, n) {
  if (v === 'dia') return addDays(ref, n);
  if (v === 'semana') return addDays(ref, 7 * n);
  return addMonths(ref, n * ({ mes: 1, trimestre: 3, semestre: 6, ano: 12 }[v]));
}
function rangeLabel(v, ref) {
  const [a, b] = rangeOf(v, ref), y = ref.slice(0, 4), m = +ref.slice(5, 7);
  if (v === 'dia') return brDay(ref);
  if (v === 'semana') return br(a) + ' – ' + br(b);
  if (v === 'mes') return MES[m - 1] + ' de ' + y;
  if (v === 'trimestre') return (Math.floor((m - 1) / 3) + 1) + 'º trimestre de ' + y;
  if (v === 'semestre') return (m <= 6 ? 1 : 2) + 'º semestre de ' + y;
  return y;
}
const piaoKey = (v, ref) => { const y = ref.slice(0, 4), m = +ref.slice(5, 7); return v === 'mes' ? ref.slice(0, 7) : v === 'trimestre' ? y + '-T' + (Math.floor((m - 1) / 3) + 1) : v === 'semestre' ? y + '-S' + (m <= 6 ? 1 : 2) : y; };
/* data de referência dentro do período: hoje, se o período está em curso */
const refIn = (a, b) => { const t = today(); return t < a ? a : t > b ? b : t; };

/* ---------- apps ---------- */
const app = (n, repo, icon, extra = {}) => ({ n, url: GH + repo + '/', icon: GH + repo + '/' + icon, ...extra });
const APPS = {
  agenda: { n: 'Google Agenda', url: 'https://calendar.google.com/', icon: 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect width="48" height="48" rx="12" fill="#e7ebe1"/><rect x="10" y="12" width="28" height="26" rx="5" fill="#fff" stroke="#d63b3b" stroke-width="3"/><path d="M10 19h28M17 9v6M31 9v6" stroke="#d63b3b" stroke-width="3" stroke-linecap="round"/><circle cx="24" cy="29" r="4" fill="#f7c948"/></svg>') },
  mare: app('Maré', 'Mare', 'icon.svg'), pausa: app('Pausa', 'Pausa', 'icon-192-v4.png'), menu: app('Menu', 'Menu', 'icon.svg'),
  gota: app('Gota', 'Gota', 'icon.svg'), estante: app('Estante', 'Estante', 'icon.svg'), pulso: app('Pulso', 'Pulso', 'icon.svg'),
  acervo: app('Acervo', 'Acervo', 'icon.svg'), ritmo: app('Ritmo', 'Ritmo', 'icon-192.png'), degrau: app('Degrau', 'degrau', 'icon.svg'),
  astral: app('Astral', 'Astral', 'icon-192.png'), fichario: app('Fichário', 'Fichario', 'icon.svg'), camarim: app('Camarim', 'camarim', 'icon.svg'),
  podio: app('Pódio', 'Podio', 'icon.svg?v=uniforme29'), vitrola: app('Vitrola', 'vitrola', 'icon-uniforme-192.png?v=margem30'),
  etiqueta: app('Etiqueta', 'Etiqueta-', 'icon.svg?v=5'), postal: app('Postal', 'Postal', 'icon-192.png'), grifo: app('Grifo', 'Grifo', 'icon.svg'),
  prosa: app('Prosa', 'Prosa', 'icon.svg'), diva: app('Divã', 'Diva', 'icon.svg'), ensaio: app('Ensaio', 'Ensaio', 'icon.svg'),
  pauta: app('Pauta', 'Pauta', 'icon.svg'), sequencia: app('Sequência', 'Sequencia', 'icon.svg'), pendulo: app('Pêndulo', 'Ciclos', 'icon.svg?v=pendulo2'),
  pipoca: app('Pipoca', 'Pipoca', 'icon.svg'), maratona: app('Maratona', 'Maratona', 'icon.svg'), garimpo: app('Garimpo', 'Garimpo', 'icon.svg?v=diamante5'),
  pinterest: { n: 'Frase do dia', url: 'https://br.pinterest.com/ventinjadi/frases/', icon: 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect width="48" height="48" rx="12" fill="#e7ebe1"/><path d="M14 30c0-9 6-15 11-15 6 0 9 4 9 9 0 6-4 10-8 10-2 0-4-1-4-3l-2 9" fill="none" stroke="#b85f73" stroke-width="3.2" stroke-linecap="round"/></svg>') },
  cultivo: app('Cultivo', 'Cultivo', 'icons/icon-192.png'), piao: app('Pião', 'Piao', 'icon.svg'), bolso: app('Bolso', 'Bolso', 'icon.svg'),
  pixel: app('Pixel', 'Pixel', 'icon.svg'), ritual: app('Ritual', 'Ritual', 'icon.svg'), cuidado: app('Cuidado', 'cuidado', 'icon.svg'), ninho: app('Ninho', 'Ninho', 'icon.svg?v=3'), lista: app('Lista', 'Lista', 'icone-v2.svg'), meualbum: app('Meu Álbum', 'meualbum', 'icon.svg')
};

/* ---------- estado ---------- */
let waterBusy = false, notice = null, user = null, view = 'dia', ref = today(), D = {}, E = {}, loadedAt = null, loading = false;
const CAL = { state: 'unknown', err: '', cache: {} };
const status = t => { $('status').textContent = t; };

/* ---------- leitura dos dados ---------- */
async function all(table, cols, f) {
  const out = [];
  for (let i = 0; ; i += 1000) {
    let q = sb.from(table).select(cols).range(i, i + 999);
    if (f) q = f(q);
    const { data, error } = await q; if (error) throw Error(error.message);
    out.push(...data); if (data.length < 1000) return out;
  }
}
async function one(table, col) {
  const { data, error } = await sb.from(table).select(col).eq('user_id', user.id).maybeSingle();
  if (error) throw Error(error.message);
  return data?.[col] ?? null;
}
const LOAD = {
  piao: () => one('piao_state', 'data'), fichario: () => one('fichario_state', 'data'), ritmo: () => one('ritmo_state', 'payload'),
  bolso: () => one('bolso_state', 'data'), menu: () => one('menu_state', 'data'), etiqueta: () => one('etiqueta_state', 'data'),
  postal: () => one('postal_state', 'payload'), pauta: () => one('pauta_state', 'data'), acervo: () => one('acervo_state', 'data'),
  degrau: () => one('degrau_state', 'data'), cultivo: () => one('cultivo_data', 'data'), podio: () => one('podio_state', 'data'),
  astral: () => one('astral_state', 'data'), mirante: () => one('mirante_state', 'data'),
  gota: () => all('gota_items', 'id,kind,payload'),
  pausa: () => all('pausa_entries', 'payload'),
  lume: () => all('lume_items', 'id,kind,payload', q => q.in('kind', ['book', 'plan', 'reading'])),
  prosa: () => all('prosa_items', 'id,payload'), diva: () => all('diva_items', 'id,payload'),
  ensaio: () => all('ensaio_items', 'id,payload'), grifo: () => all('grifo_items', 'id,payload'),
  pipoca: () => all('pipoca_items', 'id,payload'),
  pipocaSrc: () => all('pipoca_source', 't:payload->>title,p:payload->>poster,h:payload->header'),
  pautaMedia: () => all('pauta_media', 'post_id,drive_id,thumb,created_at'),
  pixelDays: () => all('pixel_days', 'day,total,apps,received_at', q => q.gte('day', addDays(today(), -40))),
  pixelEntries: () => all('pixel_entries', 'kind,data'),
  maratona: () => all('maratona_items', 'id,k:payload->>kind,t:payload->>title,o:payload->>original,st:payload->>status,done:payload->>completedAt,w:payload->watched,goal:payload->goal,del:payload->deleted,sid:payload->>showId,dt:payload->>date,wk:payload->>week,keys:payload->episodeKeys,cnt:payload->>count,pd:payload->done,note:payload->>note,cover:payload->>cover'),
  garimpo: () => all('garimpo_items', 's:payload->>savedAt,c:payload->>category'),
  seqDaily: () => all('sequencia_daily', 'day,data,updated_at', q => q.gte('day', addDays(today(), -40))),
  cuidadoOcc: () => all('cuidado_records', 'id,kind,day,data', q => q.eq('kind', 'occurrence')),
  cuidado: () => all('cuidado_records', 'kind,day,data,created_at', q => q.in('kind', ['urine', 'stool', 'none']).gte('day', addDays(today(), -60))),
  camarim: () => all('camarim_entries', 'id,kind,data', q => q.in('kind', ['looks', 'acervo'])),
  pulso: () => all('pulso_records', 'id,kind,data'),
  ciclos: () => all('ciclos_diario', 'dia,registro'),
  emo: () => all('emotion_entries', 'date,period,family,group_name,specific,energy,stress', q => q.gte('date', addDays(today(), -60))),
  well: () => all('daily_wellbeing', 'date,details', q => q.gte('date', addDays(today(), -60))),
  discos: () => all('discos_albums', 'id,title,artist,release_year,cover_url,itunes_cover_url,listening_url,spotify_url,youtube_url,status'),
  vitPlans: () => all('discos_week_plans', 'week,album_id,suggested'),
  temporadas: async () => { const r = await fetch(GH + 'Podio/temporadas.json', { cache: 'no-cache' }); if (!r.ok) throw Error('Pódio indisponível'); return r.json(); },
  curadoria: async () => { const r = await fetch(GH + 'Podio/curadoria.json', { cache: 'no-cache' }); if (!r.ok) throw Error('Pódio indisponível'); return r.json(); }
};
const cacheKey = () => 'mirante-cache-v1:' + user.id;
let cacheDb = null;
function cacheOp(mode, fn) {
  cacheDb = cacheDb || new Promise((ok, no) => { const r = indexedDB.open('mirante', 1); r.onupgradeneeded = () => r.result.createObjectStore('cache'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  return cacheDb.then(db => new Promise((ok, no) => { const t = db.transaction('cache', mode), q = fn(t.objectStore('cache')); t.oncomplete = () => ok(q.result); t.onerror = t.onabort = () => no(t.error); }));
}
const within = (p, ms) => Promise.race([p, new Promise(ok => setTimeout(ok, ms))]);
async function readCache() {
  const key = cacheKey();
  try { const c = JSON.parse(await within(cacheOp('readonly', s => s.get(key)), 1500) || 'null'); if (c && c.D && user && cacheKey() === key) { D = c.D; loadedAt = c.t; } } catch { }
}
function writeCache() { try { const key = cacheKey(), v = JSON.stringify({ t: loadedAt, D }); cacheOp('readwrite', s => s.put(v, key)).catch(() => { }); } catch { } }
async function loadAll() {
  if (loading || !user) return; loading = true; status('Atualizando…');
  await Promise.all(Object.keys(LOAD).map(async k => { try { D[k] = await LOAD[k](); delete E[k]; } catch (e) { E[k] = e.message || 'erro'; } }));
  loading = false; loadedAt = Date.now(); writeCache(); render();
  syncPins();
  const n = Object.keys(E).length;
  status('Atualizado às ' + timeOf(new Date(loadedAt).toISOString()) + (n ? ' · ' + n + ' app(s) com erro' : ''));
}

/* ---------- Google Agenda ---------- */
async function calFn(action, extra = {}) {
  const { data } = await sb.auth.getSession(); const t = data?.session?.access_token;
  const r = await fetch(SB + '/functions/v1/mirante-google', { method: 'POST', headers: { apikey: KEY, Authorization: 'Bearer ' + t, 'Content-Type': 'application/json' }, body: JSON.stringify({ action, ...extra }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { const e = Error(j.error || 'Falha ao ler a agenda'); e.code = j.code; throw e; }
  return j;
}
async function loadCal(a, b, force) {
  const k = a + '|' + b, c = CAL.cache[k];
  if (!force && c && (c.loading || Date.now() - c.t < 5 * 60000)) return;
  CAL.cache[k] = { ...(c || {}), loading: true };
  try {
    const j = await calFn('events', { from: dayStart(a).toISOString(), to: dayStart(addDays(b, 1)).toISOString() });
    CAL.cache[k] = { t: Date.now(), list: j.events || [], warn: j.warnings || [] }; CAL.state = 'ok'; CAL.err = '';
  } catch (e) {
    CAL.cache[k] = { t: Date.now(), list: c?.list || null, failed: true };
    CAL.state = e.code === 'connect' ? 'disconnected' : e.code === 'reconnect' ? 'reconnect' : 'error'; CAL.err = e.message;
  }
  render();
}
async function connectCal() {
  try { const j = await calFn('connect'); location.href = j.url; } catch (e) { alert(e.message); }
}

/* ---------- componentes ---------- */
const go = (k, href) => href || APPS[k].url;
function card(k, body, o = {}) {
  const A = APPS[k];
  return `<section class="card ${o.span || 's4'}"><a class="hd" href="${esc(go(k, o.href))}" target="_blank" rel="noopener"><img src="${esc(A.icon)}" alt="" loading="lazy"><h2>${esc(o.title || A.n)}</h2><span class="go">Abrir ↗</span></a>${body}</section>`;
}
const empty = t => `<div class="empty">${esc(t)}</div>`;
const errOf = (...ks) => { const k = ks.find(x => E[x] && D[x] == null); return k ? `<div class="err">Não consegui ler o ${esc(APPS[k]?.n || k)}: ${esc(E[k])}</div>` : ''; };
const bar = (p, color) => `<div class="bar"><i style="width:${Math.round(p)}%${color ? ';background:' + color : ''}"></i></div>`;
function safe(fn, ...args) { try { return fn(...args); } catch (e) { console.error(e); return `<section class="card s4"><div class="err">Não consegui montar este resumo (${esc(e.message)}).</div></section>`; } }
function ring(p, label, text) {
  const r = 52, c = 2 * Math.PI * r, v = Math.max(0, Math.min(100, p || 0));
  return `<div class="ringwrap"><div class="ring"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="${r}" fill="none" stroke="#fbe1dc" stroke-width="12"/><circle cx="60" cy="60" r="${r}" fill="none" stroke="#d63b3b" stroke-width="12" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - v / 100)}"/></svg><b>${p == null ? '—' : Math.round(v) + '%'}</b></div><div><b>${esc(label)}</b><p>${text}</p></div></div>`;
}
function tile(k, color, value, label, p, left = '', right = '', action = '') {
  const inner = `<span class="ic"><img src="${esc(APPS[k].icon)}" alt=""></span><span class="v">${value}</span><span class="l">${esc(label)}</span>${p == null ? '' : bar(p)}<span class="row"><span>${left}</span><span>${right}</span></span>`;
  if (!action) return `<a class="tile t-${color}" href="${esc(APPS[k].url)}" target="_blank" rel="noopener">${inner}</a>`;
  return `<div class="tile t-${color} has-act"><a class="cover-link" href="${esc(APPS[k].url)}" target="_blank" rel="noopener" aria-label="Abrir ${esc(APPS[k].n)}"></a>${inner}${action}</div>`;
}
const deco = `<svg class="deco" viewBox="0 0 240 140" aria-hidden="true"><circle cx="170" cy="78" r="34" fill="#f7c948"/><path d="M0 112c40-30 80-40 130-28 34 8 70 2 110-20v76H0z" fill="#f28c4a"/><path d="M0 140c60-24 120-30 180-14 22 6 42 5 60 0v14z" fill="#d63b3b"/></svg>`;

/* ===================== cálculos por app ===================== */
const rowsP = (rows, k) => (rows || []).filter(r => (!k || r.kind === k) && r.payload && !r.payload.deleted).map(r => ({ ...r.payload, _id: r.id }));

/* Ritmo */
function ritmoDay(d) {
  const R = D.ritmo || {}, day = R.daily?.[d] || {};
  const acts = (R.activities || []).filter(x => x && !x.deleted && x.date === d);
  const hevy = (R.hevyHistory || []).filter(x => x && !x.deleted && x.date === d);
  return { steps: num(day.steps), active: pulsoBalance(d).active ?? num(day.active), acts, hevy, minutes: sum(acts.map(x => x.minutes)) };
}
/* Gota */
function gotaDay(d) {
  const rows = D.gota || [];
  const ml = sum(rowsP(rows, 'entry').filter(e => e.date === d).map(e => e.ml));
  const goal = rowsP(rows, 'goal').filter(g => g.date <= d).sort((a, b) => b.date.localeCompare(a.date))[0]?.ml || 0;
  return { ml, goal };
}
/* Pausa */
function sleepMin(e) { let m = Math.round((new Date(e.end) - new Date(e.start)) / 60000); if (e.awake !== '' && e.awake != null && isFinite(Number(e.awake))) m -= Number(e.awake); return m; }
function pausaDay(d) {
  const all = (D.pausa || []).map(r => r.payload).filter(e => e && !e.deleted && e.start && e.end && String(e.end).slice(0, 10) === d && (e.type || 'sleep') === 'sleep');
  const night = all.filter(e => !e.nap), naps = all.filter(e => e.nap);
  // o total do dia soma todos os registros, inclusive cochilos; rostinho e marcações vêm do sono principal
  const min = sum(all.map(sleepMin)), last = (night.length ? night : naps).sort((a, b) => b.end.localeCompare(a.end))[0];
  const spans = all.sort((a, b) => a.start.localeCompare(b.start)).map(e => e.start.slice(11, 16) + '–' + e.end.slice(11, 16));
  return { min: all.length ? min : null, last, spans, naps: naps.length, napMin: sum(naps.map(sleepMin)) };
}
/* Menu */
function menuItems(d) { return (D.menu?.items || []).filter(x => x.day === d); }
const kcalOf = f => f && Number(f.qty) > 0 && Number(f.base) > 0 && num(f.n?.kcal) !== null ? Number(f.n.kcal) * Number(f.qty) / Number(f.base) : null;
function nutrition(d) {
  if (!D.menu) return null;
  const items = menuItems(d), actual = items.filter(x => ['done', 'extra'].includes(x.status) && x.actual), out = { pending: items.filter(x => x.status === 'pending').length, count: actual.length };
  for (const k of ['kcal', 'protein', 'carbs', 'fat']) { let t = 0, known = 0, miss = 0; for (const i of actual) { const f = i.actual; if (!(Number(f.qty) > 0 && Number(f.base) > 0) || num(f.n?.[k]) === null) { miss++; continue; } t += Number(f.n[k]) * Number(f.qty) / Number(f.base); known++; } out[k] = known ? t : null; out[k + 'Missing'] = miss; }
  return out;
}
/* Gasto ativo a partir de 02/01/2027: passos do Ritmo + musculação do Ritmo. Não usa o total do Google, que deixa a musculação de fora, nem soma caminhadas, que já estão nos passos. */
const GASTO_RITMO='2027-01-02';
function gastoRitmo(R,d,peso){
 const n=v=>v==null||v===''||!Number.isFinite(Number(v))?null:Number(v), day=R?.daily?.[d]||{}, kg=n(R?.weight)>0?n(R.weight):n(peso)>0?n(peso):null, steps=n(day.steps);
 const walk=steps!==null&&kg?Math.round(steps*.00045*kg):n(day.active);
 const goog=a=>String(a.id).startsWith('google:'), strong=a=>a.type==='Musculação'||a.type==='Outros'&&goog(a)&&(a.googleType==='WORKOUT'||/^treino$|muscula|força/i.test(a.googleName||''));
 const all=(R?.activities||[]).filter(a=>a&&!a.deleted&&a.date===d&&strong(a)), own=all.filter(a=>!goog(a));
 const list=all.filter(a=>!goog(a)||!own.some(o=>o.healthId===a.id||Date.parse(o.start)<Date.parse(a.end)&&Date.parse(o.end)>Date.parse(a.start)));
 const kcal=a=>n(a.kcal)!==null&&(a.kcalManual||(a.kcalSource||a.source)!=='Samsung Health')?n(a.kcal):kg?Math.round(2.5*kg*(Number(a.minutes)||0)/60):0;
 const strength=list.reduce((t,a)=>t+kcal(a),0);
 return {walk,strength,workouts:list.length,active:walk===null?null:walk+strength};
}
/* Pulso: mesmo cálculo do balanço do Pulso */
const pulsoKind = k => (D.pulso || []).filter(r => r.kind === k && r.data && !r.data.deleted);
function pulsoBalance(d) {
  const b = pulsoKind('body').map(r => r.data).filter(x => (x.date || '') <= d).sort((x, y) => (y.date || '').localeCompare(x.date || ''))[0];
  const n = nutrition(d), R = D.ritmo;
  const a = R ? (() => { const daily = R.daily?.[d] || {}, acts = (R.activities || []).filter(x => x.date === d), known = acts.filter(x => num(x.kcal) !== null); return { active: num(daily.active), workout: known.length ? sum(known.map(x => x.kcal)) : null }; })() : null;
  const c = pulsoKind('day').find(x => x.data.date === d)?.data || {};
  const tmb = num(b?.tmb), intake = num(n?.kcal);
  let active = c.mode === 'manual' ? num(c.active) : d >= GASTO_RITMO && R ? gastoRitmo(R, d, b?.weight).active : a?.active ?? null;
  if (active === null && a?.workout != null && num(c.other) !== null) active = a.workout + Number(c.other);
  const extra = num(c.thermic), thermal = extra ?? (intake !== null ? Math.round(intake * .1) : null);
  const spend = tmb !== null && active !== null && thermal !== null ? tmb + active + thermal : null;
  const provisional = spend !== null && intake !== null ? spend - intake : null;
  const closed = !!(c.foodComplete && c.activityComplete && n?.count && n.kcalMissing === 0 && provisional !== null && d <= today());
  return { tmb, intake, active, spend, provisional, closed };
}
/* Estante */
function estante() {
  const rows = D.lume || [], books = {};
  rowsP(rows, 'book').forEach(b => { books[b._id] = b; if (b.id) books[b.id] = b; });
  const plans = rowsP(rows, 'plan').filter(p => books[p.bookId]), logs = rowsP(rows, 'reading').filter(p => books[p.bookId]);
  const actual = (id, d) => sum(logs.filter(l => l.bookId === id && l.date === d).map(l => l.pages));
  const total = id => Number(books[id]?.startPage || 0) + sum(logs.filter(l => l.bookId === id).map(l => l.pages));
  return { books, plans, logs, actual, total };
}
/* Fichário */
function fich() {
  const F = D.fichario || {}, topics = F.topics || [], sessions = F.sessions || [];
  const desc = id => { const set = new Set([id]); let grew = true; while (grew) { grew = false; topics.forEach(t => { if (t.parent && set.has(t.parent) && !set.has(t.id)) { set.add(t.id); grew = true; } }); } return set; };
  const minutes = (ids, a, b) => sum(sessions.filter(s => s.date >= a && s.date <= b && (!ids || ids.has(s.topic))).map(s => s.min));
  const perRange = (per, r) => per === 'week' ? [monday(r), addDays(monday(r), 6)] : per === 'month' ? [r.slice(0, 7) + '-01', monthEnd(r.slice(0, 7))] : [r.slice(0, 4) + '-01-01', r.slice(0, 4) + '-12-31'];
  const goals = r => topics.filter(t => !t.archived && t.goal > 0).map(t => { const per = t.goalPer || 'week', [a, b] = perRange(per, r), g = t.goal * 60, m = minutes(desc(t.id), a, b); return { t, per, g, m, p: g ? Math.min(1, m / g) : 0 }; });
  return { F, topics, sessions, minutes, goals, name: id => topics.find(t => t.id === id)?.name || '' };
}
// Título genérico ("Estudar") não diz nada: o que aparece é o tema; o assunto entra como detalhe.
function fichLabel(F, t) {
  const topic = F.name(t.topic), subj = (F.F.subjects || []).find(x => x.id === t.subject)?.title || '';
  const generic = /^es?tudar(\s+com\s+(o\s+)?claude)?[.!]?$/i.test(String(t.title || '').trim());
  if (!generic || !(topic || subj)) return { main: t.title, sub: [topic, subj].filter(Boolean).join(' · '), full: t.title, generic: false };
  const full = topic || subj;
  return { main: full.replace(/\s*\([^()]*\)\s*$/, '') || full, sub: topic ? subj : '', full, generic: true };
}
// Tarefas agrupadas por matéria (área principal): abertas no dia, encolhidas nas demais visões; o que ela abrir ou encolher se mantém quando a tela redesenha.
const FA_OPEN = new Map();
document.addEventListener('toggle', e => { const k = e.target.dataset?.fa; if (k && e.target.isConnected) FA_OPEN.set(k, e.target.open); }, true);
function fichAreas(F, tasks, scope, row) {
  const top = id => { let t = F.topics.find(x => x.id === id), n = 0; while (t && t.parent && n++ < 8) { const p = F.topics.find(x => x.id === t.parent); if (!p) break; t = p; } return t; };
  const groups = {}; tasks.forEach(t => { const r = top(t.topic), k = r?.id || '_'; (groups[k] ||= { k, t: r, list: [] }).list.push(t); });
  const areas = Object.values(groups).map(g => ({ ...g, n: g.list.length, ok: g.list.filter(t => t.done).length })).sort((x, y) => (x.ok / x.n) - (y.ok / y.n) || y.n - x.n);
  const html = areas.map(g => { const key = scope + '|' + g.k, c = esc(g.t?.color || '#8c716a'); return `<details class="fa" data-fa="${esc(key)}"${FA_OPEN.get(key) ?? scope === 'dia' ? ' open' : ''}><summary><span class="fa-dot" style="background:${c}"></span><b>${esc(g.t?.name || 'Sem área')}</b><span class="fa-n">${g.ok}/${g.n}${g.ok === g.n ? ' ✓' : ''}</span><i class="fa-bar"><u style="width:${pct(g.ok, g.n)}%;background:${c}"></u></i></summary><div class="tasks">${[...g.list].sort((x, y) => (x.done - y.done) || String(x.day || x.due || '9').localeCompare(String(y.day || y.due || '9'))).map(row).join('')}</div></details>`; }).join('');
  return { n: areas.length, html };
}
const PER = { week: 'semana', month: 'mês', year: 'ano' };
/* Degrau (mesma lógica dos hábitos automáticos) */
function degrauExt() {
  const ext = { 'ritmo-musculacao': {}, 'gota-agua': {}, 'pausa-sono': {} };
  const R = D.ritmo || {};
  for (const w of [...(R.hevyHistory || []), ...(R.activities || [])]) { if (!w || w.deleted || !/muscula/i.test(String(w.type || ''))) continue; const d = /^\d{4}-\d{2}-\d{2}$/.test(w.date || '') ? w.date : (w.start ? ymd(new Date(w.start)) : null); if (d) ext['ritmo-musculacao'][d] = 1; }
  for (const e of rowsP(D.gota, 'entry')) { if (e.ml > 0 && e.date) ext['gota-agua'][e.date] = (ext['gota-agua'][e.date] || 0) + Math.round(Number(e.ml)); }
  for (const { payload: e } of D.pausa || []) { if (!e || e.deleted || e.type !== 'sleep' || !e.start || !e.end) continue; const m = sleepMin(e), d = String(e.end).slice(0, 10); if (m > 0 && m < 1440) ext['pausa-sono'][d] = (ext['pausa-sono'][d] || 0) + m; }
  return ext;
}
function degrau(d) {
  const S = D.degrau; if (!S) return null;
  const ext = degrauExt();
  const planOf = h => (h.plan && h.plan.length ? h.plan : [{ from: h.start, target: h.target, times: h.times }]).slice().sort((a, b) => a.from.localeCompare(b.from));
  const at = (h, x) => { const p = planOf(h); let cur = p[0]; for (const y of p) if (y.from <= x) cur = y; return cur; };
  const val = (h, x) => h.source ? (ext[h.source]?.[x] || 0) : (S.log?.[x]?.[h.id] || 0);
  const goalOf = (h, x) => h.kind === 'check' ? 1 : at(h, x).target;
  const done = (h, x) => val(h, x) >= goalOf(h, x);
  const dow = pd(d).getDay(), w0 = monday(d);
  return (S.habits || []).filter(h => !h.archived && h.start <= d).map(h => {
    const weekDone = Array.from({ length: 7 }, (_, i) => addDays(w0, i)).filter(x => x <= d && done(h, x)).length;
    const sched = h.freq === 'daily' || (h.freq === 'days' && (h.days || []).includes(dow));
    const isSched = x => h.freq === 'daily' || h.freq === 'weekly' || (h.freq === 'days' && (h.days || []).includes(pd(x).getDay()));
    const m0 = d.slice(0, 7) + '-01', mEnd = monthEnd(d.slice(0, 7)), month = [];
    for (let x = m0; x <= mEnd; x = addDays(x, 1)) month.push({ x, s: x < h.start ? 'pre' : x > d ? 'fut' : done(h, x) ? 'ok' : isSched(x) && h.freq !== 'weekly' ? (x === d ? 'today' : 'miss') : 'off' });
    let streak = 0;
    if (h.freq !== 'weekly') for (let x = done(h, d) ? d : addDays(d, -1), n = 0; x >= h.start && n < 1000; x = addDays(x, -1), n++) { if (done(h, x)) streak++; else if (isSched(x)) break; }
    return { h, v: val(h, d), goal: goalOf(h, d), ok: done(h, d), sched, weekly: h.freq === 'weekly', times: at(h, w0).times, weekDone, month, streak, monthDone: month.filter(m => m.s === 'ok').length };
  });
}
const degrauVal = (h, v) => h.unit === 'ml' ? fmt(v / 1000, 1) + ' L' : h.unit === 'min' ? hm(v) : fmt(v) + (h.unit ? ' ' + h.unit : '');
/* Pião (mesmo cálculo do Pião) */
const pRange = p => { const y = +p.slice(0, 4); let m0 = 0, m1 = 12; const k = +p.slice(-1); if (/^\d{4}-\d{2}$/.test(p)) { m0 = +p.slice(5) - 1; m1 = m0 + 1; } else if (p.includes('-S')) { m0 = (k - 1) * 6; m1 = m0 + 6; } else if (p.includes('-T')) { m0 = (k - 1) * 3; m1 = m0 + 3; } return [ymd(new Date(y, m0, 1)), ymd(new Date(y, m1, 1))]; };
const addMonthK = (m, n) => { const [y, mm] = m.split('-').map(Number), d = new Date(y, mm - 1 + n, 1); return d.getFullYear() + '-' + pad(d.getMonth() + 1); };
function piaoMeasure(l, period) {
  const src = { ritmo: D.ritmo, fichario: D.fichario, bolso: D.bolso }[l.src]; if (!src) return null;
  const [a, b] = pRange(period);
  if (l.src === 'ritmo') return new Set((src.activities || []).filter(x => typeof x?.date === 'string' && x.date >= a && x.date < b && (!l.type || x.type === l.type)).map(x => x.date)).size;
  if (l.src === 'fichario') { const F = fich(), ts = l.topic ? (() => { const s = new Set([l.topic]); let g = true; while (g) { g = false; F.topics.forEach(t => { if (t.parent && s.has(t.parent) && !s.has(t.id)) { s.add(t.id); g = true; } }); } return s; })() : null; return (src.sessions || []).filter(x => typeof x?.date === 'string' && x.date >= a && x.date < b && (!ts || ts.has(x.topic))).reduce((n, x) => n + (+x.min || 0), 0) / 60; }
  if (l.src === 'bolso') {
    const tx = (src.tx || []).filter(t => t && typeof t.date === 'string'), t0 = today();
    if ((l.metric || 'boxes') === 'boxes') { const own = new Set((src.boxes || []).filter(x => x.owner !== 'third').map(x => x.id)); return tx.filter(t => t.date >= a && t.date < b && t.date <= t0 && (l.box ? t.box === l.box : own.has(t.box))).reduce((n, t) => n + (t.kind === 'deposit' ? t.amount : t.kind === 'withdraw' ? -t.amount : 0), 0) / 100; }
    const cards = Object.fromEntries((src.cards || []).map(c => [c.id, c])), first = t => { const c = cards[t.card]; return t.firstMonth || addMonthK(t.date.slice(0, 7), c ? (+t.date.slice(8) > +c.close ? 1 : 0) + (+c.due <= +c.close ? 1 : 0) : 0); };
    const m0 = a.slice(0, 7), m1 = b.slice(0, 7), cur = t0.slice(0, 7); let tot = 0; const inM = m => m >= m0 && m < m1 && m <= cur;
    tx.forEach(t => { if (t.kind === 'income' && inM(t.date.slice(0, 7))) tot += t.amount; else if (t.kind === 'expense') { if (t.method !== 'credit') { if (inM(t.date.slice(0, 7))) tot -= t.amount; } else { const n = +t.installments || 1, q = Math.floor(t.amount / n), r = t.amount % n, f = first(t); for (let i = 0; i < n; i++) if (inM(addMonthK(f, i))) tot -= q + (i < r ? 1 : 0); } } });
    return tot / 100;
  }
  return null;
}
const piaoFmt = (l, v) => l.src === 'bolso' ? money(v) : l.src === 'fichario' ? fmt(v, 1) + ' h' : Math.round(v) + ' dia' + (Math.round(v) === 1 ? '' : 's');
function piaoGoals(period) {
  const P = D.piao; if (!P) return null;
  const area = id => (P.areas || []).find(a => a.id === id);
  return (P.goals || []).filter(g => g.period === period).map(g => {
    let v = null, p = null, exp = null;
    if (g.link) { v = piaoMeasure(g.link, period); p = v == null ? null : pct(v, g.link.target); const [a, b] = pRange(period), t = today(); if (t >= a && t < b) exp = pct(g.link.target * (diffDays(t, a) + 1) / diffDays(b, a), g.link.target); }
    else p = Math.max(0, Math.min(100, Number(g.progress) || 0));
    if (g.status === 'concluida' || g.status === 'concluída') p = 100;
    return { g, area: area(g.area), v, p, exp };
  });
}

/* ===================== cartões ===================== */
/* rola a agenda até o próximo compromisso (só na primeira vez de cada período) */
let agScrolled = '';
const AGSEL = {};
function scrollAgenda() {
  const box = document.querySelector('.agscroll'), key = view + ref + (box?.dataset.key || '');
  if (!box || agScrolled === key || !box.querySelector('.ev')) return;
  agScrolled = key;
  const t = today(), next = box.querySelector('.ev:not(.past)'), heads = [...box.querySelectorAll('.agday[data-day]')].find(h => h.dataset.day >= t);
  const target = view === 'dia' || box.dataset.key ? (box.dataset.key && box.dataset.key !== t ? null : next) : heads;
  if (target) box.scrollTop = Math.max(0, target.offsetTop - box.offsetTop - 6);
}
function agendaCard(a, b, o = {}) {
  const k = a + '|' + b, c = CAL.cache[k];
  if (CAL.state !== 'disconnected' && !c) loadCal(a, b);
  let body, picker = '', pickDay = '';
  if (CAL.state === 'disconnected') body = `<p class="muted" style="margin-top:0">Conecte sua conta para ver os compromissos aqui.</p><button class="primary" data-act="cal-connect">Conectar Google Agenda</button>`;
  else if (CAL.state === 'reconnect') body = `<div class="err">${esc(CAL.err)}</div><button class="primary" data-act="cal-connect" style="margin-top:8px">Reconectar</button>`;
  else if (!c || (c.loading && !c.list)) body = empty('Carregando a agenda…');
  else if (!c.list) body = `<div class="err">${esc(CAL.err || 'Não consegui ler a agenda.')}</div><button data-act="cal-retry" style="margin-top:8px">Tentar de novo</button>`;
  else {
    const now = Date.now(), byDay = {};
    c.list.forEach(e => {
      if (e.allDay) { const end = e.end && e.end > e.start ? e.end : addDays(e.start, 1); for (let d = e.start < a ? a : e.start; d < end && d <= b; d = addDays(d, 1)) (byDay[d] ||= []).push(e); }
      else { let d = ymd(new Date(e.start)); if (d < a) d = a; (byDay[d] ||= []).push(e); }
    });
    if (o.picker) {
      const t = today(), sel = AGSEL[a] && AGSEL[a] >= a && AGSEL[a] <= b ? AGSEL[a] : (t >= a && t <= b ? t : a);
      picker = `<div class="agpick">${Array.from({ length: 7 }, (_, i) => addDays(a, i)).map(d => `<button data-act="ag-day" data-week="${a}" data-day="${d}" class="${d === sel ? 'on' : ''}${d === t ? ' today' : ''}"><small>${SEM[pd(d).getDay()]}</small><b>${pd(d).getDate()}</b><i${byDay[d]?.length ? '' : ' class="none"'}></i></button>`).join('')}</div>`;
      for (const d of Object.keys(byDay)) if (d !== sel) delete byDay[d];
      pickDay = sel;
    }
    const days = Object.keys(byDay).sort(), max = o.max || 200; let shown = 0, html = '';
    for (const d of days) {
      if (shown >= max) break;
      if (a !== b && !o.picker) html += `<div class="agday" data-day="${d}">${d === today() ? 'Hoje · ' : ''}${esc(brDay(d))}</div>`;
      for (const e of byDay[d]) {
        if (shown++ >= max) break;
        const past = !e.allDay && new Date(e.end) < now, href = safeUrl(e.link) || APPS.agenda.url;
        html += `<a class="ev${past ? ' past' : ''}" href="${esc(href)}" target="_blank" rel="noopener"><span class="h">${e.allDay ? 'Dia todo' : timeOf(e.start)}</span><span class="c" style="background:${/^#[0-9a-f]{3,8}$/i.test(e.color) ? e.color : 'var(--sage)'}"></span><span class="t"><b>${esc(e.title)}</b><small>${esc([e.allDay ? '' : timeOf(e.start) + '–' + timeOf(e.end), e.where, e.cal].filter(Boolean).join(' · '))}</small></span></a>`;
      }
    }
    const total = c.list.length;
    body = (html || empty(a === b || o.picker ? 'Nenhum compromisso neste dia.' : 'Nenhum compromisso neste período.')) + (total > max ? `<p class="muted" style="font-size:13px">+ ${total - max} compromisso(s) no período.</p>` : '') + (c.warn?.length ? `<p class="err">${esc(c.warn.join('; '))}</p>` : '');
  }
  setTimeout(scrollAgenda, 0);
  return card('agenda', `${picker}<div class="list agscroll${picker ? ' short' : ''}" data-key="${pickDay}">${body}</div>`, { span: o.span || 's4', title: o.title || 'Agenda' });
}

/* ---------- DIA ---------- */
/* ícones e rostinhos iguais aos do Pausa */
const PAUSA_ART = {"Sono natural":"<path d=\"M25 5A16 16 0 1 0 34 31 14 14 0 0 1 25 5Z\" fill=\"#e9dce9\"/><path d=\"M34 6v8m-4-4h8M42 19v6m-3-3h6\"/>","Mente acelerada":"<path d=\"M19 15c-7-5-13 2-10 8-6 5-2 13 5 12 3 6 10 5 10-1V19c0-4-2-6-5-4Zm10 0c7-5 13 2 10 8 6 5 2 13-5 12-3 6-10 5-10-1V19c0-4 2-6 5-4Z\" fill=\"#eadde9\"/><path d=\"M13 23q6-1 6 5m16-5q-6-1-6 5M24 3v6M10 7l4 5m24-5-4 5\"/>","Demorei a dormir":"<circle cx=\"24\" cy=\"25\" r=\"14\" fill=\"#f1e7ee\"/><path d=\"m9 12-5-5q4-6 11 0m24 5 5-5q-4-6-11 0M24 17v9l-6 4M14 38l-3 5m23-5 3 5\"/>","Ansiedade":"<path d=\"M13 35a8 8 0 1 1 1-16 11 11 0 0 1 21 1 8 8 0 1 1 2 15Z\" fill=\"#e9dce9\"/><path d=\"M24 30c-12-8-4-14 0-8 4-6 12 0 0 8Z\"/><path d=\"m9 11-3-4m32 4 3-4\"/>","Exaustão":"<rect x=\"5\" y=\"14\" width=\"34\" height=\"22\" rx=\"5\" fill=\"#f1e7ee\"/><path d=\"M39 21h4v8h-4M12 20v10\" stroke-width=\"3.5\"/><path d=\"M24 9h9\"/>","Uso de telas":"<rect x=\"8\" y=\"8\" width=\"32\" height=\"24\" rx=\"4\" fill=\"#e9dce9\"/><path d=\"M5 34h38l-4 5H9Z\"/><path d=\"M25 12a8 8 0 1 0 8 13 8 8 0 0 1-8-13Z\" fill=\"#f6f1e8\"/>","Cafeína":"<path d=\"M8 19h29v7a12 12 0 0 1-12 12h-5A12 12 0 0 1 8 26Z\" fill=\"#eadde9\"/><path d=\"M37 21h4a5 5 0 0 1 0 10h-5M5 41h35M15 14c-4-4 4-6 0-10m9 10c-4-4 4-6 0-10m9 10c-4-4 4-6 0-10\"/>","Relaxada":"<path d=\"M24 5q2 14 15 19-13 4-15 18Q20 28 9 24 20 20 24 5Z\" fill=\"#e9dce9\"/><path d=\"M39 5v10m-5-5h10M8 32v10m-5-5h10\"/>","Tranquilo":"<path d=\"M24 5A15 15 0 1 0 35 29 14 14 0 0 1 24 5Z\" fill=\"#e9dce9\"/><path d=\"M22 39a6 6 0 1 1 2-12 8 8 0 0 1 15 2 5 5 0 1 1 1 10Z\" fill=\"#f6f1e8\"/>","Agitado":"<path d=\"m8 12 6 7m10-11v10m16-6-6 7\"/><path d=\"M4 30q5-8 10 0t10 0 10 0 10 0M6 39q5-6 10 0t10 0 10 0\" />","Despertares":"<path d=\"M39 17a17 17 0 0 0-29-4L6 20m0-8v8h8m-5 11a17 17 0 0 0 29 4l4-7m0 8v-8h-8\"/><path d=\"M24 13a11 11 0 1 0 10 18 11 11 0 0 1-10-18Z\" fill=\"#e9dce9\"/>","Calor":"<path d=\"M13 8a5 5 0 0 1 10 0v19a9 9 0 1 1-10 0Z\" fill=\"#f3dfdb\"/><path d=\"M18 15v19\"/><circle cx=\"18\" cy=\"35\" r=\"3\" fill=\"#b17a86\"/><path d=\"M30 11a6 6 0 0 1 0 12m5-15 2-3m2 12h5m-9 8 3 3\"/>","Frio":"<path d=\"M24 4v40M7 14l34 20M7 34l34-20M18 8l6 6 6-6m-12 32 6-6 6 6M7 21l8-2-2-8m28 16-8 2 2 8M7 27l8 2-2 8m28-16-8-2 2-8\"/>","Suor noturno":"<path d=\"M23 8C18 17 9 23 9 31a14 14 0 0 0 28 0C37 23 28 17 23 8Z\" fill=\"#e5ddeb\"/><path d=\"M16 30q-1 6 5 9M34 9l3-5m2 12 6-2\"/>","Ronco":"<path d=\"M18 6A17 17 0 1 0 36 32 16 16 0 0 1 18 6Z\" fill=\"#e9dce9\"/><path d=\"M29 8h9l-9 9h9m0 4h6l-6 6h6\"/>","Pesadelo":"<path d=\"M13 32a9 9 0 1 1 1-18 12 12 0 0 1 22 2 8 8 0 1 1 1 16Z\" fill=\"#e9dce9\"/><path d=\"m26 21-7 10h7l-3 13 13-17h-8Z\" fill=\"#bca4be\"/>","Paralisia do sono":"<path d=\"M5 35V13m0 15h38v11M5 35h38M5 24h10v-7H5m10 1h20a8 8 0 0 1 8 8v2\" fill=\"#f1e7ee\"/><rect x=\"26\" y=\"8\" width=\"13\" height=\"12\" rx=\"3\" fill=\"#e9dce9\"/><path d=\"M29 8V5a4 4 0 0 1 8 0v3\"/>","Pernas inquietas":"<path d=\"m16 5-4 19 9 11 11 1q6 0 6 6H19l-4-7L6 26l4-21M28 5l-4 13 9 8 9 1\"/><path d=\"m34 9 5-3m-3 9h7\"/>","Descansada":"<path d=\"M5 34h38M10 29a14 14 0 0 1 28 0Z\" fill=\"#eadde9\"/><path d=\"M24 5v6M7 12l5 5m29-5-5 5M3 24h5m32 0h5M13 40h22\"/>","Disposta":"<path d=\"m27 4-17 23h13l-3 17 18-25H25Z\" fill=\"#d6c1da\"/>","Cansada":"<rect x=\"5\" y=\"14\" width=\"34\" height=\"22\" rx=\"5\" fill=\"#f1e7ee\"/><path d=\"M39 21h4v8h-4M12 20v10\" stroke-width=\"3.5\"/><path d=\"m20 9 4-4 4 4\"/>","Sonolenta":"<path d=\"M7 26q17-15 34 0-17 15-34 0Z\" fill=\"#e9dce9\"/><path d=\"M10 25q14 8 28 0M15 31l-2 4m20-4 2 4M27 6h9l-9 9h9\"/>","Confusão mental":"<path d=\"M13 35a8 8 0 1 1 1-16 11 11 0 0 1 21 1 8 8 0 1 1 2 15Z\" fill=\"#e9dce9\"/><path d=\"M19 22a5 5 0 0 1 10 0c0 4-5 4-5 7m0 3v1\"/>","Irritada":"<circle cx=\"24\" cy=\"25\" r=\"17\" fill=\"#f1e7ee\"/><path d=\"m13 17 8 5m14-5-8 5m-13 3h6m8 0h6m-17 8q7-5 14 0M5 6l4 5m30-5-4 5\"/>","Dor no corpo":"<circle cx=\"24\" cy=\"8\" r=\"5\" fill=\"#e9dce9\"/><path d=\"M24 14v15m0-11L10 25m14-7 14 7m-14 4-9 14m9-14 9 14\"/><path d=\"m7 12 5 2-3 4m30 12-5 3 4 4\" stroke=\"#b17a86\"/>","Dor de cabeça":"<circle cx=\"24\" cy=\"26\" r=\"15\" fill=\"#e9dce9\"/><path d=\"M18 25v3m12-3v3m-12 7q6-4 12 0M24 2v7M9 7l5 6m25-6-5 6\"/>","Boca seca":"<path d=\"M5 26q9-14 19-7 10-7 19 7-19 20-38 0Z\" fill=\"#eadde9\"/><path d=\"M5 26q19 5 38 0m-19-19 3 5-3 3-3-3Z\"/>"};
const PAUSA_Q = ['Péssima', 'Ruim', 'Regular', 'Boa', 'Ótima'];
const pausaFace = i => `<svg viewBox="0 0 50 45" aria-hidden="true"><g stroke="#967e9b" fill="#f6f1e8" stroke-width="2.5"><circle cx="10" cy="10" r="7"/><circle cx="40" cy="10" r="7"/><circle cx="25" cy="25" r="18"/></g><g fill="#967e9b"><rect x="16" y="16" width="4" height="10" rx="2"/><rect x="30" y="16" width="4" height="10" rx="2"/><circle cx="25" cy="29" r="2"/></g><path d="${i < 2 ? 'M19 36 Q25 30 31 36' : i === 2 ? 'M20 35 H30' : 'M19 33 Q25 40 31 33'}" fill="none" stroke="#65506e" stroke-width="1.8" stroke-linecap="round"/></svg>`;
const pausaIcon = t => `<span class="sym" title="${esc(t)}" aria-label="${esc(t)}"><svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PAUSA_ART[t] || '<path d="M24 10v28M10 24h28"/>'}</svg></span>`;
function sleepTile(P, goal) {
  const e = P.last, qi = e ? PAUSA_Q.indexOf(e.quality) : -1, tags = (e?.tags || []).filter(t => typeof t === 'string');
  const awake = e && Number(e.awake) > 0 ? Number(e.awake) : 0, lat = e && Number(e.latency) > 0 ? Number(e.latency) : 0;
  const tip = [e?.quality ? 'Qualidade: ' + e.quality : '', ...tags, awake ? awake + ' min acordada' : '', lat ? lat + ' min para dormir' : '', P.naps ? P.naps + ' cochilo(s): ' + hm(P.napMin) : '', e?.note ? '“' + e.note + '”' : ''].filter(Boolean).join(' · ');
  return `<a class="tile t-lilac sleep" href="${esc(APPS.pausa.url)}" target="_blank" rel="noopener" title="${esc(tip)}">${qi >= 0 ? `<span class="face" title="${esc(e.quality)}">${pausaFace(qi)}</span>` : ''}<span class="ic"><img src="${esc(APPS.pausa.icon)}" alt=""></span><span class="v">${P.min == null ? '—' : hm(P.min)}</span><span class="l">de sono${e?.quality ? ' · ' + esc(e.quality.toLowerCase()) : ''}</span>${tags.length ? `<span class="syms">${tags.slice(0, 6).map(pausaIcon).join('')}${tags.length > 6 ? `<span class="sym more">+${tags.length - 6}</span>` : ''}</span>` : ''}${P.min == null ? '' : bar(pct(P.min, goal))}<span class="row"><span>${e ? P.spans.map(esc).join('<br>') : 'sem registro'}</span><span>${P.min == null ? '' : Math.round(pct(P.min, goal)) + '%'}</span></span></a>`;
}

let astralLib = null;
function loadAstral() {
  if (astralLib) return astralLib;
  const add = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(Error('Astral indisponível')); document.head.append(s); });
  astralLib = add(GH + 'Astral/astronomy.min.js?v=9').then(() => add(GH + 'Astral/astro.js?v=9')).then(() => { render(); return true; }).catch(e => { astralLib = Promise.resolve(false); E.astralLib = e.message; render(); });
  return astralLib;
}
let astralCache = { k: '', v: null };
function astralDay(d) {
  const C = window.AstralCalc, p = D.astral?.profile;
  if (!p) return null;
  if (!C) { loadAstral(); return null; }
  const k = d + JSON.stringify(p);
  if (astralCache.k === k) return astralCache.v;
  const [y, m, dd] = d.split('-').map(Number), date = new Date(y, m - 1, dd, 12);
  const nat = C.natal(p), sj = C.saju(p), mi = C.moonInfo(date), da = C.dayAreas(nat, sj, d, date);
  let until = null;
  for (let i = 1; i <= 12; i++) { const x = addDays(d, i), [yy, mm, ddd] = x.split('-').map(Number); if (C.moonInfo(new Date(yy, mm - 1, ddd, 12)).name !== mi.name) { until = addDays(x, -1); break; } }
  astralCache = { k, v: { mi, until, sign: C.SIGNS[mi.sign]?.n, ...da } };
  return astralCache.v;
}
/* desenho da Lua como vista do Brasil (hemisfério sul: o lado iluminado aparece invertido) */
function moonSvg(phase) {
  const r = 46, c = 50, p = ((phase % 360) + 360) % 360, rad = p * Math.PI / 180, rx = Math.abs(Math.cos(rad)) * r;
  const waxing = p < 180, crescent = waxing ? p < 90 : p > 270;
  const lit = waxing
    ? `M${c} ${c - r} A${r} ${r} 0 0 1 ${c} ${c + r} A${rx} ${r} 0 0 ${crescent ? 0 : 1} ${c} ${c - r}Z`
    : `M${c} ${c - r} A${r} ${r} 0 0 0 ${c} ${c + r} A${rx} ${r} 0 0 ${crescent ? 1 : 0} ${c} ${c - r}Z`;
  const craters = '<circle cx="38" cy="36" r="7"/><circle cx="62" cy="58" r="9"/><circle cx="44" cy="68" r="5"/><circle cx="66" cy="32" r="4"/>';
  return `<svg class="moon" viewBox="0 0 100 100" aria-hidden="true"><defs><clipPath id="moonLit"><path d="${lit}"/></clipPath></defs><circle cx="${c}" cy="${c}" r="${r + 3}" fill="#f6efd9" opacity=".35"/><g transform="translate(100 0) scale(-1 1)"><circle cx="${c}" cy="${c}" r="${r}" fill="#7a5148"/><g fill="#6d463e">${craters}</g><g clip-path="url(#moonLit)"><circle cx="${c}" cy="${c}" r="${r}" fill="#f7efd6"/><g fill="#e6dcbc">${craters}</g></g></g></svg>`;
}
function heroDia(d) {
  const A = astralDay(d);
  if (!A) return `<section class="card hero s8"><div class="eyebrow">${esc(longDay(d))}</div><div class="quote">Um dia de cada vez, com calma e intenção.</div><div class="meta">${D.astral?.profile ? 'Carregando o céu do dia…' : 'Cadastre seu mapa no Astral para ver o texto do dia aqui.'}</div><a class="btn" href="${APPS.astral.url}" target="_blank" rel="noopener">Abrir o Astral ↗</a>${deco}</section>`;
  const tone = lv => lv === 0 ? 'ok' : lv === 2 ? 'warn' : '';
  return `<section class="card hero s8 withmoon"><div class="moonbox" title="${esc(A.mi.name)} · ${Math.round(A.mi.ill * 100)}% iluminada${A.until ? ' · até ' + esc(brDay(A.until)) : ''}">${moonSvg(A.mi.phase)}<small>${esc(A.mi.name)}</small>${A.until ? `<small class="moonuntil">${A.until === d ? 'último dia' : 'até ' + esc(br(A.until))}</small>` : ''}</div><div class="eyebrow">Astral · ${esc(A.mi.icon || '')} ${esc(A.mi.name)} em ${esc(A.sign || '')} · ${Math.round(A.mi.ill * 100)}% iluminada</div><div class="quote sm">${esc(A.summary)}</div><div class="chips">${A.areas.map(a => `<span class="tag ${tone(a.lv)}" title="${esc(a.text)}">${esc(a.i)} ${esc(a.n)}: ${esc(a.label)}</span>`).join('')}</div><a class="btn" href="${APPS.astral.url}" target="_blank" rel="noopener">Ver o dia no Astral ↗</a>${deco}</section>`;
}
const URINE = ['#f8f5df', '#f7eba4', '#f5e278', '#edd34c', '#deb82c', '#c99a21', '#ad761c', '#895019'], URINE_N = ['Quase transparente', 'Amarelo muito claro', 'Amarelo claro', 'Amarelo', 'Amarelo intenso', 'Amarelo escuro', 'Âmbar', 'Âmbar escuro'];
const BRISTOL = ['Bolinhas duras separadas', 'Alongado com caroços', 'Alongado com rachaduras', 'Liso e macio', 'Pedaços macios', 'Pastoso e irregular', 'Líquido'];
function seqDonut(label, x, href) {
  const R2 = 17, C = 2 * Math.PI * R2, t = x?.total || 0, dn = x?.done || 0, sk = x?.skip || 0;
  const fd = t ? dn / t : 0, fs = t ? sk / t : 0;
  return `<a class="seqd" href="${esc(href)}" target="_blank" rel="noopener" title="${esc(label)}: ${dn} feitos ✓ · ${sk} não feitos ✗ · ${Math.max(0, t - dn - sk)} sem registro"><svg viewBox="0 0 44 44"><circle cx="22" cy="22" r="${R2}" fill="none" stroke="#f1e7e1" stroke-width="6"/>${fs ? `<circle cx="22" cy="22" r="${R2}" fill="none" stroke="#d9534f" stroke-width="6" stroke-dasharray="${C * fs} ${C}" stroke-dashoffset="${-C * fd}" transform="rotate(-90 22 22)"/>` : ''}${fd ? `<circle cx="22" cy="22" r="${R2}" fill="none" stroke="#4f8a5f" stroke-width="6" stroke-dasharray="${C * fd} ${C}" transform="rotate(-90 22 22)"/>` : ''}<text x="22" y="26" text-anchor="middle" font-size="11" font-weight="700" fill="#3b2220">${t ? Math.round(fd * 100) : '—'}</text></svg><span><b>${esc(label)}</b><small>${t ? `✅ ${dn} · ❌ ${sk} de ${t}` : 'sem registro'}</small></span></a>`;
}
function seqDia(d) {
  const r = (D.seqDaily || []).find(x => x.day === d); if (!D.seqDaily) return '';
  const S = r?.data || {}, url = APPS.sequencia.url;
  return `<div class="seqrow">${seqDonut('Rotina', S.today, url)}${seqDonut('Casa', S.house, url)}</div>${r ? `<small class="seqmeta">Sequência · atualizado ${r.updated_at ? 'às ' + esc(timeOf(r.updated_at)) : ''}${d === today() ? '' : ' · ' + esc(br(d))}</small>` : `<small class="seqmeta">Abra o Sequência para atualizar o resumo do dia.</small>`}`;
}
function corpoDia(d) {
  const H = degrau(d), C = (D.cuidado || []).filter(r => r.day === d).sort((a, b) => String(a.data?.time || a.created_at).localeCompare(String(b.data?.time || b.created_at)));
  const ur = C.filter(r => r.kind === 'urine'), st = C.filter(r => r.kind === 'stool'), none = C.some(r => r.kind === 'none');
  const dot = (c, t, cls = '') => `<i class="cdot${cls}" style="background:${c}" title="${esc(t)}"></i>`;
  const dots = C.filter(r => r.kind === 'urine' || r.kind === 'stool').map(r => r.kind === 'urine' ? dot('#e8c84a', (r.data?.time ? r.data.time + ' · ' : '') + 'xixi') : dot('#7a4a2e', (r.data?.time ? r.data.time + ' · ' : '') + 'cocô')).join('');
  const body = D.cuidado ? `<a class="corpo" href="${esc(APPS.cuidado.url)}" target="_blank" rel="noopener" title="Cuidado · ${ur.length} xixi, ${st.length} cocô${none ? ' (sem evacuação)' : ''}"><small>cuidados</small>${dots || '<i class="cdot empty"></i>'}</a>` : (errOf('cuidado') || '');
  let habits = '';
  if (H) {
    const list = H.filter(x => x.sched || x.weekly);
    habits = list.length ? `<div class="hstreaks">${list.map(x => `<div class="hs"><div class="hs-top"><span class="hs-e">${esc(x.h.emoji || '•')}</span><b>${esc(x.h.name)}</b><span class="hs-n">${x.weekly ? x.weekDone + '/' + x.times + ' sem.' : x.streak ? '🔥 ' + x.streak + (x.streak > 1 ? ' dias' : ' dia') : '—'}</span></div><div class="hs-month" style="--hc:${esc(x.h.color || '#d63b3b')}">${x.month.map(m => `<i class="${m.s}" title="${esc(br(m.x))}"></i>`).join('')}</div></div>`).join('')}</div>` : empty('Nenhum hábito ativo no Degrau.');
  } else habits = errOf('degrau') || empty('Carregando…');
  const sched = (H || []).filter(x => x.sched), ok = sched.filter(x => x.ok).length;
  return `<div class="qhab">${seqDia(d)}${body}<a class="qhab-hd" href="${APPS.degrau.url}" target="_blank" rel="noopener"><small>metas do mês</small><span>${sched.length ? ok + '/' + sched.length + ' hoje · ' : ''}Degrau ↗</span></a>${habits}</div>`;
}
function ringDia(d) {
  const H = degrau(d);
  if (!H) return `<section class="card s4 ringcard"><h2 style="margin-bottom:12px">Progresso do dia</h2>${errOf('degrau') || empty('Sem hábitos no Degrau.')}</section>`;
  const sched = H.filter(x => x.sched), ok = sched.filter(x => x.ok).length, p = sched.length ? pct(ok, sched.length) : null;
  const msg = p == null ? 'Nenhum hábito diário para hoje.' : p >= 100 ? 'Todos os hábitos de hoje feitos. 🎉' : p >= 50 ? 'Você está no caminho. Continue!' : 'Ainda dá tempo de avançar hoje.';
  return `<section class="card s4 ringcard"><a class="hd" href="${APPS.degrau.url}" target="_blank" rel="noopener" style="display:flex;align-items:center;gap:10px;margin-bottom:12px;text-decoration:none"><h2 style="flex:1">Progresso do dia</h2><span class="go" style="font-size:12px;color:var(--sage)">Degrau ↗</span></a>${ring(p, ok + ' de ' + sched.length + ' hábitos', esc(msg))}</section>`;
}
const ACT_EMOJI = [[/nata|swim|piscina/i, '🏊‍♀️'], [/corr|run|esteira/i, '🏃‍♀️'], [/camin|walk|trilha|hik/i, '🚶‍♀️'], [/cicl|bike|bicic|pedal/i, '🚴‍♀️'], [/along|stretch/i, '🤸‍♀️'], [/yoga|ioga/i, '🧘‍♀️'], [/pilates/i, '🧘‍♀️'], [/dan[cç]|zumba/i, '💃'], [/muscula|treino|hevy|força|forca|weight|academia/i, '🏋️‍♀️'], [/funcional|hiit|crossfit/i, '🔥'], [/remo|row/i, '🚣‍♀️'], [/luta|box|muay|jiu/i, '🥊'], [/tênis|tenis|beach|v[oô]lei|futebol|basquete/i, '🎾']];
const actEmoji = n => (ACT_EMOJI.find(([r]) => r.test(n)) || [0, '💪'])[1];
const distFmt = km => km >= 1 ? fmt(km, km >= 10 ? 1 : 2) + ' km' : fmt(Math.round(km * 1000)) + ' m';
function moveTile(R) {
  const items = [
    ...R.acts.map(a => { const n = a.type === 'Outros' && a.googleName ? a.googleName : (a.type || 'Atividade'); return { e: actEmoji(n + ' ' + (a.googleName || '')), n, min: num(a.minutes), km: num(a.km ?? a.distance), kcal: num(a.kcal) }; }),
    ...R.hevy.map(h => { const m = h.start && h.end ? Math.round((new Date(h.end) - new Date(h.start)) / 60000) : null; return { e: '🏋️‍♀️', n: h.title || 'Musculação', min: m > 0 ? m : null, km: null, kcal: null, ex: (h.exercises || []).length }; })
  ];
  const list = items.length ? `<span class="acts">${items.map(x => `<span class="act"><span class="ae">${x.e}</span><span class="at"><b>${esc(x.n)}</b><small>${[x.min ? '⏱ ' + fmt(x.min) + ' min' : '', x.km > 0 ? '📍 ' + distFmt(x.km) : '', x.kcal != null ? '🔥 ' + fmt(x.kcal) + ' kcal' : '', x.ex ? x.ex + ' exercício' + (x.ex > 1 ? 's' : '') : ''].filter(Boolean).map(v => '<i>' + esc(v) + '</i>').join('') || '<i>—</i>'}</small></span></span>`).join('')}</span>` : `<span class="acts none">Nenhuma atividade ainda</span>`;
  return `<a class="tile t-butter move" href="${esc(APPS.ritmo.url)}" target="_blank" rel="noopener"><span class="ic"><img src="${esc(APPS.ritmo.icon)}" alt=""></span><span class="v">${R.steps == null ? '—' : fmt(R.steps)}</span><span class="l">passos</span>${list}</a>`;
}
function tilesDia(d) {
  const R = ritmoDay(d), G = gotaDay(d), P = pausaDay(d), n = nutrition(d);
  const sleepGoal = (D.degrau?.habits || []).find(h => h.source === 'pausa-sono' && !h.archived)?.target || 330;
  const planned = sum(menuItems(d).filter(i => i.plan && i.status !== 'skip').map(i => kcalOf(i.plan) || 0));
  const half = (k, color, v, l, r) => `<a class="tile half t-${color}" href="${esc(APPS[k].url)}" target="_blank" rel="noopener"><span class="ic"><img src="${esc(APPS[k].icon)}" alt=""></span><span><span class="v">${v}</span><span class="l">${l}</span></span>${r ? `<span class="hr">${r}</span>` : ''}</a>`;
  return `<section class="card s8 numcard"><h2 style="margin-bottom:12px">Seu dia em números</h2><div class="tiles">
  ${sleepTile(P, sleepGoal)}
  ${moveTile(R)}
  ${tile('gota', 'blue', fmt(G.ml / 1000, 2) + ' L', 'de água', G.goal ? pct(G.ml, G.goal) : null, G.goal ? 'meta ' + fmt(G.goal / 1000, 1) + ' L' : 'sem meta', G.goal ? Math.round(pct(G.ml, G.goal)) + '%' : '', d <= today() ? `<button class="add" data-act="water" data-ml="250"${waterBusy ? ' disabled' : ''}>+250 ml</button>` : '')}
  <div class="stack">${half('menu', 'rose', (n?.kcal == null ? '—' : fmt(n.kcal)) + ' <small>kcal</small>', 'consumidas' + (planned ? '<br>de ' + fmt(planned) + ' planejadas' : ''))}${half('ritmo', 'peach', (R.active == null ? '—' : fmt(R.active)) + ' <small>kcal</small>', 'gastas<br>calorias ativas')}</div>
  </div></section>`;
}
function leituraTile(d) {
  const S = estante(), pg = sum(S.plans.filter(p => p.date === d).map(p => p.pages)), pdn = sum(S.plans.filter(p => p.date === d).map(p => Math.min(p.pages, S.actual(p.bookId, d)))), pall = sum(S.logs.filter(l => l.date === d).map(l => l.pages));
  return `<div class="s4 solo">${tile('estante', 'butter', pall + ' <small style="font-size:13px">pág.</small>', 'lidas hoje', pg ? pct(pdn, pg) : null, pg ? 'meta ' + pg + ' pág.' : 'sem meta hoje', pg ? Math.round(pct(pdn, pg)) + '%' : '')}</div>`;
}
function estudoTile(d) {
  const F = fich(), studied = F.minutes(null, d, d), wk = F.goals(d).find(g => g.per === 'week');
  return `<div class="s4 solo">${tile('fichario', 'rose', hm(studied), 'de estudo hoje', wk ? wk.p * 100 : null, wk ? esc(wk.t.name) : 'sem meta semanal', wk ? hm(wk.m) + ' / ' + hm(wk.g) : '')}</div>`;
}
function quickDia(d) {
  const q = [['menu', 'Registrar refeição', 't-peach'], ['cuidado', 'Registrar cuidado', 't-rose'], ['pulso', 'Registrar saúde', 't-mint'], ['pendulo', 'Registrar ciclo', 't-lilac'], ['sequencia', 'Minha rotina', 't-butter'], ['ninho', 'Meu ninho', 't-blue'], ['postal', 'Registrar experiência', 't-peach']];
  return `<section class="card s4"><h2 style="margin-bottom:12px">Ações rápidas</h2><div class="quick">${q.map(([k, t, c]) => `<a class="${c}" href="${APPS[k].url}" target="_blank" rel="noopener"><img src="${esc(APPS[k].icon)}" alt="">${esc(t)}</a>`).join('')}</div>${(() => { try { return corpoDia(d); } catch (e) { console.error(e); return ''; } })()}</section>`;
}
const PERIOD = { morning: 'Manhã', afternoon: 'Tarde', night: 'Noite', daily: 'Dia' };
/* rótulos, cores e emojis iguais aos do Maré */
const MARE_FAM = { alegria: ['Alegria', '#f1e78b'], medo: ['Medo', '#acd59c'], surpresa: ['Surpresa', '#9fd6d9'], tristeza: ['Tristeza', '#9cafd7'], amor: ['Amor', '#de88ad'], raiva: ['Raiva', '#eda69a'] };
const MARE_CTX = { home: ['🏠', 'Em casa'], nature: ['🌿', 'Na natureza'], ac: ['❄️', 'No ar-condicionado'], people: ['👥', 'Com pessoas'] };
const MARE_HEALTH = { great: ['😄', 'Muito bem', '#57ad82'], ok: ['🙂', 'Tudo bem', '#99ce9c'], 'so-so': ['😐', 'Mais ou menos', '#e4c17c'], bad: ['🤒', 'Mal', '#e49670'], 'very-bad': ['😷', 'Muito mal', '#d56b76'] };
const MARE_SCALE = { energy: ['Energia', ['#425d85', '#5689b5', '#9cc1da', '#91c8ab', '#4cb08e']], stress: ['Estresse', ['#78baa5', '#a5c88f', '#e5cc83', '#e9a067', '#dc6d78']], discipline: ['Disciplina', ['#586579', '#718fa7', '#a6bed0', '#8bc2ae', '#54a685']], focus: ['Foco', ['#586579', '#718fa7', '#a6bed0', '#8bc2ae', '#54a685']] };
const MARE_LV = ['muito baixo', 'baixo', 'médio', 'alto', 'muito alto'];
function mareVals(w, k) { const v = w?.[k + 'Values'] || {}; return (w?.[k + 'Mode'] === 'period' ? ['morning', 'afternoon', 'night'].map(p => v[p]) : [v.daily]).filter(x => x != null && x !== ''); }
function mareCard(d, span = 's4') {
  if (D.emo == null && D.well == null) return card('mare', errOf('emo', 'well') || empty('Carregando…'), { span });
  const order = ['daily', 'morning', 'afternoon', 'night'];
  let es = (D.emo || []).filter(e => e.date === d).sort((a, b) => order.indexOf(a.period) - order.indexOf(b.period));
  if (es.some(e => e.period === 'daily')) es = es.filter(e => e.period === 'daily');
  const w = (D.well || []).find(x => x.date === d)?.details;
  let h = '';
  if (es.length) h += `<div class="emos">${es.map(e => { const f = MARE_FAM[e.family] || [e.family || '', '#e3e8df']; return `<div class="emo" style="--fam:${f[1]}"><b>${esc(e.specific || e.group_name || f[0])}</b><small>${esc([e.period !== 'daily' ? PERIOD[e.period] : '', f[0], e.specific && e.group_name ? e.group_name : ''].filter(Boolean).join(' · '))}</small></div>`; }).join('')}</div>`;
  const scales = Object.entries(MARE_SCALE).map(([k, [name, cols]]) => {
    let vs = mareVals(w, k).map(Number).filter(n => n >= 1 && n <= 5);
    if (!vs.length && (k === 'energy' || k === 'stress')) vs = es.map(e => num(e[k])).filter(n => n >= 1 && n <= 5);
    if (!vs.length) return '';
    const v = Math.round(sum(vs) / vs.length);
    return `<div class="scale5" title="${esc(name)}: ${MARE_LV[v - 1]}${vs.length > 1 ? ' (média de ' + vs.length + ' registros)' : ''}"><span>${esc(name)}</span><span class="dots">${[1, 2, 3, 4, 5].map(i => `<i style="${i <= v ? 'background:' + cols[v - 1] : ''}"></i>`).join('')}</span><small>${MARE_LV[v - 1]}</small></div>`;
  }).join('');
  if (scales) h += `<div class="scales">${scales}</div>`;
  const tags = [];
  const hv = mareVals(w, 'health').at(-1); if (MARE_HEALTH[hv]) tags.push(`<span class="tag" style="background:${MARE_HEALTH[hv][2]}33">${MARE_HEALTH[hv][0]} Saúde: ${MARE_HEALTH[hv][1].toLowerCase()}</span>`);
  const ctx = [...new Set(mareVals(w, 'contexts').flat())].filter(c => MARE_CTX[c]); ctx.forEach(c => tags.push(`<span class="tag">${MARE_CTX[c][0]} ${MARE_CTX[c][1]}</span>`));
  if (w?.anxiety?.occurred === true) tags.push(`<span class="tag warn">Crise de ansiedade${w.anxiety.count > 1 ? ' ×' + w.anxiety.count : ''}</span>`); else if (w?.anxiety?.occurred === false) tags.push('<span class="tag ok">Sem crise de ansiedade</span>');
  const nc = (w?.conflict?.events || []).length; if (nc || w?.conflict?.occurred === true) tags.push(`<span class="tag bad">${nc || 1} conflito(s)</span>`); else if (w?.conflict?.occurred === false) tags.push('<span class="tag ok">Sem conflitos</span>');
  if (tags.length) h += `<div style="margin-top:10px">${tags.join('')}</div>`;
  if (!h) h = empty(d === today() ? 'Você ainda não registrou como está hoje.' : 'Sem registro neste dia.') + `<a class="btn" style="background:var(--sage2)" href="${APPS.mare.url}" target="_blank" rel="noopener">Registrar no Maré ↗</a>`;
  return card('mare', h, { span });
}
function mareWeekCard(a, span = 's4') {
  if (D.emo == null && D.well == null) return card('mare', errOf('emo', 'well') || empty('Carregando…'), { span, title: 'Maré · semana' });
  const days = Array.from({ length: 7 }, (_, i) => addDays(a, i)), t0 = today(), fams = {};
  let anx = 0, conf = 0, reg = 0;
  const info = days.map(d => {
    let es = (D.emo || []).filter(e => e.date === d); if (es.some(e => e.period === 'daily')) es = es.filter(e => e.period === 'daily');
    const w = (D.well || []).find(x => x.date === d)?.details;
    if (es.length || w) reg++;
    es.forEach(e => { if (MARE_FAM[e.family]) fams[e.family] = (fams[e.family] || 0) + 1; });
    if (w?.anxiety?.occurred === true) anx += w.anxiety.count || 1;
    if (w?.conflict?.occurred === true || (w?.conflict?.events || []).length) conf += (w.conflict.events || []).length || 1;
    const sc = {}; for (const k of Object.keys(MARE_SCALE)) { let vs = mareVals(w, k).map(Number).filter(n => n >= 1 && n <= 5); if (!vs.length && (k === 'energy' || k === 'stress')) vs = es.map(e => num(e[k])).filter(n => n >= 1 && n <= 5); sc[k] = vs.length ? Math.round(sum(vs) / vs.length) : null; }
    return { d, es, w, sc, health: mareVals(w, 'health').at(-1) };
  });
  const head = `<div class="mw-row mw-head"><span></span>${days.map(d => `<b class="${d === t0 ? 'today' : ''}">${SEM[pd(d).getDay()].slice(0, 1).toUpperCase()}</b>`).join('')}</div>`;
  const emoRow = `<div class="mw-row"><span class="mw-l">Emoção</span>${info.map(x => { const e = x.es[0], f = e ? MARE_FAM[e.family] : null; return f ? `<i class="mw-emo" style="background:${f[1]}" title="${esc(brDay(x.d))} · ${esc(x.es.map(y => y.specific || y.group_name || MARE_FAM[y.family]?.[0]).join(', '))}"></i>` : `<i class="mw-emo ${x.d > t0 ? 'fut' : 'nd'}"></i>`; }).join('')}</div>`;
  const healthRow = `<div class="mw-row"><span class="mw-l">Saúde</span>${info.map(x => MARE_HEALTH[x.health] ? `<span class="mw-h" title="${esc(brDay(x.d))} · ${esc(MARE_HEALTH[x.health][1])}">${MARE_HEALTH[x.health][0]}</span>` : `<i class="mw-dot ${x.d > t0 ? 'fut' : 'nd'}"></i>`).join('')}</div>`;
  const scaleRows = Object.entries(MARE_SCALE).map(([k, [name, cols]]) => `<div class="mw-row"><span class="mw-l">${esc(name)}</span>${info.map(x => { const v = x.sc[k]; return v ? `<i class="mw-dot" style="background:${cols[v - 1]}" title="${esc(brDay(x.d))} · ${esc(name)} ${MARE_LV[v - 1]}"></i>` : `<i class="mw-dot ${x.d > t0 ? 'fut' : 'nd'}"></i>`; }).join('')}</div>`).join('');
  const top = Object.entries(fams).sort((x, y) => y[1] - x[1])[0];
  const tags = [top ? `<span class="tag" style="background:${MARE_FAM[top[0]][1]}">Mais sentida: ${esc(MARE_FAM[top[0]][0])}</span>` : '', anx ? `<span class="tag warn">${anx} crise(s) de ansiedade</span>` : reg ? '<span class="tag ok">Sem crises de ansiedade</span>' : '', conf ? `<span class="tag bad">${conf} conflito(s)</span>` : reg ? '<span class="tag ok">Sem conflitos</span>' : ''].join('');
  const body = reg ? head + emoRow + healthRow + scaleRows + `<div style="margin-top:10px">${tags}</div><p class="muted" style="font-size:11px;margin:6px 0 0">${reg} de ${days.filter(d => d <= t0).length} dias registrados</p>` : empty('Nenhum registro no Maré nesta semana.') + `<a class="btn" style="background:var(--sage2)" href="${APPS.mare.url}" target="_blank" rel="noopener">Registrar no Maré ↗</a>`;
  return card('mare', body, { span, title: 'Maré · semana' });
}
function menuCard(d, span = 's4') {
  if (!D.menu) return card('menu', errOf('menu') || empty('Carregando…'), { span });
  const it = menuItems(d), n = nutrition(d);
  if (!it.length) return card('menu', empty('Nada planejado ou registrado para hoje.'), { span });
  const planned = sum(it.filter(i => i.plan && i.status !== 'skip').map(i => kcalOf(i.plan) || 0));
  const meals = [...new Set(it.map(i => i.meal))];
  const byMeal = meals.map(m => { const xs = it.filter(i => i.meal === m), done = xs.filter(i => ['done', 'extra'].includes(i.status)).length, pend = xs.filter(i => i.status === 'pending').length; return `<div class="li"><span class="dot" style="background:${pend ? '#d77a4a' : '#4f8a5f'}"></span><span class="t"><b>${esc(m)}</b><small>${xs.map(i => esc((i.actual || i.plan)?.name || '')).filter(Boolean).slice(0, 4).join(', ')}</small></span><span class="r">${pend ? pend + ' pendente(s)' : done + ' ✓'}</span></div>`; }).join('');
  return card('menu', `<div class="kv"><div><small>Consumido</small><b>${fmt(n?.kcal)} kcal</b></div><div><small>Planejado</small><b>${fmt(planned)} kcal</b></div><div><small>Proteína</small><b>${fmt(n?.protein)} g</b></div></div><div class="list" style="margin-top:10px">${byMeal}</div>`, { span });
}
function degrauCard(d, span = 's4') {
  const H = degrau(d); if (!H) return card('degrau', errOf('degrau') || empty('Carregando…'), { span });
  if (!H.length) return card('degrau', empty('Nenhum hábito ativo.'), { span });
  return card('degrau', `<div class="list">${H.map(x => { const h = x.h, p = x.weekly ? pct(x.weekDone, x.times) : pct(x.v, x.goal); return `<div class="li"><span style="font-size:20px">${esc(h.emoji || '•')}</span><span class="t"><b>${esc(h.name)}</b>${bar(p, h.color)}<small>${x.weekly ? x.weekDone + ' de ' + x.times + ' na semana' + (x.ok ? ' · feito hoje' : '') : degrauVal(h, x.v) + ' de ' + degrauVal(h, x.goal)}</small></span><span class="r">${(x.weekly ? x.weekDone >= x.times : x.ok) ? '✓' : ''}</span></div>`; }).join('')}</div>`, { span });
}
function ritmoCard(d, span = 's4') {
  if (!D.ritmo) return card('ritmo', errOf('ritmo') || empty('Carregando…'), { span });
  const R = ritmoDay(d), plan = D.ritmo.plan?.[pd(d).getDay()];
  const acts = R.acts.map(a => `<div class="li"><span class="dot"></span><span class="t"><b>${esc(a.type === 'Outros' && a.googleName ? a.googleName : a.type)} · ${fmt(a.minutes)} min</b><small>${esc([a.km > 0 ? fmt(a.km, 2) + ' km' : '', a.kcal != null ? fmt(a.kcal) + ' kcal' : '', a.source].filter(Boolean).join(' · '))}</small></span></div>`).join('');
  const hv = R.hevy.map(h => `<div class="li"><span class="dot" style="background:#b0566a"></span><span class="t"><b>${esc(h.title || 'Treino')} · Hevy</b><small>${(h.exercises || []).length} exercício(s)</small></span></div>`).join('');
  return card('ritmo', `<div class="kv"><div><small>Passos</small><b>${fmt(R.steps)}</b></div><div><small>Calorias ativas</small><b>${fmt(R.active)}</b></div><div><small>Minutos</small><b>${fmt(R.minutes)}</b></div></div>${plan ? `<p class="muted" style="margin:10px 0 0;font-size:13px">Plano do dia: ${esc(plan)}</p>` : ''}<div class="list" style="margin-top:8px">${acts + hv || empty('Nenhuma atividade registrada.')}</div>`, { span });
}
/* Acervo: consulta o Gmail na hora (mesma função do Acervo, só leitura) e soma com o que o Acervo guardou */
const ACV = { t: 0, busy: false, daily: null, err: '' };
async function acervoLive(force) {
  if (ACV.busy || (!force && Date.now() - ACV.t < 5 * 60000) || !user) return;
  ACV.busy = true;
  try {
    const { data } = await sb.auth.getSession();
    const r = await fetch(SB + '/functions/v1/acervo-gmail', { method: 'POST', headers: { apikey: KEY, Authorization: 'Bearer ' + data?.session?.access_token, 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'sync', from: addDays(today(), -7), to: today() }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw Error(j.error || 'Falha ao consultar o Gmail');
    ACV.daily = j.daily || {}; ACV.err = '';
  } catch (e) { ACV.err = e.message; }
  ACV.t = Date.now(); ACV.busy = false; render();
}
const INBOX = { cache: {}, busy: {}, open: false };
async function inboxLoad(d, force) {
  const c = INBOX.cache[d];
  if (INBOX.busy[d] || (!force && c && Date.now() - c.t < 5 * 60000)) return;
  INBOX.busy[d] = true;
  try {
    const { data } = await sb.auth.getSession();
    const r = await fetch(SB + '/functions/v1/mirante-gmail', { method: 'POST', headers: { apikey: KEY, Authorization: 'Bearer ' + data?.session?.access_token, 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'inbox', day: d }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw Error(j.error || 'Falha ao ler o Gmail');
    INBOX.cache[d] = { t: Date.now(), list: j.messages || [], more: j.more || 0 };
  } catch (e) { INBOX.cache[d] = { t: Date.now(), err: e.message, list: c?.list }; }
  INBOX.busy[d] = false; render();
}
function inboxHtml(d) {
  const c = INBOX.cache[d];
  if (!c) { inboxLoad(d); return empty('Lendo sua caixa de entrada…'); }
  if (Date.now() - c.t > 5 * 60000) inboxLoad(d);
  if (!c.list) return `<div class="err">${esc(c.err || 'Não consegui ler o Gmail.')}</div>`;
  if (!c.list.length) return empty(d === today() ? 'Nenhum e-mail chegou hoje.' : 'Nenhum e-mail neste dia.');
  const tone = { 'na caixa': 'warn', 'arquivado': 'ok', 'excluído': 'ok', 'marcado': 'ok' };
  const shown = INBOX.open ? c.list : c.list.slice(0, 6);
  return `<div class="list inbox">${shown.map(m => `<a class="li" href="https://mail.google.com/mail/u/0/#all/${encodeURIComponent(m.thread)}" target="_blank" rel="noopener"><span class="dot" style="background:${m.unread ? 'var(--sage)' : 'transparent'};border:1px solid ${m.unread ? 'var(--sage)' : 'var(--line)'}"></span><span class="t"><b style="font-weight:${m.unread ? 700 : 500}">${esc(m.from)}</b><small class="subj">${esc(m.subject)}</small></span><span class="r">${timeOf(m.at)}<br><span class="tag ${tone[m.status] || ''}" style="margin:2px 0 0">${esc(m.status)}</span></span></a>`).join('')}</div>${c.list.length > 6 ? `<button class="ghost" data-act="inbox-toggle" style="padding:6px 0;color:var(--sage);font-size:13px">${INBOX.open ? 'Mostrar menos' : 'Ver todos os ' + c.list.length + (c.more ? '+' : '')}</button>` : ''}`;
}
function acervoDay(S, k) {
  const v = ACV.daily?.[k], saved = S?.daily?.[k];
  if (!v) return saved || null;
  const extra = Math.min(v.received - v.treated, Number(saved?.manualExtra || 0));
  return { ...v, treated: v.treated + extra };
}
function acervoCard(d, span = 's4') {
  const S = D.acervo; if (!S) return card('acervo', errOf('acervo') || empty('Carregando…'), { span });
  if (d >= addDays(today(), -7)) acervoLive();
  const day = acervoDay(S, d), w0 = monday(d);
  const pendDay = day ? Math.max(0, num(day.received) - num(day.treated)) : null;
  const before = Array.from({ length: 7 }, (_, i) => addDays(d, -(i + 1))).map(k => acervoDay(S, k)).filter(Boolean).reduce((t, x) => t + Math.max(0, num(x.received) - num(x.treated)), 0);
  const old = k => S.backlog?.start && k >= S.backlog.start ? Number(S.backlog.days?.[k] || 0) : Number(S.entries?.[k] || 0);
  const keys = [...new Set([...Object.keys(S.entries || {}), ...Object.keys(S.backlog?.days || {})])];
  const wk = sum(keys.filter(k => k >= w0 && k <= addDays(w0, 6)).map(old));
  const ready = S.backlog?.phase === 'ready', tot = ready ? S.backlog.total : S.baseline, tr = ready ? S.backlog.treated : sum(keys.filter(k => k.startsWith(String(S.year))).map(old));
  const live = ACV.daily?.[d] ? 'agora há pouco' : day?.syncedAt ? 'às ' + timeOf(day.syncedAt) : '';
  const head = day ? `<div class="acv"><div class="acv-big ${pendDay ? 'warn' : 'ok'}"><b>${fmt(pendDay)}</b><span>${pendDay ? 'falta' + (pendDay === 1 ? '' : 'm') + ' triar' : 'tudo triado ✓'}</span></div><div class="kv" style="margin:0;flex:1"><div><small>Recebidos ${d === today() ? 'hoje' : 'no dia'}</small><b>${fmt(day.received)}</b></div><div><small>Tratados</small><b>${fmt(day.treated)}</b></div></div></div>${bar(pct(num(day.treated), num(day.received) || 1))}<small class="muted">${num(day.received) ? Math.round(pct(num(day.treated), num(day.received))) + '% tratados' : 'Nenhum e-mail novo'}${live ? ' · Gmail consultado ' + live : ''}</small>`
    : (ACV.busy ? empty('Consultando o Gmail…') : empty(ACV.err ? 'Não consegui consultar o Gmail: ' + ACV.err : 'Sem triagem registrada neste dia.'));
  return card('acervo', `<div class="agday" style="margin-top:0">Caixa de entrada · ${d === today() ? 'chegou hoje' : esc(brDay(d))}</div>${inboxHtml(d)}<div class="agday" style="margin-top:14px">Triagem</div>${head}${before ? `<p style="margin:10px 0 0;font-size:13.5px"><span class="tag warn">${fmt(before)} sem triar</span> nos 7 dias anteriores</p>` : ''}
  <div style="margin-top:12px"><small>E-mails antigos nesta semana</small>${bar(pct(wk, S.goal))}<small>${fmt(wk)} de ${fmt(S.goal)} da meta semanal</small></div>
  <div style="margin-top:10px"><small>Acervo antigo</small>${bar(pct(tr, tot))}<small>${fmt(tr)} de ${fmt(tot)} e-mails tratados</small></div>`, { span });
}

function acervoWeekCard(a, span = 's4') {
  const S = D.acervo, T = 'Acervo · e-mails da semana'; if (!S) return card('acervo', errOf('acervo') || empty('Carregando…'), { span, title: T });
  const days = Array.from({ length: 7 }, (_, i) => addDays(a, i)), t0 = today();
  const old = k => S.backlog?.start && k >= S.backlog.start ? Number(S.backlog.days?.[k] || 0) : Number(S.entries?.[k] || 0);
  const keys = [...new Set([...Object.keys(S.entries || {}), ...Object.keys(S.backlog?.days || {})])];
  const wk = sum(keys.filter(k => k >= a && k <= days[6]).map(old)), goal = num(S.goal) || 0, hit = goal && wk >= goal;
  const daysLeft = days.filter(d => d >= t0).length, perDay = goal && !hit && daysLeft ? Math.ceil((goal - wk) / daysLeft) : 0;
  let zer = 0, past = 0;
  const cells = days.map(d => {
    const lab = `<small>${SEM[pd(d).getDay()].slice(0, 3)}</small>`;
    if (d > t0) return `<div class="ac-day fut">${lab}<span>·</span></div>`;
    past++; const x = acervoDay(S, d);
    if (!x) return `<div class="ac-day nd" title="${esc(brDay(d))}: sem registro">${lab}<span>—</span></div>`;
    const pend = Math.max(0, num(x.received) - num(x.treated)); if (!pend) zer++;
    return pend ? `<div class="ac-day bad" title="${esc(brDay(d))}: ${pend} e-mail(s) ficaram sem triar">${lab}<span>${pend}</span></div>` : `<div class="ac-day ok" title="${esc(brDay(d))}: caixa zerada">${lab}<span>✓</span></div>`;
  }).join('');
  const oldH = goal ? `<div class="ac-blk"><div class="ac-h"><b>🗂️ Limpar e-mails antigos</b>${hit ? '<span class="tag ok">Meta batida ✓</span>' : ''}</div><div class="ac-big"><b>${fmt(wk)}</b> de ${fmt(goal)} nesta semana</div>${bar(pct(wk, goal), '#4f8a5f')}<small class="muted">${hit ? 'Você já limpou tudo o que tinha planejado para a semana.' : `Faltam ${fmt(goal - wk)}${perDay ? ` · cerca de ${fmt(perDay)} por dia até domingo` : ''}.`}</small></div>` : '';
  const boxH = `<div class="ac-blk"><div class="ac-h"><b>📥 Zerar a caixa de entrada</b>${past && zer === past ? '<span class="tag ok">Todo dia ✓</span>' : ''}</div><div class="ac-days">${cells}</div><small class="muted">✓ = triou tudo que chegou · número = e-mails que ficaram sem triar. Zerou em ${zer} de ${past} dia(s).</small></div>`;
  return card('acervo', oldH + boxH, { span, title: T });
}
function weekBars(a, vals, fmtv, color) {
  const days = Array.from({ length: 7 }, (_, i) => addDays(a, i)), mx = Math.max(1, ...vals.map(v => v || 0));
  return `<div class="bw-bars" style="--bc:${color}">${days.map((d, i) => `<div class="bw-bar${d === today() ? ' today' : ''}" title="${esc(brDay(d))} · ${vals[i] == null ? 'sem registro' : fmtv(vals[i])}"><i style="height:${vals[i] ? Math.max(6, vals[i] / mx * 100) : 0}%"></i><small>${SEM[pd(d).getDay()].slice(0, 1).toUpperCase()}</small></div>`).join('')}</div>`;
}
function pixelWeekCard(a, span = 's6') {
  const T = 'Pixel · semana'; if (!D.pixelDays) return card('pixel', errOf('pixelDays') || empty('Carregando…'), { span, title: T });
  const days = Array.from({ length: 7 }, (_, i) => addDays(a, i));
  const ent = D.pixelEntries || [], games = new Map(ent.filter(e => e.kind === 'game').map(e => [e.data?.package, e.data?.name])), goals = new Map(ent.filter(e => e.kind === 'goal').map(e => [e.data?.package, Number(e.data?.minutes)]));
  const dayTot = d => { const r = D.pixelDays.filter(x => x.day === d); return r.length ? sum(r.map(x => x.total)) : null; };
  const vals = days.map(dayTot), had = vals.filter(v => v != null), tot = sum(had), avg = had.length ? tot / had.length : null;
  const prevV = days.map(d => dayTot(addDays(d, -7))).filter(v => v != null), prevAvg = prevV.length ? sum(prevV) / prevV.length : null;
  if (!had.length) return card('pixel', empty('O celular ainda não enviou o tempo de tela desta semana.'), { span, title: T });
  const m = new Map(), perDay = {};
  D.pixelDays.filter(x => x.day >= a && x.day <= days[6]).forEach(r => (r.apps || []).forEach(x => { const o = m.get(x.package) || { pkg: x.package, name: x.name, min: 0 }; o.min += Number(x.minutes) || 0; m.set(x.package, o); const k = x.package + '|' + r.day; perDay[k] = (perDay[k] || 0) + (Number(x.minutes) || 0); }));
  const apps = [...m.values()].sort((x, y) => y.min - x.min), mx = apps[0]?.min || 1;
  const nice = x => games.get(x.pkg) || String(x.name || x.pkg).replace(/^\w/, c => c.toUpperCase());
  const gaming = sum(apps.filter(x => games.has(x.pkg)).map(x => x.min));
  const goalRows = [...goals.entries()].filter(([, g]) => g > 0).map(([pkg, g]) => { const ds = days.filter((d, i) => vals[i] != null), ok = ds.filter(d => (perDay[pkg + '|' + d] || 0) <= g).length; const ap = apps.find(x => x.pkg === pkg) || { pkg, name: pkg }; return `<span class="tag ${ok === ds.length ? 'ok' : 'warn'}">${esc(nice(ap))}: meta em ${ok}/${ds.length} dias</span>`; }).join('');
  const body = `<div class="kv" style="margin-top:0"><div><small>Na semana</small><b>${hm(tot)}</b></div><div><small>Jogos</small><b>${hm(gaming)}</b></div></div>`
    + (prevAvg != null ? `<p class="muted" style="font-size:12px;margin:6px 0 0">${Math.abs(avg - prevAvg) < 5 ? 'Parecido com a semana passada' : hm(Math.abs(avg - prevAvg)) + ' por dia ' + (avg > prevAvg ? 'a mais' : 'a menos') + ' que a semana passada'}</p>` : '')
    + weekBars(a, vals, hm, '#8463c4')
    + apps.slice(0, 5).map(x => `<div class="pxrow"><span>${esc(nice(x))}</span><b>${hm(x.min)}</b></div><div class="bar" style="margin:2px 0 7px"><i style="width:${x.min / mx * 100}%;background:#8463c4"></i></div>`).join('')
    + (goalRows ? `<div style="margin-top:6px">${goalRows}</div>` : '');
  return card('pixel', body, { span, title: T });
}
function estanteWeekCard(a, span = 's6') {
  const T = 'Estante · semana'; if (!D.lume) return card('estante', errOf('lume') || empty('Carregando…'), { span, title: T });
  const S = estante(), b = addDays(a, 6), inW = x => x.date >= a && x.date <= b;
  const L = S.logs.filter(inW), P = S.plans.filter(inW);
  const read = sum(L.map(l => +l.pages || 0)), plan = sum(P.map(p => +p.pages || 0)), daysRead = new Set(L.filter(l => +l.pages > 0).map(l => l.date)).size;
  const ids = [...new Set([...P.map(p => p.bookId), ...L.map(l => l.bookId)])].filter(id => S.books[id]);
  const rows = ids.map(id => { const bk = S.books[id], r = sum(L.filter(l => l.bookId === id).map(l => +l.pages || 0)), p = sum(P.filter(x => x.bookId === id).map(x => +x.pages || 0)), totp = S.total(id); return { bk, r, p, totp }; })
    .sort((x, y) => y.p - x.p || y.r - x.r);
  const tile = ({ bk, r, p, totp }) => { const cover = safeUrl(bk.cover), ok = p && r >= p;
    return `<div class="ewk${ok ? ' ok' : ''}">${cover ? `<img src="${esc(cover)}" alt="" loading="lazy">` : `<span class="nocover">${esc((bk.title || '?').slice(0, 1))}</span>`}<div class="t"><b>${esc(bk.title)}</b><div class="ewk-n"><span>Li <b>${r}</b>${p ? ' de ' + p : ''} pág.</span><span>${p ? (ok ? '✅' : Math.round(pct(r, p)) + '%') : 'sem plano'}</span></div>${bar(p ? pct(r, p) : 0, '#c9921a')}<small>${bk.pages ? 'Página ' + totp + ' de ' + bk.pages + ' · ' + Math.round(pct(totp, bk.pages)) + '%' + (totp >= bk.pages ? ' · terminado ✓' : '') : esc(bk.author || '')}</small></div></div>`; };
  const head = `<div class="kv" style="margin-top:0"><div><small>Li na semana</small><b>${read} pág.</b></div><div><small>Planejei</small><b>${plan ? plan + ' pág.' : '—'}</b></div></div>${plan ? `<div style="margin:8px 0 10px">${bar(pct(read, plan), '#c9921a')}<small>${read >= plan ? 'Plano da semana cumprido ✓' : Math.round(pct(read, plan)) + '% do planejado · faltam ' + (plan - read) + ' páginas'}</small></div>` : ''}`;
  return card('estante', head + (rows.length ? `<div class="ewks">${rows.map(tile).join('')}</div>` : empty('Nenhum livro planejado ou lido nesta semana.')), { span, title: T });
}
function pautaWeekCard(a, span = 's12', end = null) {
  const P = D.pauta, T = end ? 'Pauta · postagens do mês' : 'Pauta · postagens da semana'; if (!P) return card('pauta', errOf('pauta') || empty('Carregando…'), { span, title: T });
  const b = end || addDays(a, 6), posts = (P.posts || []).filter(p => p.status === 'publicado' && p.date >= a && p.date <= b).sort((x, y) => x.date.localeCompare(y.date) || String(x.created || '').localeCompare(String(y.created || '')));
  const chCount = {}; posts.forEach(p => (p.channels || []).forEach(c => chCount[c] = (chCount[c] || 0) + 1));
  const items = posts.map(p => {
    const media = (D.pautaMedia || []).filter(m => m.post_id === p.id).sort((x, y) => String(x.created_at).localeCompare(String(y.created_at))), m = media[0];
    const thumb = m?.thumb && /^data:image\/(png|jpe?g|webp|gif);base64,/.test(m.thumb) ? m.thumb : '';
    const title = p.title || (p.text ? p.text.split('\n')[0].slice(0, 80) : '') || 'Post';
    const shot = m ? (m.drive_id && /^[A-Za-z0-9_-]+$/.test(m.drive_id) ? `<img data-drive="${esc(m.drive_id)}" alt=""${thumb ? ` src="${thumb}"` : ''}>` : `<img src="${thumb}" alt="">`) : `<span class="ptxt">${esc((p.text || title).slice(0, 120))}</span>`;
    return `<a class="pw-post" href="${esc(APPS.pauta.url)}" target="_blank" rel="noopener"><span class="pw-ph">${shot}${media.length > 1 ? `<i>${media.length}</i>` : ''}</span><b>${esc(title)}</b><small>${esc(brDay(p.date))}</small><span class="pw-ch">${(p.channels || []).map(c => { const C = PAUTA_CH[c] || [c, '#7d3a2a']; return `<em style="background:${C[1]}">${esc(C[0])}</em>`; }).join('')}</span></a>`;
  }).join('');
  if (items) setTimeout(hydratePhotos, 0);
  const st = (end ? pautaStatusMonth(a, end) : pautaStatus(a)) || [];
  const goals = st.length ? `<div class="pg-goals">${st.map(x => { const C = PAUTA_CH[x.c] || [PAUTA[x.c] || x.c, '#7d3a2a'], ok = x.done >= x.g.target; return `<div class="pg-g${ok ? ' ok' : ''}" title="${esc(C[0])}: ${x.done} de ${x.g.target} ${x.g.period === 'week' ? 'na semana' : 'no mês'}${x.g.base ? ' (' + x.g.base + ' por semana)' : ''}${x.plan ? ' · ' + x.plan + ' na fila' : ''}"><span><b style="color:${C[1]}">${esc(C[0])}</b> ${x.done}/${x.g.target}<small>${x.g.period === 'week' ? 'sem.' : 'mês'}</small>${ok ? ' ✓' : ''}</span><i><u style="width:${Math.min(100, pct(x.done, x.g.target))}%;background:${C[1]}"></u></i></div>`; }).join('')}</div>` : '';
  const head = `<div class="mhead"><b>${posts.length}</b> post(s) publicado(s) ${end ? 'no mês' : 'nesta semana'}</div>${goals}`;
  return card('pauta', head + (posts.length ? `<div class="pw-grid${end ? ' cmp' : ''}">${items}</div>` : empty(end ? 'Nenhuma postagem publicada neste mês.' : 'Nenhuma postagem publicada nesta semana.')), { span, title: T });
}
function fichCard(d, span = 's4', range = null) {
  const T = range ? 'Fichário · tarefas do mês' : 'Fichário · tarefas da semana';
  if (!D.fichario) return card('fichario', errOf('fichario') || empty('Carregando…'), { span, title: T });
  const F = fich(), w0 = range ? range[0] : monday(d), w1 = range ? range[1] : addDays(w0, 6), inWk = x => x && x >= w0 && x <= w1;
  const top = id => { let t = F.topics.find(x => x.id === id), n = 0; while (t && t.parent && n++ < 8) { const p = F.topics.find(x => x.id === t.parent); if (!p) break; t = p; } return t; };
  const all = F.F.tasks || [];
  const wk = all.filter(t => (range ? t.week && t.week >= addDays(w0, -6) && t.week <= w1 && addDays(t.week, 6) >= w0 && !t.day && !t.due : t.week === w0) || inWk(t.day) || inWk(t.due));
  const late = all.filter(t => !t.done && !wk.includes(t) && t.due && t.due < w0);
  const done = wk.filter(t => t.done).length;
  const when = t => t.day ? brDay(t.day) : t.due ? 'até ' + br(t.due) : 'na semana';
  const row = t => { const L = fichLabel(F, t), extra = L.generic ? L.sub : t.topic && top(t.topic)?.id !== t.topic ? F.name(t.topic) : ''; return `<label class="task${t.done ? ' done' : ''}"><input type="checkbox" data-act="task" data-id="${esc(t.id)}"${t.done ? ' checked' : ''}${taskBusy ? ' disabled' : ''}><span class="t"><b title="${esc(L.full)}">${esc(L.main)}</b><small>${esc(when(t))}${extra ? ' · ' + esc(extra) : ''}</small></span>${t.est ? `<span class="est">⏱ ${hm(t.est)}</span>` : ''}</label>`; };
  const A = fichAreas(F, wk, range ? 'mes' : 'semana', row);
  const body = wk.length ? `<div class="mhead"><b>${done} de ${wk.length}</b> tarefas concluídas · ${A.n} área(s)${bar(pct(done, wk.length))}</div>${A.html}` : empty('Nenhuma tarefa planejada para esta semana.');
  const lateH = late.length ? `<div class="agday" style="margin-top:12px">Atrasadas · ${late.length}</div><div class="tasks">${late.slice(0, 5).map(row).join('')}</div>` : '';
  return card('fichario', body + lateH, { span, title: T });
}
/* Camarim: fotos privadas no Google Drive, lidas com a mesma conexão do Camarim/Postal */
const DRIVE = { tok: null, exp: 0, job: null, urls: new Map(), fail: new Set() };
async function driveToken() {
  if (DRIVE.tok && Date.now() < DRIVE.exp - 30000) return DRIVE.tok;
  if (DRIVE.job) return DRIVE.job;
  DRIVE.job = (async () => {
    const { data } = await sb.auth.getSession();
    const r = await fetch(SB + '/functions/v1/postal-drive', { method: 'POST', headers: { apikey: KEY, Authorization: 'Bearer ' + data?.session?.access_token, 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'token' }) });
    const j = await r.json().catch(() => ({})); if (!r.ok) throw Error(j.error || 'Drive indisponível');
    DRIVE.tok = j.access_token; DRIVE.exp = Date.now() + 1000 * (j.expires_in || 3000); return DRIVE.tok;
  })();
  try { return await DRIVE.job; } finally { DRIVE.job = null; }
}
function hydratePhotos() {
  document.querySelectorAll('img[data-drive]').forEach(img => {
    const id = img.dataset.drive;
    if (DRIVE.urls.has(id)) { if (img.src !== DRIVE.urls.get(id)) img.src = DRIVE.urls.get(id); return; }
    if (img.dataset.loading || DRIVE.fail.has(id) || !/^[A-Za-z0-9_-]+$/.test(id)) return;
    img.dataset.loading = '1';
    (async () => {
      try {
        let t = await driveToken(), r = await fetch('https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(id) + '?alt=media', { headers: { Authorization: 'Bearer ' + t } });
        if (r.status === 401) { DRIVE.tok = null; t = await driveToken(); r = await fetch('https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(id) + '?alt=media', { headers: { Authorization: 'Bearer ' + t } }); }
        if (!r.ok) throw Error(r.status);
        DRIVE.urls.set(id, URL.createObjectURL(await r.blob()));
        document.querySelectorAll('img[data-drive="' + id + '"]').forEach(x => x.src = DRIVE.urls.get(id));
      } catch { DRIVE.fail.add(id); img.closest('.lookph')?.classList.add('nophoto'); }
      finally { delete img.dataset.loading; }
    })();
  });
}
const driveId = v => String(v || '').replace(/^drive:/, '');
const PAUTA_CH = { ig_story: ['Stories', '#c2577a'], ig_feed: ['Feed', '#8a5bb0'], li: ['LinkedIn', '#2f6f9f'], x: ['X', '#2b2b2b'] };
function lastPostCard(d, span = 's4') {
  const P = D.pauta;
  let post = '';
  if (!P) post = errOf('pauta') || empty('Carregando…');
  else {
    const p = (P.posts || []).filter(p => p.status === 'publicado' && p.date && p.date <= d).sort((a, b) => b.date.localeCompare(a.date) || String(b.created || '').localeCompare(String(a.created || '')))[0];
    if (!p) post = empty('Nenhum post publicado registrado no Pauta.');
    else {
      const media = (D.pautaMedia || []).filter(m => m.post_id === p.id).sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)));
      const m = media[0], thumb = m?.thumb && /^data:image\/(png|jpe?g|webp|gif);base64,/.test(m.thumb) ? m.thumb : '';
      const ch = (p.channels || [])[0], CHN = PAUTA_CH[ch] || ['Post', '#7d3a2a'];
      const ago = diffDays(d, p.date), when = ago === 0 ? 'hoje' : ago === 1 ? 'ontem' : 'há ' + ago + ' dias';
      const title = p.title || (p.text ? p.text.split('\n')[0].slice(0, 80) : '') || 'Post';
      const text = p.text && p.text.split('\n')[0].slice(0, 80) !== title ? p.text : (p.text || '').split('\n').slice(1).join(' ');
      const shot = m ? (m.drive_id && /^[A-Za-z0-9_-]+$/.test(m.drive_id) ? `<img data-drive="${esc(m.drive_id)}" alt=""${thumb ? ` src="${thumb}"` : ''}>` : `<img src="${thumb}" alt="">`) : `<div class="phtext">${esc(text || title)}</div>`;
      const href = safeUrl(p.link) || APPS.pauta.url;
      post = `<a class="phone" href="${esc(href)}" target="_blank" rel="noopener"><span class="notch"></span><div class="screen">${shot}<div class="phtop"><span class="ava" style="background:${CHN[1]}"></span><b>${esc(CHN[0])}</b><small>${esc(when)}</small></div>${media.length > 1 ? `<div class="phbars">${media.map((_, i) => `<i class="${i ? '' : 'on'}"></i>`).join('')}</div>` : ''}<div class="phcap"><b>${esc(title)}</b>${text && m ? `<small>${esc(text.slice(0, 90))}</small>` : ''}</div></div></a>
      <div style="text-align:center;margin-top:8px">${(p.channels || []).map(c => `<span class="tag" style="background:${(PAUTA_CH[c] || ['', '#7d3a2a'])[1]}1f;color:${(PAUTA_CH[c] || ['', '#7d3a2a'])[1]}">${esc((PAUTA_CH[c] || [c])[0])}</span>`).join('')}<span class="tag">${br(p.date)}</span>${(p.tags || []).map(t => `<span class="tag">#${esc(t)}</span>`).join('')}</div>`;
      setTimeout(hydratePhotos, 0);
    }
  }
  return card('pauta', post + pixelHtml(d), { span, title: 'Última postagem' });
}
function pixelHtml(d) {
  const A = APPS.pixel, head = `<a class="hd sub" href="${A.url}" target="_blank" rel="noopener"><img src="${esc(A.icon)}" alt=""><b>Pixel · tempo de tela</b><span class="go">Abrir ↗</span></a>`;
  if (!D.pixelDays) return head + (errOf('pixelDays') || empty('Carregando…'));
  const rows = D.pixelDays.filter(x => x.day === d);
  if (!rows.length) return head + empty(d === today() ? 'O celular ainda não enviou o tempo de tela de hoje.' : 'Sem tempo de tela neste dia.');
  const ent = D.pixelEntries || [], games = new Map(ent.filter(e => e.kind === 'game').map(e => [e.data?.package, e.data?.name])), goals = new Map(ent.filter(e => e.kind === 'goal').map(e => [e.data?.package, Number(e.data?.minutes)]));
  const m = new Map(); rows.forEach(r => (r.apps || []).forEach(x => { const o = m.get(x.package) || { pkg: x.package, name: x.name, min: 0 }; o.min += Number(x.minutes) || 0; m.set(x.package, o); }));
  const apps = [...m.values()].sort((a, b) => b.min - a.min), total = sum(rows.map(r => r.total)), gaming = sum(apps.filter(a => games.has(a.pkg)).map(a => a.min));
  const nice = a => games.get(a.pkg) || String(a.name || a.pkg).replace(/^\w/, c => c.toUpperCase());
  const max = apps[0]?.min || 1, last = rows.map(r => r.received_at).sort().at(-1);
  const wk = D.pixelDays.filter(x => x.day > addDays(d, -7) && x.day <= d), avg = wk.length ? sum(wk.map(x => x.total)) / new Set(wk.map(x => x.day)).size : null;
  return head + `<div class="kv" style="margin-top:0"><div><small>Hoje</small><b>${hm(total)}</b></div><div><small>Jogos</small><b>${hm(gaming)}</b></div>${avg != null ? `<div><small>Média 7 dias</small><b>${hm(avg)}</b></div>` : ''}</div><div style="margin-top:8px">${apps.slice(0, 5).map(a => { const g = goals.get(a.pkg), over = g && a.min > g; return `<div class="pxrow"><span>${esc(nice(a))}${g ? ` <small class="muted">/ ${hm(g)}</small>` : ''}</span><b style="${over ? 'color:var(--roseI)' : ''}">${hm(a.min)}</b></div>${bar(a.min / max * 100, over ? 'var(--roseI)' : games.has(a.pkg) ? '#8463c4' : undefined)}`; }).join('')}</div>${last ? `<small class="muted">Enviado pelo celular às ${timeOf(last)}</small>` : ''}`;
}

/* Fichário: tarefas do dia (marcar como feita grava no Fichário, com a mesma trava de versão) */
async function stateWrite(table, check, fn) {
  for (let attempt = 0; attempt < 2; attempt++) {
    const { data, error } = await sb.from(table).select('data,updated_at').eq('user_id', user.id).maybeSingle();
    if (error) throw Error(error.message);
    if (!data || !check(data.data)) throw Error('Dados em formato inesperado. Nada foi alterado.');
    const next = structuredClone(data.data); fn(next);
    const upd = await sb.from(table).update({ data: next, updated_at: new Date().toISOString() }).eq('user_id', user.id).eq('updated_at', data.updated_at).select('updated_at').maybeSingle();
    if (upd.error) throw Error(upd.error.message);
    if (upd.data) return next;
  }
  throw Error('Os dados foram alterados ao mesmo tempo em outro lugar. Tente de novo.');
}
let taskBusy = false;
async function toggleTask(id, done) {
  if (taskBusy) return; taskBusy = true;
  const prev = D.fichario;
  D.fichario = { ...prev, tasks: (prev.tasks || []).map(t => t.id === id ? { ...t, done } : t) }; render();
  try { D.fichario = await stateWrite('fichario_state', s => s?.version === 1 && Array.isArray(s.tasks), s => { const t = s.tasks.find(x => x.id === id); if (!t) throw Error('Tarefa não encontrada.'); t.done = done; }); writeCache(); }
  catch (e) { D.fichario = prev; flash({ ok: false, m: 'Não consegui atualizar a tarefa: ' + e.message }); }
  taskBusy = false; render();
}
function fichTasksCard(d, span = 's6') {
  if (!D.fichario) return card('fichario', errOf('fichario') || empty('Carregando…'), { span, title: 'Fichário · tarefas do dia' });
  const F = fich(), col = id => F.topics.find(t => t.id === id)?.color || '#8c716a';
  const tasks = (F.F.tasks || []).filter(t => t.day === d || (t.due === d && !t.day));
  const late = (F.F.tasks || []).filter(t => !t.done && !tasks.includes(t) && ((t.due && t.due < d) || (t.day && t.day < d && t.week === monday(d))));
  const done = tasks.filter(t => t.done), est = sum(tasks.map(t => t.est || 0)), estLeft = sum(tasks.filter(t => !t.done).map(t => t.est || 0)), studied = F.minutes(null, d, d);
  const row = t => {
    const L = fichLabel(F, t), small = [L.sub, t.due && t.due !== d ? 'prazo ' + br(t.due) : t.due === d ? 'prazo hoje' : ''].filter(Boolean).join(' · ');
    return `<label class="task${t.done ? ' done' : ''}"><input type="checkbox" data-act="task" data-id="${esc(t.id)}"${t.done ? ' checked' : ''}${taskBusy ? ' disabled' : ''}><span class="t"><b title="${esc(L.full)}"><span style="color:${esc(col(t.topic))}">●</span> ${esc(L.main)}</b>${small ? `<small>${esc(small)}</small>` : ''}</span><span class="est">${t.est ? '⏱ ' + hm(t.est) : '<span class="muted">sem tempo</span>'}</span></label>`;
  };
  const head = tasks.length ? `<div class="kv kv3" style="margin-top:0"><div><small>Previsto</small><b>${est ? hm(est) : '—'}</b></div><div><small>Falta</small><b>${est ? hm(estLeft) : '—'}</b></div><div><small>Estudado</small><b>${hm(studied)}</b></div></div><div class="thinbar" title="${done.length} de ${tasks.length} concluídas"><i style="width:${pct(done.length, tasks.length)}%"></i></div>` : '';
  const body = tasks.length ? fichAreas(F, tasks, 'dia', row).html : empty(d === today() ? 'Nenhuma tarefa planejada para hoje.' : 'Nenhuma tarefa planejada neste dia.');
  const lateH = late.length ? `<div class="agday" style="margin-top:12px">Atrasadas · ${late.length}</div><div class="tasks">${late.slice(0, 4).map(row).join('')}</div>` : '';
  return card('fichario', head + body + lateH + (tasks.some(t => !t.est) ? `<p class="muted" style="font-size:12px;margin:8px 0 0">O tempo previsto de cada tarefa se define no Fichário, ao editar a tarefa.</p>` : ''), { span, title: 'Fichário · tarefas do dia' });
}
// Cores do look lidas no Camarim, por cima da foto. Só vale para a foto que foi lida.
function lookCores(l, foto, nomes) {
  const hx = c => /^#[0-9a-f]{6}$/i.test(c?.hex || '') ? c.hex : '', cs = (Array.isArray(l.cores) ? l.cores : []).filter(hx).slice(0, 4);
  if (!cs.length || !foto || (l.coresFoto && driveId(l.coresFoto) !== foto)) return '';
  return `<span class="lkc${nomes ? ' nm' : ''}" role="img" aria-label="Cores do look: ${esc(cs.map(c => c.nome).join(', '))}">${nomes ? `<span class="lkn">${cs.map(c => `<span>${esc(c.nome)}<small>${esc(hx(c).toUpperCase())}</small></span>`).join('')}</span>` : ''}<span class="lkb">${cs.map(c => `<span style="background:${hx(c)};--t:${(15 + Math.min(.7, Number(c.pct) || 0) * 25).toFixed(1)}cqw"></span>`).join('')}</span></span>`;
}
function camarimWeekCard(a, span = 's6', end = null) {
  const T = end ? 'Camarim · looks do mês' : 'Camarim · looks da semana'; if (!D.camarim) return card('camarim', errOf('camarim') || empty('Carregando…'), { span, title: T });
  const b = end || addDays(a, 6), byId = Object.fromEntries(D.camarim.map(r => [r.id, r.data || {}]));
  const looks = D.camarim.filter(r => r.kind === 'looks' && r.data?.date >= a && r.data?.date <= b && !r.data?.deleted).map(r => r.data).sort((x, y) => x.date.localeCompare(y.date));
  if (!looks.length) return card('camarim', empty(end ? 'Nenhum look registrado neste mês.' : 'Nenhum look registrado nesta semana.'), { span, title: T });
  const photoOf = l => { const own = (l.photos || []).map(driveId).filter(Boolean); if (own.length) return own[Number(l.cover) || 0] || own[0]; return (l.pieces || []).map(p => driveId((byId[p]?.photos || [])[0])).filter(Boolean)[0] || ''; };
  setTimeout(hydratePhotos, 0);
  return card('camarim', `<div class="mhead"><b>${looks.length}</b> look(s) ${end ? 'no mês' : 'na semana'}</div><div class="pw-grid${end ? ' cmp' : ''}">${looks.map(l => { const ph = photoOf(l); return `<a class="pw-post" href="${esc(APPS.camarim.url)}" target="_blank" rel="noopener"><span class="pw-ph">${ph ? `<img data-drive="${esc(ph)}" alt="">${lookCores(l, ph)}` : '<span style="font-size:28px">👗</span>'}</span><b>${esc(l.name || 'Look')}</b><small>${esc(brDay(l.date))}${l.rating ? ' · ' + esc(l.rating) + '/10' : ''}</small>${l.occasion || l.category ? `<small>${esc([l.occasion, l.category].filter(Boolean).join(' · '))}</small>` : ''}</a>`; }).join('')}</div>`, { span, title: T });
}
function camarimCard(d, span = 's4') {
  if (!D.camarim) return card('camarim', errOf('camarim') || empty('Carregando…'), { span });
  const byId = Object.fromEntries(D.camarim.map(r => [r.id, r.data || {}]));
  const looks = D.camarim.filter(r => r.kind === 'looks' && r.data?.date === d && !r.data?.deleted).map(r => r.data);
  if (!looks.length) { const next = D.camarim.filter(r => r.kind === 'looks' && r.data?.date > d).sort((a, b) => a.data.date.localeCompare(b.data.date))[0]; return card('camarim', empty('Nenhum look marcado para hoje.') + (next ? `<p class="muted" style="font-size:13px">Próximo look: ${esc(next.data.name)} em ${br(next.data.date)}</p>` : ''), { span, title: 'Look do dia' }); }
  const photosOf = l => { const own = (l.photos || []).map(driveId).filter(Boolean); if (own.length) { const c = Number(l.cover) || 0; return [own[c] || own[0]]; } return (l.pieces || []).map(p => driveId((byId[p]?.photos || [])[0])).filter(Boolean).slice(0, 4); };
  const frame = (l, big) => { const ph = photosOf(l); return `<div class="look${big ? ' big' : ''}"><div class="lookph${ph.length > 1 ? ' collage' : ''}${ph.length ? '' : ' nophoto'}">${ph.map(id => `<img data-drive="${esc(id)}" alt="">`).join('')}<span class="lookempty">👗</span>${ph.length === 1 ? lookCores(l, ph[0], big) : ''}</div><div class="lookinfo"><b>${esc(l.name || 'Look')}</b><small>${esc([l.occasion, l.category, l.rating ? l.rating + '/10' : ''].filter(Boolean).join(' · '))}</small>${big && (l.pieces || []).length ? `<div style="margin-top:4px">${l.pieces.map(p => `<span class="tag">${esc(byId[p]?.name || 'peça')}</span>`).join('')}</div>` : ''}</div></div>`; };
  setTimeout(hydratePhotos, 0);
  return card('camarim', looks.length === 1 ? frame(looks[0], true) : `<div class="looks">${looks.map(l => frame(l, false)).join('')}</div>`, { span, title: looks.length > 1 ? 'Looks do dia · ' + looks.length : 'Look do dia' });
}

function estanteCard(d, span = 's4') {
  if (!D.lume) return card('estante', errOf('lume') || empty('Carregando…'), { span, title: 'Estante · leitura do dia' });
  const S = estante(), plans = S.plans.filter(p => p.date === d);
  const books = [...new Map(Object.values(S.books).map(b => [b._id, b])).values()];
  const planned = [...new Set(plans.map(p => p.bookId))].map(id => S.books[id]).filter(Boolean);
  const readToday = b => S.actual(b._id, d) || S.actual(b.id, d);
  const others = books.filter(b => b.status === 'Lendo' && !planned.includes(b)).sort((x, y) => (readToday(y) ? 1 : 0) - (readToday(x) ? 1 : 0) || S.total(y._id) / (y.pages || 1) - S.total(x._id) / (x.pages || 1));
  const reading = others.filter((b, i) => readToday(b) || planned.length + i < 2);
  const goalAll = sum(plans.map(p => p.pages)), doneAll = sum(plans.map(p => Math.min(p.pages, S.actual(p.bookId, d)))), readAll = sum(S.logs.filter(l => l.date === d).map(l => l.pages));
  const row = (b, isPlan) => {
    const id = b._id || b.id, goal = sum(plans.filter(p => p.bookId === id || p.bookId === b.id).map(p => p.pages)), done = S.actual(id, d) || S.actual(b.id, d), tot = S.total(id) || S.total(b.id), cover = safeUrl(b.cover);
    return `<div class="book">${cover ? `<img src="${esc(cover)}" alt="" loading="lazy">` : `<span class="nocover">${esc((b.title || '?').slice(0, 1))}</span>`}<div class="t"><b>${esc(b.title)}</b><small>${esc(b.author || '')}</small>${isPlan ? `<div class="bk-goal${done >= goal ? ' ok' : ''}"><span>Meta de hoje</span><b>${done} / ${goal} pág.</b></div>${bar(pct(done, goal), done >= goal ? '#94680c' : '#c9921a')}` : (done ? `<div class="bk-goal"><span>Lido hoje</span><b>${done} pág.</b></div>` : '')}${b.pages ? `<small>Página ${tot} de ${b.pages} · ${Math.round(pct(tot, b.pages))}% do livro</small>` : ''}</div></div>`;
  };
  const head = goalAll ? `<div class="kv" style="margin-top:0"><div><small>Meta do dia</small><b>${goalAll} pág.</b></div><div><small>Lidas</small><b>${readAll} pág.</b></div><div><small>Status</small><b>${doneAll >= goalAll ? 'Meta batida ✓' : 'Faltam ' + (goalAll - doneAll)}</b></div></div>` : (readAll ? `<div class="kv" style="margin-top:0"><div><small>Lidas hoje</small><b>${readAll} pág.</b></div></div>` : '');
  const list = planned.map(b => row(b, true)).join('') + reading.map(b => row(b, false)).join('');
  return card('estante', head + (list ? `<div class="books">${list}</div>` : empty('Nenhum livro em leitura nem meta para hoje.')) + (!plans.length && reading.length ? '<p class="muted" style="font-size:12px;margin:8px 0 0">Sem meta de páginas para hoje no Estante.</p>' : ''), { span, title: 'Estante · leitura do dia' });
}
function viewDia() {
  const d = ref;
  return `<div class="grid">${safe(heroDia, d)}${safe(pinCard, d, true)}${safe(tilesDia, d)}${safe(mareCard, d)}
  ${agendaCard(d, d)}${safe(todoistCard, 'dia', d, d, 's4')}${quickDia(d)}
  ${safe(bolsoCard_, d, 's8')}${safe(lastPostCard, d, 's4 tall')}${safe(acervoCard, d, 's8')}
  ${safe(camarimCard, d, 's4')}${safe(estanteCard, d, 's4')}
  ${safe(fichTasksCard, d, 's4')}</div>`;
}











/* ---------- SEMANA ---------- */
function grifoQuotes(a, b) { return rowsP(D.grifo).filter(q => q.text && q.marked >= a && q.marked <= b); }
let quoteBusy = false;
function heroPool(a) {
  const last = grifoQuotes(addDays(a, -7), addDays(a, -1));
  return last.length ? { list: last, last: true } : { list: rowsP(D.grifo).filter(q => q.text).sort((x, y) => String(y.marked || '').localeCompare(String(x.marked || ''))), last: false };
}
function monthPool(a) {
  const pm = addDays(a, -1).slice(0, 7), last = grifoQuotes(pm + '-01', addDays(a, -1));
  return last.length ? { list: last, last: true } : { list: rowsP(D.grifo).filter(q => q.text).sort((x, y) => String(y.marked || '').localeCompare(String(x.marked || ''))), last: false };
}
function moonsOfMonth(a, b) {
  const C = window.AstralCalc; if (!C?.moonQuarters) { if (D.astral?.profile !== undefined) loadAstral(); return null; }
  try { return C.moonQuarters(new Date(pd(a).getFullYear(), pd(a).getMonth(), 1), new Date(pd(b).getFullYear(), pd(b).getMonth(), pd(b).getDate() + 1)); } catch { return null; }
}
function heroSemana(a, b) {
  const P = heroPool(a), all = P.list, pick = D.mirante?.quoteWeek?.[a];
  const q = all.find(x => (x.id || x._id) === pick) || all[seeded(a, all.length)];
  if (q && pick !== (q.id || q._id) && a <= today()) pickRemember('quoteWeek', a, q.id || q._id);
  if (!q) return `<section class="card hero s8"><div class="eyebrow">Semana de ${br(a)} a ${br(b)}</div><div class="quote">Uma semana de cada vez.</div><div class="meta">Marque frases no Grifo para vê-las aqui.</div>${deco}</section>`;
  const swap = all.length > 1 ? `<button class="btn" style="background:#fff9;margin-left:8px" data-act="quote-swap" data-week="${a}" data-cur="${esc(q.id || q._id)}"${quoteBusy ? ' disabled' : ''}>↻ Trocar frase</button>` : '';
  return `<section class="card hero s8"><div class="eyebrow">Grifo · ${P.last ? 'frase da semana passada' + (all.length > 1 ? ' · ' + all.length + ' marcadas' : '') : 'nenhuma frase na semana passada · uma das suas frases'}</div><div class="quote${q.text.length > 140 ? ' sm' : ''}">“${esc(q.text)}”</div><div class="meta">${esc([q.author, q.title].filter(Boolean).join(' · '))}${q.marked ? ' · ' + esc(br(q.marked)) : ''}</div><div style="display:flex;flex-wrap:wrap;gap:8px;position:relative;z-index:1"><a class="btn" href="${APPS.grifo.url}" target="_blank" rel="noopener">Abrir o Grifo ↗</a>${swap}</div>${deco}</section>`;
}
async function quoteSwap(week, cur, field = 'quoteWeek') {
  const list = (field === 'quoteMonth' ? monthPool(week) : heroPool(week)).list.filter(q => (q.id || q._id) !== cur); if (!list.length || quoteBusy) return;
  const pick = list[Math.floor(Math.random() * list.length)], prev = D.mirante;
  const weeks = Object.fromEntries(Object.entries({ ...(D.mirante?.[field] || {}), [week]: pick.id || pick._id }).filter(([k]) => k >= addDays(today(), -400)));
  const data = { ...(D.mirante || {}), [field]: weeks };
  quoteBusy = true; D.mirante = data; render();
  const { error } = await sb.from('mirante_state').upsert({ user_id: user.id, data, updated_at: new Date().toISOString() });
  quoteBusy = false;
  if (error) { D.mirante = prev; flash({ ok: false, m: 'Não consegui trocar a frase: ' + error.message }); return; }
  writeCache(); render();
}
const PAUTA = { x: 'X', li: 'LinkedIn', ig_feed: 'Feed', ig_story: 'Stories' };
function pautaStatusMonth(a, b) {
  const P = D.pauta, n = diffDays(b, a) + 1; if (!P) return null;
  return Object.entries(P.goals || {}).filter(([, g]) => g && g.target > 0).map(([c, g]) => {
    const target = g.period === 'week' ? Math.round(g.target * n / 7) : g.target;
    const done = (P.posts || []).filter(p => p.status === 'publicado' && p.date >= a && p.date <= b && (p.channels || []).includes(c)).length;
    const plan = (P.posts || []).filter(p => p.status !== 'publicado' && p.date && p.date >= a && p.date <= b && (p.channels || []).includes(c)).length;
    return { c, g: { ...g, target, period: 'month', base: g.period === 'week' ? g.target : null }, done, plan };
  });
}
function pautaStatus(r) {
  const P = D.pauta; if (!P) return null;
  return Object.entries(P.goals || {}).filter(([, g]) => g && g.target > 0).map(([c, g]) => {
    const [a, b] = g.period === 'week' ? [monday(r), addDays(monday(r), 6)] : [r.slice(0, 7) + '-01', monthEnd(r.slice(0, 7))];
    const done = (P.posts || []).filter(p => p.status === 'publicado' && p.date >= a && p.date <= b && (p.channels || []).includes(c)).length;
    const plan = (P.posts || []).filter(p => p.status !== 'publicado' && p.date && p.date >= a && p.date <= b && (p.channels || []).includes(c)).length;
    return { c, g, done, plan };
  });
}
const STEPS_GOAL = 8000;
function ringSemana(a, b, month = false, span = 's4') {
  const days = month ? (() => { const o = []; for (let d = a; d <= b; d = addDays(d, 1)) o.push(d); return o; })() : Array.from({ length: 7 }, (_, i) => addDays(a, i)), t0 = today();
  const sleepGoal = (D.degrau?.habits || []).find(h => h.source === 'pausa-sono' && !h.archived)?.target || 330;
  const waterHabit = (D.degrau?.habits || []).find(h => h.source === 'gota-agua' && !h.archived)?.target || 0;
  const rows = [
    ['🌙', 'Sono', '#8463c4', d => { const m = pausaDay(d).min; return m == null ? null : m / sleepGoal; }, hm(sleepGoal)],
    ['👟', 'Passos', '#c9921a', d => { const st = num(D.ritmo?.daily?.[d]?.steps); return st == null ? null : st / STEPS_GOAL; }, fmt(STEPS_GOAL)],
    ['💧', 'Água', '#3f74b5', d => { const G = gotaDay(d), g = G.goal || waterHabit; return !g ? null : G.ml / g; }, null],
    ['🔥', 'Déficit', '#d63b3b', d => { const B = pulsoBalance(d); return B.provisional == null ? null : B.provisional > 0 ? 1 : 0.3; }, 'kcal']
  ];
  const body = rows.map(([e, n, c, f]) => {
    let ok = 0;
    const dots = days.map(d => { if (d > t0) return `<i class="fut" title="${esc(brDay(d))}"></i>`; let v = null; try { v = f(d); } catch { } if (v != null && v >= 1) ok++; const cls = v == null ? 'nd' : v >= 1 ? 'ok' : v >= .6 ? 'half' : 'low'; return `<i class="${cls}" title="${esc(brDay(d))}${v == null ? ' · sem registro' : n === 'Déficit' ? (v >= 1 ? ' · em déficit' : ' · sem déficit') : ' · ' + Math.round(v * 100) + '%'}"></i>`; }).join('');
    if (month && days.length > 200) { const byM = {}; let okD = 0; days.forEach(d => { const o = (byM[d.slice(0, 7)] ||= { n: 0, ok: 0 }); if (d > t0) return; let v = null; try { v = f(d); } catch { } o.n++; if (v != null && v >= 1) { o.ok++; okD++; } }); return `<div class="wdq wdy" style="--c:${c}"><div class="wdq-hd"><span class="wd-l">${e} ${n}</span><span class="wd-n"><b>${okD}</b> de ${days.filter(d => d <= t0).length} dias</span></div><span class="wdy-ms">${Object.entries(byM).map(([m, o]) => `<span title="${esc(MES[+m.slice(5) - 1])}: ${o.ok} de ${o.n} dias"><i class="${o.n ? '' : 'fut'}"><u style="height:${o.n ? o.ok / o.n * 100 : 0}%"></u></i><small>${MES[+m.slice(5) - 1].slice(0, 1).toUpperCase()}</small></span>`).join('')}</span></div>`; }
    if (month && days.length > 31) { const arr = dots.match(/<i[^>]*><\/i>/g) || [], byM = {}; days.forEach((d, i) => (byM[d.slice(0, 7)] ||= []).push(arr[i])); return `<div class="wdq" style="--c:${c}"><div class="wdq-hd"><span class="wd-l">${e} ${n}</span><span class="wd-n"><b>${ok}</b> de ${days.filter(d => d <= t0).length} dias</span></div><span class="wdq-ms">${Object.entries(byM).map(([m, l]) => `<span class="wdq-m"><small>${MES[+m.slice(5) - 1].slice(0, 3)}</small><span class="wd-dots">${l.join('')}</span></span>`).join('')}</span></div>`; }
    return `<div class="wd-row" style="--c:${c}"><span class="wd-l">${e} ${n}</span><span class="wd-dots">${dots}</span><span class="wd-n">${ok}/${days.filter(d => d <= t0).length}</span></div>`;
  }).join('');
  if (month) return `<section class="card ${span} wdm${days.length > 31 ? ' wdmq' : ''}"><h2 style="margin-bottom:10px">Metas do ${perName(a, b)}</h2>${body}<p class="muted" style="font-size:11px;margin:8px 0 0">${days.length > 200 ? 'Cada coluna é um mês · quanto mais cheia, mais dias você bateu a meta' : 'Cada bolinha é um dia · cheia = bateu a meta'} · o número à direita conta os dias do ${perName(a, b)} que já passaram</p></section>`;
  return `<section class="card s4"><h2 style="margin-bottom:10px">Metas da semana</h2><div class="wd-row wd-head"><span class="wd-l"></span><span class="wd-dots">${['S', 'T', 'Q', 'Q', 'S', 'S', 'D'].map((x, i) => `<b class="${days[i] === t0 ? 'today' : ''}">${x}</b>`).join('')}</span><span class="wd-n"></span></div>${body}<p class="muted" style="font-size:11px;margin:8px 0 0">Sono ${hm(sleepGoal)} · passos ${fmt(STEPS_GOAL)} · água da meta do Gota · déficit pelo Pulso</p></section>`;
}
function podioCard(a, b, span = 's7') {
  const C = D.curadoria, S = D.podio;
  if (!C && !S) return card('podio', errOf('curadoria', 'podio') || empty('Carregando…'), { span });
  const marks = S?.marks || {}, nrm = x => String(x || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const m = new Map([...(C?.events || []), ...(S?.events || [])].map(x => [x.id, x]));
  const picked = k => !!(marks[k]?.want || marks[k]?.todoist);
  const ev = [...m.values()].filter(x => !x.deleted && x.date >= a && x.date <= b && picked(x.id)).map(x => ({ ...x, td: marks[x.id]?.todoist }));
  for (const [k, v] of Object.entries(marks)) {
    if (!k.startsWith('tk:') || !(v?.want || v?.todoist)) continue;
    const parts = k.slice(3).split('|'), date = parts[2] || '', opening = parts[0].startsWith('abertura:'), sport = parts[0].replace(/^abertura:/, '');
    if (!(date >= a && date <= b)) continue;
    const hit = [...m.values()].find(x => nrm(x.title) === nrm(parts[1]) && (x.date === date || x.start === date)) || (D.temporadas?.entries || []).find(x => nrm(x.title) === parts[1] && nrm(x.sport) === sport);
    ev.push(hit ? { title: hit.title, sport: hit.sport, comp: hit.comp, watch: hit.watch, time: hit.time, date, td: v.todoist, opening } : { title: parts[1].replace(/(^|\s)\S/g, c => c.toUpperCase()), sport: sport.replace(/(^|\s)\S/g, c => c.toUpperCase()), date, td: v.todoist, opening });
  }
  ev.sort((x, y) => x.date.localeCompare(y.date) || String(x.time || '').localeCompare(String(y.time || '')));
  const body = ev.length ? `<div class="list">${ev.map(e => `<div class="li"><span class="dot" style="background:${e.td ? '#d63b3b' : '#d77a4a'}"></span><span class="t"><b>${e.opening ? 'Abertura: ' : ''}${esc(e.title)}</b><small>${esc([e.comp || e.sport, e.result || e.watch].filter(Boolean).join(' · '))}${e.td ? ' · no Todoist' : ''}</small></span><span class="r">${esc(brDay(e.date))}${e.time ? '<br>' + esc(e.time) : ''}</span></div>`).join('')}</div>` : empty('Nada marcado para ver nesta semana. No Pódio, marque "quero ver" ou adicione ao Todoist.');
  return card('podio', body, { span, title: 'Pódio · o que vou ver' });
}
let vitBusy = false, vitPersist = {};
// Mesmo algoritmo do Vitrola (index.html, vitSuggest): manter os dois iguais.
function vitSuggest(all,plans,w,thisWk,curYear,shift,exclude){let used=new Set(plans.filter(p=>p.week!==w&&(!p.suggested||p.week>=thisWk)).map(p=>p.album_id)),base=all.filter(a=>a.status!=='concluido'&&!(Number(a.release_year)>curYear)&&!used.has(a.id)&&a.id!==exclude),playable=base.filter(a=>a.spotify_url||a.youtube_url||a.listening_url),pool=(playable.length?playable:base).slice().sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);if(!pool.length)return null;let listening=pool.filter(a=>a.status==='ouvindo');if(listening.length&&!shift&&!exclude&&w===thisWk)return listening[0];let h=2166136261,k='vitrola'+w;for(let i=0;i<k.length;i++){h^=k.charCodeAt(i);h=Math.imul(h,16777619)}return pool[((h>>>0)+(shift||0))%pool.length]}
function vitWeekPick(a) {
  const all = D.discos || [], plans = D.vitPlans || [], row = plans.find(p => p.week === a), ra = row && all.find(d => d.id === row.album_id);
  const x = ra || vitSuggest(all, plans, a, monday(today()), new Date().getFullYear(), 0);
  return { x, programmed: !!(ra && !row.suggested), row };
}
async function vitPersistSugg(a, id) {
  if (vitPersist[a] || !user) return; vitPersist[a] = 1;
  try {
    const r = await sb.from('discos_week_plans').upsert({ user_id: user.id, week: a, album_id: id, suggested: true }, { onConflict: 'user_id,week', ignoreDuplicates: true });
    if (r.error) return;
    const g = await sb.from('discos_week_plans').select('week,album_id,suggested').eq('user_id', user.id).eq('week', a);
    if (!g.error && g.data?.[0]) { D.vitPlans = [...(D.vitPlans || []).filter(p => p.week !== a), g.data[0]]; writeCache(); if (g.data[0].album_id !== id) render(); }
  } finally { delete vitPersist[a]; }
}
function vitrolaCard(a) {
  if (!D.discos || !D.vitPlans) return card('vitrola', errOf('discos') || errOf('vitPlans') || empty('Carregando…'));
  const { x, programmed, row } = vitWeekPick(a);
  if (!x) return card('vitrola', empty('Nenhum disco na fila do Vitrola.'));
  if (!row && a <= today()) vitPersistSugg(a, x.id);
  const cover = safeUrl(x.itunes_cover_url) || safeUrl(x.cover_url), link = safeUrl(x.listening_url) || safeUrl(x.spotify_url) || safeUrl(x.youtube_url) || APPS.vitrola.url;
  const canSwap = !programmed && vitSuggest(D.discos, D.vitPlans, a, monday(today()), new Date().getFullYear(), 1, x.id);
  return card('vitrola', `<div class="vit"><a class="vit-cov" href="${esc(link)}" target="_blank" rel="noopener">${cover ? `<img src="${esc(cover)}" alt="" loading="lazy">` : '<span>💿</span>'}<i>▶</i></a><div class="vit-info"><small>Disco da semana</small><b>${esc(x.title)}</b><span>${esc(x.artist || '')}${x.release_year ? ' · ' + esc(x.release_year) : ''}</span></div><div class="vit-act"><a class="btn vit-play" href="${esc(link)}" target="_blank" rel="noopener">▶ Ouvir</a>${canSwap ? `<button class="btn vit-swap" data-act="vit-swap" data-week="${a}" data-cur="${esc(x.id)}"${vitBusy ? ' disabled' : ''} title="Trocar a sugestão">↻ Trocar</button>` : ''}</div><small class="vit-note">${programmed ? 'Escolhido por você no Vitrola' : 'Sugestão do Vitrola para esta semana'}</small></div>`);
}
async function vitSwap(week, cur) {
  if (vitBusy) return;
  const n = (vitSwap.n = (vitSwap.n || 0) + 1), pick = vitSuggest(D.discos || [], D.vitPlans || [], week, monday(today()), new Date().getFullYear(), n, cur);
  if (!pick) return;
  vitBusy = true; render();
  const { data, error } = await sb.from('discos_week_plans').upsert({ user_id: user.id, week, album_id: pick.id, suggested: true, updated_at: new Date().toISOString() }, { onConflict: 'user_id,week' }).select('week,album_id,suggested').single();
  vitBusy = false;
  if (error) { flash({ ok: false, m: 'Não consegui trocar o disco: ' + error.message }); render(); return; }
  D.vitPlans = [...(D.vitPlans || []).filter(p => p.week !== week), data]; writeCache(); render();
}
let etqBusy = false, ETQ_DONE = [];
function etiquetaCard(a, b) {
  const S = D.etiqueta; if (!S) return card('etiqueta', errOf('etiqueta') || empty('Carregando…'));
  const prod = Object.fromEntries((S.products || []).map(p => [p.id, p]));
  const list = [...(S.list || []).map(i => ({ ...i, p: prod[i.product] })), ...ETQ_DONE.filter(x => !(S.list || []).some(i => i.id === x.id)).map(i => ({ ...i, p: prod[i.product], bought: true }))].filter(i => i.p);
  if (!list.length && !a) return card('etiqueta', empty('Sua lista de compras está vazia.'), { title: 'Etiqueta · comprar' });
  const cats = [...new Set(list.map(i => i.p.category || 'Outros'))];
  const row = i => `<label class="task${i.bought ? ' done' : ''}"><input type="checkbox" data-act="${i.bought ? 'etq-undo' : 'etq-buy'}" data-id="${esc(i.id)}"${i.bought ? ' checked' : ''}${etqBusy ? ' disabled' : ''}><span class="t"><b>${esc(i.p.name)}</b><small>${esc([i.p.brand, i.note].filter(Boolean).join(' · '))}${i.bought ? (i.p.brand || i.note ? ' · ' : '') + 'comprado' : ''}</small></span><span class="est">${fmt(i.qty)}×</span></label>`;
  const left = list.filter(i => !i.bought).length;
  const bought = a ? (S.prices || []).filter(p => p && p.kind === 'Compra' && !p.historicalOnly && p.day >= a && p.day <= b) : [];
  const nBought = new Set([...bought.map(p => p.product), ...ETQ_DONE.map(i => i.product)]).size, spent = sum(bought.map(p => +p.total || 0));
  const kvH = a ? `<div class="kv kv3" style="margin-top:0;margin-bottom:10px"><div><small>A comprar</small><b>${left}</b></div><div><small>Comprados</small><b>${nBought}</b></div><div><small>Gasto</small><b>${spent ? brl(Math.round(spent * 100)) : '—'}</b></div></div>` : '';
  return card('etiqueta', kvH + cats.map(c => `<div class="agday">${esc(c)}</div><div class="tasks">${list.filter(i => (i.p.category || 'Outros') === c).sort((x, y) => !!x.bought - !!y.bought).map(row).join('')}</div>`).join('') + `<p class="muted" style="font-size:12px;margin:8px 0 0">${left ? left + ' item(ns) para comprar' : 'Tudo comprado ✓'}</p>`, { title: 'Etiqueta · comprar' });
}
async function etqToggle(id, buy) {
  if (etqBusy) return; etqBusy = true;
  const prev = D.etiqueta, prevDone = ETQ_DONE;
  try {
    if (buy) {
      const it = (prev.list || []).find(i => i.id === id); if (!it) throw Error('Item não encontrado.');
      ETQ_DONE = [...ETQ_DONE, it]; D.etiqueta = { ...prev, list: prev.list.filter(i => i.id !== id) }; render();
      D.etiqueta = await stateWrite('etiqueta_state', x => x && Array.isArray(x.list) && Array.isArray(x.products), x => { x.list = x.list.filter(i => i.id !== id); });
    } else {
      const it = ETQ_DONE.find(i => i.id === id); if (!it) throw Error('Item não encontrado.');
      ETQ_DONE = ETQ_DONE.filter(i => i.id !== id); D.etiqueta = { ...prev, list: [...(prev.list || []), it] }; render();
      D.etiqueta = await stateWrite('etiqueta_state', x => x && Array.isArray(x.list) && Array.isArray(x.products), x => { if (!x.list.some(i => i.id === id)) x.list.push(it); });
    }
    writeCache();
  } catch (e) { D.etiqueta = prev; ETQ_DONE = prevDone; flash({ ok: false, m: 'Não consegui atualizar a lista: ' + e.message }); }
  etqBusy = false; render();
}
function postalCard(a, b, span = 's4') {
  const S = D.postal; if (!S) return card('postal', errOf('postal') || empty('Carregando…'), { span });
  const ex = (S.experiences || []).filter(e => !e.deleted);
  const wk = ex.filter(e => e.date >= a && e.date <= b).sort((x, y) => (x.date + x.time).localeCompare(y.date + y.time));
  const next = ex.filter(e => e.date > b && e.date <= addDays(b, 30) && e.status !== 'Realizada').sort((x, y) => x.date.localeCompare(y.date)).slice(0, 3);
  const trips = (S.trips || []).filter(t => !t.deleted && t.end >= a && t.start <= addDays(b, 60));
  const y = a.slice(0, 4), goals = (S.goals || []).filter(g => String(g.year) === y);
  const ph = e => { const l = Array.isArray(e.photos) ? e.photos : [], v = l[+e.cover || 0] || l[0]; if (!v) return ''; const id = /^drive:/.test(v) ? driveId(v) : ''; const u = id ? '' : safeUrl(v); return id || u ? `<span class="pph"><img ${id ? `data-drive="${esc(id)}"` : `src="${esc(u)}"`} alt="" loading="lazy">${l.length > 1 ? `<i>${l.length}</i>` : ''}</span>` : ''; };
  const li = e => `<div class="li pli">${ph(e) || `<span class="pph none">${e.category === 'Restaurantes' ? '🍽️' : '📍'}</span>`}<span class="t"><b>${esc(e.name)}</b><small>${esc([e.category, e.place].filter(Boolean).join(' · '))}</small>${e.status === 'Realizada' && e.rating ? `<small class="prate">★ ${esc(e.rating)}</small>` : ''}</span><span class="r">${esc(brDay(e.date))}${e.time ? '<br>' + esc(e.time) : ''}</span></div>`;
  const done = wk.filter(e => e.status === 'Realizada'), cats = {}; done.forEach(e => { const c = e.category || 'Outros'; cats[c] = (cats[c] || 0) + 1; });
  let h = `<div class="kv kv3" style="margin-top:0"><div><small>Visitados</small><b>${done.length}</b></div><div><small>Planejados</small><b>${wk.length - done.length}</b></div><div><small>Tipos</small><b>${Object.keys(cats).length}</b></div></div>${Object.keys(cats).length ? `<div style="margin:8px 0 4px">${Object.entries(cats).sort((x, y) => y[1] - x[1]).map(([c, n]) => `<span class="tag">${c === 'Restaurantes' ? '🍽️' : '📍'} ${esc(c)} · ${n}</span>`).join('')}</div>` : ''}`;
  h += wk.length ? `<div class="list" style="margin-top:8px">${wk.map(li).join('')}</div>` : empty('Nenhuma experiência nesta semana.');
  if (next.length) h += `<div class="agday" style="margin-top:12px">Próximas</div><div class="list">${next.map(li).join('')}</div>`;
  if (trips.length) h += `<div class="agday" style="margin-top:12px">Viagens</div><div class="list">${trips.map(t => `<div class="li"><span style="font-size:18px">✈️</span><span class="t"><b>${esc(t.name)}</b><small>${esc(t.destination || '')}</small></span><span class="r">${br(t.start)}${t.end !== t.start ? '–' + br(t.end) : ''}</span></div>`).join('')}</div>`;
  if (/data-drive=/.test(h)) setTimeout(hydratePhotos, 0);
  if (goals.length) h += `<div class="agday" style="margin-top:12px">Metas de ${y}</div>` + goals.map(g => { const n = ex.filter(e => e.status === 'Realizada' && e.category === g.category && String(e.date).startsWith(y)).length; return `<div style="margin:6px 0"><small>${esc(g.category)}: ${n} de ${g.target}</small>${bar(pct(n, g.target), '#3f74b5')}</div>`; }).join('');
  return card('postal', h, { span });
}
function grifoCard(a) {
  if (!D.grifo) return card('grifo', errOf('grifo') || empty('Carregando…'), { span: 's4' });
  const qs = grifoQuotes(addDays(a, -7), addDays(a, -1)).sort((x, y) => x.marked.localeCompare(y.marked));
  return card('grifo', qs.length ? qs.map(q => `<div class="quote2">“${esc(q.text)}”<small class="muted">${esc([q.author, q.title, q.page ? 'p. ' + q.page : ''].filter(Boolean).join(' · '))} · ${br(q.marked)}</small></div>`).join('') : empty('Nenhuma frase marcada na semana passada.'), { span: 's4', title: 'Grifo · frases da semana passada' });
}
function podList(k, a, b) {
  const rows = D[k]; if (!rows) return errOf(k) || empty('Carregando…');
  const all = rowsP(rows), feeds = Object.fromEntries(all.filter(x => x.kind === 'feed').map(f => [f.id, f]));
  const eps = all.filter(x => x.kind === 'episode' && x.status === 'pending').sort((x, y) => String(y.date || '').localeCompare(String(x.date || '')));
  const novos = eps.filter(e => String(e.date || '').slice(0, 10) >= a && String(e.date || '').slice(0, 10) <= b).length;
  return `<a class="hd" href="${APPS[k].url}" target="_blank" rel="noopener" style="display:flex;gap:10px;align-items:center;text-decoration:none;margin-bottom:6px"><img src="${esc(APPS[k].icon)}" alt="" style="width:26px;height:26px;border-radius:8px"><b style="flex:1">${esc(APPS[k].n)}</b><span class="tag">${eps.length} para ver</span></a>${novos ? `<small>${novos} novo(s) nesta semana</small>` : ''}<div class="list agscroll eps">${eps.map(e => { const img = safeUrl(e.image) || safeUrl(feeds[e.feed]?.image), isNew = String(e.date || '').slice(0, 10) >= a && String(e.date || '').slice(0, 10) <= b; return `<a class="li ep" href="${esc(safeUrl(e.url) || safeUrl(e.link) || APPS[k].url)}" target="_blank" rel="noopener">${img ? `<img src="${esc(img)}" alt="" loading="lazy">` : '<span class="noimg">🎧</span>'}<span class="t"><b>${esc(e.title)}</b><small>${esc(e.podcast || feeds[e.feed]?.name || '')}${e.date ? ' · ' + br(String(e.date).slice(0, 10)) : ''}${isNew ? ' · <span class="tag warn" style="margin:0">novo</span>' : ''}</small></span></a>`.replace(' · <span class', ' <span class'); }).join('') || empty('Tudo em dia.')}</div>`;
}
function podCard(k, a, b, month = false, span = 's3 mrow') {
  const rows = D[k], T = (k === 'prosa' ? 'Prosa' : 'Divã') + (month ? ' · mês' : ' · semana'), b2 = month ? b : addDays(a, 6);
  if (!rows) return card(k, errOf(k) || empty('Carregando…'), { span, title: T });
  const all = rowsP(rows), feeds = Object.fromEntries(all.filter(x => x.kind === 'feed').map(f => [f.id, f]));
  const eps = all.filter(x => x.kind === 'episode');
  const seenD = e => { const w = String(e.watched || (e.status === 'done' ? e.lastListened : '') || '').slice(0, 10); return w >= a && w <= b2 ? w : ''; };
  const seen = eps.filter(e => e.status === 'done' && seenD(e)).sort((x, y) => seenD(y).localeCompare(seenD(x)));
  const pend = eps.filter(e => e.status === 'pending').sort((x, y) => String(y.date || '').localeCompare(String(x.date || '')));
  const tot = seen.length + pend.length;
  const tile = (e, done) => { const img = safeUrl(e.image) || safeUrl(feeds[e.feed]?.image), prog = !done && e.seconds > 0 && e.progressSeconds > 0 ? Math.min(100, e.progressSeconds / e.seconds * 100) : 0; return `<a class="pd-tile${done ? ' done' : ''}" href="${esc(safeUrl(e.url) || safeUrl(e.link) || APPS[k].url)}" target="_blank" rel="noopener" title="${esc(e.title)}"><span class="pd-ph">${img ? `<img src="${esc(img)}" alt="" loading="lazy">` : '<span>🎧</span>'}${prog ? `<i style="width:${prog}%"></i>` : ''}</span><b>${esc(e.title)}</b><small>${esc(e.podcast || feeds[e.feed]?.name || '')}${done ? ' · ✓ ' + esc(br(seenD(e))) : ''}</small></a>`; };
  const body = `<div class="mhead"><b>${seen.length} de ${tot}</b> ${k === 'prosa' ? 'ouvidos' : 'vistos'} · ${pend.length} na fila${bar(pct(seen.length, tot), k === 'prosa' ? '#3f74b5' : '#b0566a')}</div>` + (tot ? `<div class="pd-grid">${pend.map(e => tile(e, false)).join('')}${seen.map(e => tile(e, true)).join('')}</div>` : empty('Nada na fila.'));
  return card(k, body, { span, title: T });
}
function prosaDivaCard(a, b) {
  return `<section class="card s6"><h2 style="margin-bottom:12px">Para ouvir e assistir</h2><div class="cols2"><div>${safe(podList, 'prosa', a, b)}</div><div>${safe(podList, 'diva', a, b)}</div></div></section>`;
}
function ensaioCard(a, b, span = 's4') {
  if (!D.ensaio) return card('ensaio', errOf('ensaio') || empty('Carregando…'), { span });
  const it = rowsP(D.ensaio).filter(x => x.title && x._id !== 'settings');
  const added = it.filter(x => String(x.created || '').slice(0, 10) >= a && String(x.created || '').slice(0, 10) <= b);
  const read = it.filter(x => x.status === 'done' && String(x.completed || '').slice(0, 10) >= a && String(x.completed || '').slice(0, 10) <= b);
  const queue = it.filter(x => x.status === 'queue').length;
  const li = x => `<a class="li" href="${esc(safeUrl(x.url) || APPS.ensaio.url)}" target="_blank" rel="noopener"><span class="t"><b>${esc(x.title)}</b><small>${esc([x.author, x.source, x.type].filter(Boolean).join(' · '))}</small></span></a>`;
  return card('ensaio', `<div class="kv"><div><small>Lidos</small><b>${read.length}</b></div><div><small>Adicionados</small><b>${added.length}</b></div><div><small>Na fila</small><b>${queue}</b></div></div>${read.length ? `<div class="agday" style="margin-top:12px">Lidos na semana</div><div class="list">${read.map(li).join('')}</div>` : ''}${added.length ? `<div class="agday" style="margin-top:12px">Adicionados</div><div class="list">${added.slice(0, 5).map(li).join('')}</div>` : ''}${!read.length && !added.length ? '<div style="margin-top:8px">' + empty('Nada lido ou adicionado nesta semana.') + '</div>' : ''}`, { span });
}
function pulsoCard(a, span = 's4') {
  if (!D.pulso) return card('pulso', errOf('pulso') || empty('Carregando…'), { span });
  const doc = id => pulsoKind('doctor').find(r => r.id === id)?.data?.name || '';
  const visits = pulsoKind('visit').map(r => r.data).filter(v => v.status === 'Agendada' && v.date >= a).map(v => ({ d: v.date, t: v.time, n: v.name, w: doc(v.doctor), k: 'Consulta' }));
  const exams = pulsoKind('exam').map(r => r.data).filter(x => ['Agendado', 'Solicitado'].includes(x.status)).map(x => ({ d: x.due || '', t: x.time, n: x.name, w: x.lab || doc(x.doctor), k: x.status === 'Agendado' ? 'Exame' : 'Exame a marcar' }));
  const returns = pulsoKind('doctor').map(r => r.data).filter(x => x.next && x.next >= a && !visits.some(v => v.w === x.name)).map(x => ({ d: x.next, n: 'Retorno: ' + x.name, w: x.specialty || '', k: 'Retorno' }));
  const all = [...visits, ...exams, ...returns].sort((x, y) => (x.d || '9999').localeCompare(y.d || '9999'));
  const ag = all.length ? `<div class="list">${all.slice(0, 6).map(x => `<div class="li"><span class="dot" style="background:${x.k === 'Consulta' ? '#3f74b5' : x.k === 'Retorno' ? '#8463c4' : '#d77a4a'}"></span><span class="t"><b>${esc(x.n)}</b><small>${esc([x.k, x.w].filter(Boolean).join(' · '))}</small></span><span class="r">${x.d ? esc(brDay(x.d)) : 'sem data'}${x.t ? '<br>' + esc(x.t) : ''}</span></div>`).join('')}</div>` : '';
  const t0 = today(), b = addDays(a, 6);
  const tr = pulsoKind('treatment').map(r => r.data).filter(x => x.status === 'Em andamento' || (x.status === 'Não iniciado' && x.start && x.start <= addDays(b, 14)));
  const sup = pulsoKind('supplement').map(r => r.data).filter(x => x.status === 'Em uso');
  const cond = pulsoKind('condition').map(r => r.data).filter(x => x.status !== 'Resolvida');
  const STC = { 'Em investigação': 'warn', 'Em acompanhamento': '', 'Controlada': 'ok' };
  const trH = tr.length ? `<div class="agday" style="margin-top:12px">💊 Tratamentos</div><div class="list">${tr.map(x => { const left = x.end ? diffDays(x.end, t0) : null; return `<div class="li"><span class="t"><b>${esc(x.name)}</b><small>${esc([String(x.med || '').split('\n')[0], x.frequency, x.times].filter(Boolean).join(' · '))}</small></span><span class="r">${x.status === 'Não iniciado' ? 'começa ' + esc(br(x.start)) : left == null ? 'contínuo' : left < 0 ? 'terminou' : left === 0 ? 'último dia' : 'faltam ' + left + ' dia' + (left === 1 ? '' : 's')}</span></div>`; }).join('')}</div>` : '';
  const supH = sup.length ? `<div class="agday" style="margin-top:12px">🌿 Suplementos em uso</div><div>${sup.map(x => `<span class="tag" title="${esc([x.dose, x.frequency].filter(Boolean).join(' · '))}">${esc(x.name)}${x.dose ? ' · ' + esc(x.dose) : ''}</span>`).join('')}</div>` : '';
  const occ = (D.cuidadoOcc || []).filter(r => r.kind === 'occurrence' && !r.data?.end && r.day <= b).map(r => ({ src: 'cuidado', name: r.data?.name || 'Ocorrência', date: r.day, sub: [r.data?.category, r.data?.region].filter(Boolean).join(' · '), pain: r.data?.pain }));
  const cnd = [...cond.map(x => ({ src: 'pulso', name: x.name, date: x.date, sub: x.notes ? String(x.notes).slice(0, 60) : '', status: x.status })), ...occ].sort((x, y) => String(y.date || '').localeCompare(String(x.date || '')));
  const condH = cnd.length ? `<div class="agday" style="margin-top:12px">🩹 Condições e machucados</div><div class="list">${cnd.map(x => `<a class="li" href="${esc(APPS[x.src].url)}" target="_blank" rel="noopener"><span class="t"><b>${esc(x.name)}</b><small>${esc([x.sub, x.date ? 'desde ' + br(x.date) : ''].filter(Boolean).join(' · '))}</small></span><span class="r">${x.status ? `<span class="tag ${STC[x.status] || ''}">${esc(x.status)}</span>` : ''}${x.pain !== undefined && x.pain !== '' && x.pain != null ? `<span class="tag ${+x.pain >= 6 ? 'bad' : +x.pain >= 3 ? 'warn' : ''}">dor ${esc(x.pain)}/10</span>` : ''}<small class="srcchip">${x.src === 'pulso' ? 'Pulso' : 'Cuidado'}</small></span></a>`).join('')}</div>` : '';
  const newW = cnd.filter(x => x.date >= a && x.date <= b).length, apW = all.filter(x => x.d >= a && x.d <= b).length;
  const kvH = `<div class="kv kv3" style="margin-top:0;margin-bottom:10px" title="Condições e machucados ativos · novos nesta semana · consultas e exames nesta semana"><div><small>Ativos 🩹</small><b>${cnd.length}</b></div><div><small>Novos</small><b>${newW}</b></div><div><small>Consultas</small><b>${apW}</b></div></div>`;
  const body = kvH + (ag ? `<div class="agday" style="margin-top:0">📅 Consultas e exames</div>${ag}` : '') + trH + supH + condH;
  return card('pulso', body || empty('Nada marcado no Pulso.'), { span, title: 'Pulso · saúde' });
}
function pautaCard(r, span = 's4') {
  const st = pautaStatus(r); if (!st) return card('pauta', errOf('pauta') || empty('Carregando…'), { span });
  if (!st.length) return card('pauta', empty('Nenhuma meta de posts definida.'), { span });
  return card('pauta', `<div class="list">${st.map(x => `<div class="li"><span class="t"><b>${esc(PAUTA[x.c] || x.c)}</b>${bar(pct(x.done, x.g.target), '#7d3a2a')}<small>${x.done} de ${x.g.target} ${x.g.period === 'week' ? 'na semana' : 'no mês'}${x.plan ? ' · ' + x.plan + ' na fila' : ''}</small></span><span class="r">${x.done >= x.g.target ? '✓' : 'faltam ' + (x.g.target - x.done)}</span></div>`).join('')}</div>`, { span, title: 'Pauta · metas de posts' });
}
function sequenciaCard() {
  return card('sequencia', `<p style="margin:0 0 6px">Suas rotinas do dia na ordem certa: Ritual, Cuidado e Ninho num só lugar.</p><a class="btn" style="background:var(--sage2)" href="${APPS.sequencia.url}" target="_blank" rel="noopener">Abrir a Sequência ↗</a>`);
}

/* Sequência · semana: o que cumpri da rotina (Hoje) e da Casa, dia a dia */
function sequenciaWeekCard(a, span = 's12') {
  const T = 'Sequência · semana';
  if (!D.seqDaily) return card('sequencia', errOf('seqDaily') || empty('Carregando…'), { span, title: T });
  const days = [...Array(7)].map((_, i) => addDays(a, i)), t = today(), by = Object.fromEntries((D.seqDaily || []).map(r => [r.day, r.data || {}]));
  const agg = k => days.reduce((o, d) => { const x = by[d]?.[k]; if (x && x.total) { o.total += x.total; o.done += x.done || 0; o.skip += x.skip || 0; o.n++; } return o; }, { total: 0, done: 0, skip: 0, n: 0 });
  const R = agg('today'), H = agg('house');
  if (!R.n && !H.n) return card('sequencia', empty('Nenhum resumo do Sequência nesta semana. Abra o Sequência e toque em Salvar.'), { span, title: T });
  const ball = (x, d) => { const r = 15, C = 2 * Math.PI * r, tt = x?.total || 0, fd = tt ? (x.done || 0) / tt : 0, fs = tt ? (x.skip || 0) / tt : 0;
    return `<span class="sw-b${d > t ? ' fut' : ''}${d === t ? ' now' : ''}" title="${esc(brDay(d))}${tt ? ': ✅ ' + (x.done || 0) + ' · ❌ ' + (x.skip || 0) + ' de ' + tt : ': sem registro'}"><svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="${r}" fill="none" stroke="#f1e7e1" stroke-width="6"/>${fs ? `<circle cx="20" cy="20" r="${r}" fill="none" stroke="#d9534f" stroke-width="6" stroke-dasharray="${C * fs} ${C}" stroke-dashoffset="${-C * fd}" transform="rotate(-90 20 20)"/>` : ''}${fd ? `<circle cx="20" cy="20" r="${r}" fill="none" stroke="#4f8a5f" stroke-width="6" stroke-dasharray="${C * fd} ${C}" transform="rotate(-90 20 20)"/>` : ''}<text x="20" y="24" text-anchor="middle" font-size="11" font-weight="700" fill="#3b2220">${tt ? Math.round(fd * 100) : '—'}</text></svg><small>${esc(SEM[pd(d).getDay()].slice(0, 1).toUpperCase())}</small></span>`; };
  const row = (label, k, A) => `<div class="sw-row"><div class="sw-lab"><b>${label}</b><small>${A.n ? `✅ ${A.done} · ❌ ${A.skip} de ${A.total} · ${Math.round(pct(A.done, A.total))}%` : 'sem registro'}</small></div><div class="sw-balls">${days.map(d => ball(by[d]?.[k], d)).join('')}</div></div>`;
  return card('sequencia', `<div class="swc">${row('Rotina', 'today', R) + row('Casa', 'house', H)}</div><small class="seqmeta">Verde = feito · vermelho = não feito · número = % feito.</small>`, { span, title: T });
}
/* Ensaio · semana: textos escolhidos para a semana, no jeito do Maratona e do Pipoca */
function ensaioWeekCard(a, span = 's6') {
  const T = 'Ensaio · semana';
  if (!D.ensaio) return card('ensaio', errOf('ensaio') || empty('Carregando…'), { span, title: T });
  const b = addDays(a, 6), S = (D.ensaio.find(r => r.id === 'settings') || {}).payload || {};
  const it = rowsP(D.ensaio).filter(x => x.title && x._id !== 'settings');
  const inW = x => (Array.isArray(x.planWeeks) && x.planWeeks.includes(a)) || (!Array.isArray(x.planWeeks) && /^\d{4}-\d{2}-\d{2}$/.test(x.planned || '') && x.planned >= a && x.planned <= b);
  const isRead = x => x.status === 'done' && String(x.completed || '').slice(0, 10) >= a && String(x.completed || '').slice(0, 10) <= b;
  const sel = it.filter(inW).sort((x, y) => (x.status === 'done') - (y.status === 'done') || String(x.created).localeCompare(String(y.created)));
  const extra = it.filter(x => isRead(x) && !inW(x));
  const g0 = S.weekGoals?.[a], goal = Number.isInteger(g0) && g0 >= 0 ? g0 : Number(S.weekly) || 0, nRead = it.filter(isRead).length;
  const mins = sel.reduce((n, x) => n + (Number(x.minutes) || 0), 0);
  const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
  const tile = x => { const done = x.status === 'done', ic = ['Palestra', 'Entrevista', 'Debate'].includes(x.type) ? '🎤' : x.type === 'Livro' ? '📖' : '📰', site = x.source || host(x.url);
    return `<a class="ens${done ? ' done' : ''}" href="${esc(safeUrl(x.url) || APPS.ensaio.url)}" target="_blank" rel="noopener"><span class="ens-top"><em>${ic} ${esc(x.type || 'Texto')}</em>${x.minutes ? `<i>⏱ ${esc(x.minutes)} min</i>` : ''}</span><b class="ens-t">${esc(x.title)}</b>${x.author ? `<span class="ens-a">por ${esc(x.author)}</span>` : ''}<span class="ens-f">${site ? `<span class="ens-s">↗ ${esc(site)}</span>` : '<span></span>'}<span class="ens-st">${done ? '✓ lido' + (x.completed ? ' ' + esc(br(String(x.completed).slice(0, 10))) : '') : 'a ler'}</span></span></a>`; };
  if (!sel.length && !extra.length) return card('ensaio', empty('Nenhum texto escolhido para esta semana no Ensaio.'), { span, title: T });
  const head = `<div class="mhead"><b>${nRead} de ${goal || sel.length}</b> textos lidos${goal ? ' · meta da semana' : ' · da seleção'}${mins ? ' · ' + mins + ' min previstos' : ''}${bar(pct(nRead, goal || sel.length), '#34483e')}</div>`;
  return card('ensaio', head + `<div class="enss">${sel.map(tile).join('')}</div>` + (extra.length ? `<div class="agday" style="margin-top:12px">Lidos fora da seleção</div><div class="enss">${extra.map(tile).join('')}</div>` : ''), { span, title: T });
}
function viewSemana() {
  const [a, b] = rangeOf('semana', ref), r = refIn(a, b);
  return `<div class="grid">${safe(heroSemana, a, b)}${safe(ringSemana, a, b)}
  ${safe(todoistCard, 'semana', a, b, 's12')}
  ${safe(maratonaWeekCard, a, 's3 mrow')}${safe(pipocaWeekCard, a, 's3 mrow')}${podCard('prosa', a, b)}${podCard('diva', a, b)}
  ${safe(ensaioWeekCard, a, 's3')}${safe(fichCard, r, 's3')}${safe(estanteWeekCard, a, 's3')}${spanAs(safe(vitrolaCard, a), 's3')}
  ${safe(bolsoWeekCard, a, 's3')}${safe(pixelWeekCard, a, 's3')}${safe(acervoWeekCard, a, 's3')}${quickSemana()}
  ${agendaCard(a, b, { span: 's4', picker: true })}${safe(sequenciaWeekCard, a, 's4')}${safe(mareWeekCard, a, 's4')}
  ${safe(pautaWeekCard, a, 's6')}${safe(camarimWeekCard, a, 's6')}
  ${spanAs(safe(etiquetaCard, a, b), 's4')}${safe(pulsoCard, a, 's4')}${safe(postalCard, a, b, 's4')}</div>`;
}
/* troca a largura de um cartão já pronto (para cartões sem parâmetro de largura) */
const spanAs = (html, span) => String(html).replace(/^(\s*<section class="card )s\d+/, '$1' + span);
function quickMes(compact = false) {
  const q = [['podio', 'Abrir o Pódio', 't-peach'], ['pulso', 'Abrir o Pulso', 't-butter'], ['cuidado', 'Abrir o Cuidado', 't-lilac'], ['pauta', 'Planejar posts', 't-blue']];
  return `<section class="card ${compact ? 's12 qcomp' : 's3'}"><h2 style="margin-bottom:${compact ? 8 : 12}px">Ações rápidas</h2><div class="quick ${compact ? '' : 'quick1'}">${q.map(([k, t, c]) => `<a class="${c}" href="${APPS[k].url}" target="_blank" rel="noopener"><img src="${esc(APPS[k].icon)}" alt="">${esc(t)}</a>`).join('')}</div></section>`;
}
function quickSemana() {
  const q = [['podio', 'Abrir o Pódio', 't-peach'], ['pendulo', 'Abrir o Pêndulo', 't-lilac'], ['etiqueta', 'Abrir o Etiqueta', 't-butter'], ['sequencia', 'Minha rotina', 't-rose'], ['ninho', 'Meu ninho', 't-blue']];
  return `<section class="card s3"><h2 style="margin-bottom:12px">Ações rápidas</h2><div class="quick quick1">${q.map(([k, t, c]) => `<a class="${c}" href="${APPS[k].url}" target="_blank" rel="noopener"><img src="${esc(APPS[k].icon)}" alt="">${esc(t)}</a>`).join('')}</div></section>`;
}

/* ---------- MÊS e períodos longos ---------- */
function piaoCard(period, span = 's7') {
  const G = piaoGoals(period); if (!G) return card('piao', errOf('piao') || empty('Carregando…'), { span });
  if (!G.length) return card('piao', empty('Nenhuma meta do Pião para este período.'), { span, title: 'Pião · metas' });
  return card('piao', `<div class="list">${G.map(x => { const ok = x.p >= 100, behind = x.exp != null && x.p != null && x.p + 0.5 < x.exp; return `<div class="li"><span class="dot" style="background:${esc(x.area?.color || '#d63b3b')}"></span><span class="t"><b>${esc(x.g.title)}</b>${bar(x.p ?? 0, x.area?.color)}<small>${esc(x.area?.name || '')}${x.g.link ? ' · ' + (x.v == null ? 'lendo…' : piaoFmt(x.g.link, x.v) + ' de ' + piaoFmt(x.g.link, x.g.link.target)) : ' · ' + Math.round(x.p) + '%'}${x.exp != null && !ok ? ' · esperado até hoje: ' + Math.round(x.exp) + '%' : ''}</small></span><span class="r">${ok ? '<span class="tag ok">meta batida</span>' : behind ? '<span class="tag warn">abaixo do ritmo</span>' : x.exp != null ? '<span class="tag ok">no ritmo</span>' : ''}</span></div>`; }).join('')}</div>`, { span, title: 'Pião · metas' });
}
function heroLongo(v, a, b, span = 's8') {
  const t = today(), period = piaoKey(v, ref), G = piaoGoals(period) || [];
  const left = t >= a && t <= b ? diffDays(b, t) : null, past = t > b;
  const ok = G.filter(x => x.p >= 100 || (x.exp != null && x.p != null && x.p + 0.5 >= x.exp)).length;
  const words = { mes: 'o mês', trimestre: 'o trimestre', semestre: 'o semestre', ano: 'o ano' }[v];
  const q = left != null ? (left === 0 ? 'Último dia para fechar ' + words + '.' : 'Faltam ' + left + ' dia' + (left === 1 ? '' : 's') + ' para fechar ' + words + '.') : past ? 'Um olhar para trás: como foi ' + words + '.' : 'Planejando ' + words + ' que vem.';
  const tot = diffDays(b, a) + 1, gone = t < a ? 0 : t > b ? tot : diffDays(t, a) + 1, frac = gone / tot;
  const R = 46, C = 2 * Math.PI * R, unit = { mes: 'do mês', trimestre: 'do trimestre', semestre: 'do semestre', ano: 'do ano' }[v];
  const cd = `<div class="moonbox cdbox" title="${gone} de ${tot} dias ${unit} já passaram"><svg viewBox="0 0 112 112"><circle cx="56" cy="56" r="${R}" fill="#fff8" stroke="#fbe1dc" stroke-width="10"/><circle cx="56" cy="56" r="${R}" fill="none" stroke="#d63b3b" stroke-width="10" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - frac)}" transform="rotate(-90 56 56)"/><text x="56" y="58" text-anchor="middle" font-size="30" font-weight="700" fill="#3b2220">${left != null ? left : past ? '✓' : tot}</text><text x="56" y="76" text-anchor="middle" font-size="11" fill="#9a3a2e">${left != null ? (left === 1 ? 'dia' : 'dias') : past ? 'fechado' : 'dias'}</text></svg><small>${left != null ? 'para fechar ' + words : past ? words + ' acabou' : 'ainda vai começar'}</small></div>`;
  const q2 = left != null ? Math.round(frac * 100) + '% ' + unit + ' já passou.' : past ? 'Um olhar para trás: como foi ' + words + '.' : 'Planejando ' + words + ' que vem.';
  if (v === 'mes') {
    const P = monthPool(a), all = P.list, pick = D.mirante?.quoteMonth?.[a], qq = all.find(x => (x.id || x._id) === pick) || all[seeded('qm' + a, all.length)];
    if (qq && pick !== (qq.id || qq._id) && a <= today()) pickRemember('quoteMonth', a, qq.id || qq._id);
    const mo = moonsOfMonth(a, b), nowD = new Date();
    const moons = mo ? `<div class="hm-moons">${mo.map(m => `<span class="${m.date < nowD ? 'past' : ''}" title="${esc(m.n)} · ${esc(m.date.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }))}">${m.icon} ${String(m.date.getDate()).padStart(2, '0')}</span>`).join('')}</div>` : '';
    const swap = all.length > 1 ? `<button class="btn" style="background:#fff9" data-act="quote-swap" data-field="quoteMonth" data-week="${a}" data-cur="${esc(qq.id || qq._id)}"${quoteBusy ? ' disabled' : ''} title="Trocar a frase">↻</button>` : '';
    return `<section class="card hero ${span} herom"><div class="hm-grid"><div class="hm-cd">${cd}<div class="hm-pct">${esc(q2)}</div><small class="hm-pi">${G.length ? ok + ' de ' + G.length + ' metas do Pião em dia' : 'Sem metas no Pião'}</small></div><div class="hm-main"><div class="eyebrow">${esc(rangeLabel(v, ref))} · frase ${P.last ? 'do mês passado' : 'do Grifo'}</div>${qq ? `<div class="hm-q">“${esc(qq.text)}”</div><div class="meta">${esc([qq.author, qq.title].filter(Boolean).join(' · '))}</div>` : '<div class="hm-q">Um mês de cada vez.</div>'}<div class="hm-act"><a class="btn" href="${APPS.grifo.url}" target="_blank" rel="noopener">Abrir o Grifo ↗</a>${swap}${moons}</div></div></div>${deco}</section>`;
  }
  return `<section class="card hero ${span} withmoon${span === 's4' ? ' herosm' : ''}">${cd}<div class="eyebrow">${esc(rangeLabel(v, ref))}</div><div class="quote">${esc(q2)}</div><div class="meta">${G.length ? ok + ' de ' + G.length + ' metas do Pião em dia ou concluídas.' : 'Nenhuma meta do Pião para este período.'}</div><a class="btn" href="${APPS.piao.url}" target="_blank" rel="noopener">Abrir o Pião ↗</a>${deco}</section>`;
}
function ringLongo(v) {
  const G = piaoGoals(piaoKey(v, ref)) || [], ps = G.map(x => x.p).filter(p => p != null);
  const p = ps.length ? sum(ps) / ps.length : null;
  return `<section class="card s4 ringcard"><h2 style="margin-bottom:12px">Progresso das metas</h2>${ring(p, G.length + ' meta(s) no Pião', 'Média do progresso das metas deste período.')}</section>`;
}
/* Pêndulo: mesma roda do app (fases por cor e ♥ nos dias com relação) */
const PEND_COL = { 'Menstruação registrada': '#b94e68', 'Menstruação prevista': '#a87381', 'Fase folicular estimada': '#8299af', 'Janela fértil estimada': '#9db3c5', 'Ovulação estimada': '#e3c1a4', 'Fase lútea estimada': '#a4a0ae', 'Sem previsão': '#495563', 'Escape registrado': '#e0b7bd' };
/* mesma regra do Pêndulo: início marcado ou, se a marcação foi esquecida, fluxo que volta 15+ dias depois do último início, sem fluxo nos 7 dias anteriores */
function pendStarts(rows) {
  const isFlow = r => !!r && ['Leve', 'Moderado', 'Intenso'].includes(r.flow), ds = Object.keys(rows).sort(), a = [];
  const P = ds.map(d => rows[d].gravidez).filter(g => g && g.dum);
  for (const d of ds) {
    if (rows[d].start === true) { a.push(d); continue; }
    const s = a.at(-1); if (!s || !isFlow(rows[d]) || diffDays(d, s) < 15) continue;
    if (ds.some(x => { const n = diffDays(d, x); return (n > 0 && n <= 7 && isFlow(rows[x])) || (n < 0 && n >= -5 && rows[x].start === true); })) continue;
    if (P.some(p => (d >= p.dum && (!p.fim || d <= p.fim)) || (p.fim && p.fim >= s && p.fim < d))) continue;
    a.push(d);
  }
  return a;
}
function pendModel(rows) {
  const a = pendStarts(rows), g = a.slice(1).map((x, i) => diffDays(x, a[i])), recent = g.slice(-6);
  const mean = recent.length ? Math.round(sum(recent) / recent.length) : null;
  const stable = recent.length >= 2 && recent.every(x => x >= 21 && x <= 35) && Math.max(...recent) - Math.min(...recent) <= 7;
  return { a, mean, len: mean || 28, stable };
}
function pendPhase(rows, m, d) {
  const r = rows[d] || {};
  if (r.start || ['Leve', 'Moderado', 'Intenso'].includes(r.flow)) return 'Menstruação registrada';
  if (r.flow === 'Escape') return 'Escape registrado';
  const s = m.a.filter(x => x <= d).at(-1); if (!s) return 'Sem previsão';
  const n = diffDays(d, s); if (n >= m.len + 7 || (!m.stable && n < m.len)) return 'Sem previsão';
  const p = n % m.len, o = m.len - 14;
  if (p < 5 && r.flow !== 'Nenhum') return 'Menstruação prevista';
  if (!m.stable) return 'Sem previsão';
  if (p === o) return 'Ovulação estimada';
  if (p >= o - 5 && p <= o + 1) return 'Janela fértil estimada';
  return p < o ? 'Fase folicular estimada' : 'Fase lútea estimada';
}
function pendWheel(rows, month, sel) {
  const m = pendModel(rows), [y, k] = month.split('-').map(Number), n = new Date(y, k, 0).getDate(), pt = (a, r) => [180 + r * Math.cos(a), 180 + r * Math.sin(a)], t = today();
  let h = '<circle cx="180" cy="180" r="178" fill="#1b2536"/>';
  const used = new Set();
  for (let i = 0; i < n; i++) {
    const d = month + '-' + pad(i + 1), ph = pendPhase(rows, m, d); used.add(ph);
    const a = (i - .4) * 2 * Math.PI / n - Math.PI / 2, b = (i + .4) * 2 * Math.PI / n - Math.PI / 2, c = i * 2 * Math.PI / n - Math.PI / 2, p = pt(a, 125), q = pt(b, 125), l = pt(c, 154);
    h += `<path d="M ${p.join(' ')} A 125 125 0 0 1 ${q.join(' ')}" fill="none" stroke="${PEND_COL[ph]}" stroke-width="${d === sel ? 31 : 23}" stroke-linecap="round"><title>${br(d)} · ${ph}</title></path>`;
    h += `<text x="${l[0]}" y="${l[1] + 4}" text-anchor="middle" font-size="11" fill="${d === t ? '#e3c1a4' : '#e7ebe1'}" font-weight="${d === sel ? 'bold' : 'normal'}">${i + 1}</text>`;
    const r = rows[d]; if (r) { const kk = pt(c, 100); h += `<text x="${kk[0]}" y="${kk[1] + 3}" text-anchor="middle" fill="#e58aa0" font-size="${r.sex && r.sex !== 'Não' ? 13 : 11}">${r.sex && r.sex !== 'Não' ? '♥' : '·'}</text>`; }
  }
  const st = m.a.filter(x => x <= sel).at(-1), ph = pendPhase(rows, m, sel).replace(' registrada', '').replace(' estimada', '');
  h += `<circle cx="180" cy="180" r="79" fill="#111c2b" stroke="#49515d"/><text x="180" y="151" text-anchor="middle" fill="#aeb6c3" font-size="11">DIA DO CICLO</text><text x="180" y="194" text-anchor="middle" fill="#e58aa0" font-size="42" font-family="Georgia">${st ? diffDays(sel, st) + 1 : '—'}</text><text x="180" y="216" text-anchor="middle" fill="#c2c8d1" font-size="11">${esc(ph)}</text>`;
  return `<svg class="pwheel" viewBox="0 0 360 360" role="img" aria-label="Ciclo de ${esc(MES[k - 1])}">${h}</svg><div class="plegend">${[...used].map(x => `<span><i style="background:${PEND_COL[x]}"></i>${esc(x.replace(' registrada', '').replace(' estimada', ''))}</span>`).join('')}<span>♥ relação</span></div>`;
}
/* energia estimada pelo ciclo do Pêndulo (dia do ciclo; usa a duração média ou 28 dias) */
const ENERGIA = { men: ['Baixa · menstruação', '#f6cdd6'], sub: ['Subindo · folicular', '#fde6c4'], alta: ['Alta · ovulação', '#ffd77e'], med: ['Média · lútea', '#fbe0d0'], tpm: ['Baixa · pré-menstrual', '#e9dbef'] };
// o que cada fase costuma trazer (tendência média; cada corpo é um)
const ENERGIA_INFO = {
  men: { en: 'Baixa. Os hormônios estão no ponto mais baixo e o corpo gasta com o sangramento; pede ritmo mais lento.', car: 'Média. Vontade de colo, conforto e ficar mais quietinha.', cho: 'Média, caindo. A tensão da TPM costuma aliviar nos primeiros dias.', fogo: 'Baixo para a maioria, mas há quem sinta mais vontade no fim da menstruação.', dica: 'Bom para descansar, organizar e planejar.' },
  sub: { en: 'Subindo dia a dia, junto com o estrogênio. Mais disposição, foco e vontade de começar coisas.', car: 'Baixa. Mais independência e bom humor.', cho: 'Baixa. Emoções mais estáveis e leves.', fogo: 'Crescendo.', dica: 'Bom para tarefas novas, estudo pesado e treinos mais fortes.' },
  alta: { en: 'No pico. Estrogênio e testosterona no alto: mais confiança, energia e vontade de estar com gente.', car: 'Baixa. Mais segura de si e sociável.', cho: 'Baixa.', fogo: 'No máximo do ciclo.', dica: 'Bom para conversas difíceis, apresentações, encontros e eventos.' },
  med: { en: 'Média. A progesterona sobe e traz mais calma, mais sono e mais fome.', car: 'Começa a aparecer. Mais vontade de casa e de companhia próxima.', cho: 'Média. Mais sensível do que na primeira metade.', fogo: 'Médio, diminuindo.', dica: 'Bom para terminar o que começou e tarefas de rotina.' },
  tpm: { en: 'Baixa. Estrogênio e progesterona caem de uma vez; cansaço, inchaço e irritação são comuns.', car: 'Alta. Pede mais atenção, carinho e paciência (inclusive de você mesma).', cho: 'Alta. Choro fácil e tudo pesa mais.', fogo: 'Varia: algumas sentem queda, outras um pico perto da menstruação.', dica: 'Bom para reduzir a agenda, evitar decisões grandes e se cuidar.' }
};
function energiaHelp() {
  const dlg = $('dlg'), row = (i, t, v) => `<div class="eninfo-r"><span>${i}</span><div><small>${t}</small>${esc(v)}</div></div>`;
  dlg.innerHTML = `<div class="dform eninfo"><h2>Energia do ciclo</h2><p class="muted" style="margin:2px 0 12px">O que cada fase costuma trazer. São tendências médias: cada corpo é um, e anticoncepcional hormonal muda esse padrão.</p>
  ${Object.keys(ENERGIA).map(k => `<section style="--en:${ENERGIA[k][1]}"><h3><i></i>${esc(ENERGIA[k][0])}</h3>${row('⚡', 'Energia', ENERGIA_INFO[k].en)}${row('🫂', 'Carência', ENERGIA_INFO[k].car)}${row('💧', 'Choro', ENERGIA_INFO[k].cho)}${row('🔥', 'Fogo', ENERGIA_INFO[k].fogo)}<p class="eninfo-d">${esc(ENERGIA_INFO[k].dica)}</p></section>`).join('')}
  <p class="muted" style="font-size:12px;margin:12px 0 0">Se a TPM for muito forte ou atrapalhar sua rotina, vale conversar com a ginecologista.</p>
  <div class="setrow" style="justify-content:flex-end;margin-top:12px"><button class="primary" type="button" data-act="dlg-close">Fechar</button></div></div>`;
  dlg.showModal();
}
function energiaDia(rows, m, d) {
  const r = rows[d] || {};
  if (r.start || ['Leve', 'Moderado', 'Intenso'].includes(r.flow)) return 'men';
  const s = m.a.filter(x => x <= d).at(-1); if (!s) return null;
  const n = diffDays(d, s); if (n >= m.len * 3) return null;
  const p = n % m.len, o = m.len - 14;
  if (p < 5) return r.flow === 'Nenhum' && n < m.len ? 'sub' : 'men';
  if (p >= o - 3 && p <= o + 1) return 'alta';
  if (p < o - 3) return 'sub';
  return p >= m.len - 5 ? 'tpm' : 'med';
}
function penduloCard(a, b) {
  if (!D.ciclos) return card('pendulo', errOf('ciclos') || empty('Carregando…'));
  const rows = Object.fromEntries(D.ciclos.map(r => [r.dia, r.registro || {}]));
  const starts = pendStarts(rows);
  const g = starts.slice(1).map((s, i) => diffDays(s, starts[i])), recent = g.slice(-6), mean = recent.length ? Math.round(sum(recent) / recent.length) : null, len = mean || 28;
  const t = today(), last = starts.filter(s => s <= t).at(-1), next = starts.length ? addDays(starts.at(-1), len) : null, rem = next ? diffDays(next, t) : null;
  const inMonth = Object.keys(rows).filter(d => d >= a && d <= b), sy = {};
  inMonth.forEach(d => (rows[d].symptoms || []).forEach(s => sy[s] = (sy[s] || 0) + 1));
  const startsM = starts.filter(s => s >= a && s <= b);
  return card('pendulo', `<div class="pcomp"><div class="pc-w">${pendWheel(rows, a.slice(0, 7), refIn(a, b))}</div><div class="pc-i"><div><small>Dia do ciclo</small><b>${last ? diffDays(t, last) + 1 : '—'}</b></div><div><small>Duração média</small><b>${mean ? mean + ' dias' : '—'}</b></div><div><small>Próxima</small><b>${next ? br(next) : '—'}</b></div></div></div>
  <p class="muted" style="font-size:12px;margin:8px 0 0">${rem == null ? 'Registre o início do ciclo no Pêndulo.' : rem < 0 ? 'Previsão ultrapassada há ' + (-rem) + ' dia(s).' : rem === 0 ? 'Menstruação estimada para hoje.' : 'Faltam cerca de ' + rem + ' dia(s).'}${mean ? '' : ' Estimativa inicial de 28 dias.'}</p>
  <div style="margin-top:6px"><small>${inMonth.length} dia(s) registrados no mês${startsM.length ? ' · início em ' + startsM.map(br).join(', ') : ''}</small>${Object.keys(sy).length ? `<div style="margin-top:6px">${Object.entries(sy).sort((x, y) => y[1] - x[1]).slice(0, 6).map(([s, n]) => `<span class="tag">${esc(s)} · ${n}</span>`).join('')}</div>` : ''}</div>`);
}
function pipocaCard(a, b) {
  if (!D.pipoca) return card('pipoca', errOf('pipoca') || empty('Carregando…'));
  const st = Object.fromEntries(D.pipoca.map(r => [r.id, r.payload || {}]));
  const films = Object.entries(st).filter(([id]) => id.startsWith('film:'));
  const title = (id, s) => s.title || id.split(':')[1].replace(/\b\w/g, c => c.toUpperCase());
  const m = a.slice(0, 7), qs = [[m + '-01', m + '-15'], [m + '-16', monthEnd(m)]];
  const half = d => d.slice(0, 8) + (+d.slice(8) <= 15 ? '01' : '16');
  const goal = p => { const n = st['quinzena:' + p]?.goal; return Number.isInteger(n) && n >= 0 ? n : 3; };
  const rows = qs.map(([p, e]) => { const seen = films.filter(([, s]) => s.watchedDate && s.watchedDate >= p && s.watchedDate <= e); const planned = films.filter(([, s]) => !s.watchedDate && ((Array.isArray(s.planPeriods) && s.planPeriods.includes(p)) || (s.planDate && half(s.planDate) === p))); return { p, e, g: goal(p), seen, planned }; });
  return card('pipoca', rows.map(r => `<div style="margin-bottom:12px"><small>Quinzena ${br(r.p)}–${br(r.e)}</small>${bar(pct(r.seen.length, r.g), '#283644')}<small><b>${r.seen.length} de ${r.g}</b> filmes${r.planned.length ? ' · ' + r.planned.length + ' planejado(s)' : ''}</small>${r.seen.length || r.planned.length ? `<div style="margin-top:4px">${r.seen.map(([id, s]) => `<span class="tag ok">✓ ${esc(title(id, s))}</span>`).join('')}${r.planned.map(([id, s]) => `<span class="tag">${esc(title(id, s))}</span>`).join('')}</div>` : ''}</div>`).join(''), { title: 'Pipoca · metas' });
}
const MEPS = { have: {}, busy: false };
async function marEpsLoad(ids) {
  const need = ids.filter(id => !(id in MEPS.have)); if (!need.length || MEPS.busy) return; MEPS.busy = true;
  try { const { data, error } = await sb.from('maratona_items').select('id,eps:payload->episodes,w:payload->watched').in('id', need); if (error) throw error; (data || []).forEach(r => { const es = Array.isArray(r.eps) ? r.eps : []; const t0 = today(); MEPS.have[r.id] = { total: es.length, aired: es.filter(e => !e.date || e.date <= t0).length, seen: Object.values(r.w || {}).filter(x => x && x.date).length }; }); need.forEach(id => { if (!(id in MEPS.have)) MEPS.have[id] = null; }); render(); }
  catch (e) { need.forEach(id => MEPS.have[id] = null); }
  MEPS.busy = false;
}
function maratonaWeekCard(a, span = 's6') {
  const T = 'Maratona · semana';
  if (!D.maratona) return card('maratona', errOf('maratona') || empty('Carregando…'), { span, title: T });
  const rows = D.maratona.filter(r => !r.del || r.del === false || r.del === 'false'), byId = Object.fromEntries(rows.map(r => [r.id, r]));
  const name = r => r.t || r.o || String(r.id).replace(/^show:/, '');
  const ep = k => { const [s, n] = String(k).split(':'); return s + '×' + String(n || '').padStart(2, '0'); };
  const per = {};
  rows.filter(r => r.k === 'plan' && byId[r.sid] && (r.wk || monday(r.dt || '1970-01-05')) === a).forEach(p => { (per[p.sid] ||= new Set()); (Array.isArray(p.keys) ? p.keys : []).forEach(k => per[p.sid].add(k)); });
  let tot = 0, seenAll = 0;
  const cards = Object.entries(per).map(([sid, ks]) => {
    const f = byId[sid], keys = [...ks].sort((x, y) => { const [a1, b1] = x.split(':').map(Number), [a2, b2] = y.split(':').map(Number); return a1 - a2 || b1 - b2; }), cov = safeUrl(f.cover);
    const seen = keys.filter(k => f.w?.[k]?.date), done = keys.length && seen.length === keys.length; tot += keys.length; seenAll += seen.length;
    const sp = MEPS.have[sid], serie = sp && sp.total ? `<span class="ms-prog">${bar(pct(sp.seen, sp.total), '#82556c')}<small>Série: ${sp.seen} de ${sp.total} episódios</small></span>` : '';
    return { done, html: `<a class="mweek${done ? ' done' : ''}" href="${esc(APPS.maratona.url)}" target="_blank" rel="noopener">${cov ? `<img src="${esc(cov)}" alt="" loading="lazy">` : `<span class="nocov">📺</span>`}<span class="t"><b>${esc(name(f))}</b><small>${keys.map(k => { const w = f.w?.[k]?.date; return `<i class="${w ? 'ok' : ''}" title="${w ? 'visto ' + esc(brDay(w)) : 'a assistir'}">${esc(ep(k))}</i>`; }).join('')}</small><small class="st">Na semana: ${seen.length}/${keys.length}</small>${serie}</span></a>` };
  }).sort((x, y) => x.done - y.done);
  if (Object.keys(per).length) setTimeout(() => marEpsLoad(Object.keys(per)), 0);
  const body = cards.length ? `<div class="mhead"><b>${seenAll} de ${tot}</b> episódios assistidos${bar(pct(seenAll, tot), '#82556c')}</div><div class="mweeks">${cards.map(c => c.html).join('')}</div>` : empty('Nenhum episódio escolhido para esta semana no Maratona.');
  return card('maratona', body, { span, title: T });
}
let PIPOCA_POSTERS = null;
function pipocaInfo() {
  if (PIPOCA_POSTERS && PIPOCA_POSTERS.n === (D.pipocaSrc || []).length) return PIPOCA_POSTERS;
  const norm = x => String(x).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const parse = t => { let title = String(t || '').replace(/^\s*\d{1,3}[.)]\s+/, '').replace(/\s*\[a lançar\]\s*$/i, '').trim(); const m = title.match(/\s*(?:\((\d{4})\)|[—–-]\s*(\d{4}))\s*$/), year = m ? (m[1] || m[2]) : ''; if (m) title = title.slice(0, m.index).trim(); return { title, year }; };
  const byId = {}, byTitle = {};
  for (const x of D.pipocaSrc || []) { if (x.h === true || x.h === 'true' || !x.t) continue; const { title, year } = parse(x.t), n = norm(title); const v = { title, poster: safeUrl(x.p) }; const id = 'film:' + n + ':' + year; if (!byId[id] || (!byId[id].poster && v.poster)) byId[id] = v; if (!byTitle[n] || (!byTitle[n].poster && v.poster)) byTitle[n] = v; }
  return PIPOCA_POSTERS = { n: (D.pipocaSrc || []).length, get: id => byId[id] || byTitle[String(id).split(':')[1]] || null };
}
function pipocaWeekCard(a, span = 's6') {
  const T = 'Pipoca · quinzena';
  if (!D.pipoca) return card('pipoca', errOf('pipoca') || empty('Carregando…'), { span, title: T });
  const b = addDays(a, 6), half = d => d.slice(0, 8) + (+d.slice(8) <= 15 ? '01' : '16'), periods = [...new Set([half(a), half(b)])];
  const I = pipocaInfo(), st = Object.fromEntries(D.pipoca.map(r => [r.id, r.payload || {}]));
  const films = D.pipoca.filter(r => String(r.id).startsWith('film:') && r.payload && !r.payload.deleted);
  const title = r => r.payload.title || I.get(r.id)?.title || String(r.id).split(':')[1].replace(/(^|\s)\S/g, c => c.toUpperCase());
  const poster = r => safeUrl(r.payload.poster) || I.get(r.id)?.poster || '';
  const inP = d => d && periods.includes(half(d));
  const list = films.filter(r => { const s = r.payload; return (s.watchedDate && inP(s.watchedDate)) || (!s.watchedDate && ((Array.isArray(s.planPeriods) && s.planPeriods.some(p => periods.includes(p))) || inP(s.planDate))); })
    .sort((x, y) => (!!x.payload.watchedDate - !!y.payload.watchedDate) || title(x).localeCompare(title(y)));
  const goal = periods.reduce((n, p) => { const g = st['quinzena:' + p]?.goal; return n + (Number.isInteger(g) && g >= 0 ? g : 3); }, 0), seen = list.filter(r => r.payload.watchedDate).length;
  const qlabel = periods.map(p => br(p) + '–' + br(p.endsWith('01') ? p.slice(0, 8) + '15' : monthEnd(p.slice(0, 7)))).join(' e ');
  const items = list.map(r => { const s = r.payload, pst = poster(r), w = s.watchedDate; return `<a class="pfilm${w ? ' done' : ''}" href="${esc(APPS.pipoca.url)}" target="_blank" rel="noopener" title="${esc(title(r))}">${pst ? `<img src="${esc(pst)}" alt="" loading="lazy">` : `<span class="nocov">🎬</span>`}<b>${esc(title(r))}</b><small>${w ? '✓ visto ' + esc(br(w)) : s.planDate ? 'para ' + esc(brDay(s.planDate)) : 'na quinzena'}</small></a>`; }).join('');
  const body = list.length ? `<div class="mhead"><b>${seen} de ${goal}</b> filmes · quinzena ${esc(qlabel)}${bar(pct(seen, goal), '#283644')}</div><div class="pfilms">${items}</div>` : empty('Nenhum filme escolhido para esta quinzena no Pipoca.');
  return card('pipoca', body, { span, title: T });
}
function maratonaCard(a, b, span = 's4') {
  if (!D.maratona) return card('maratona', errOf('maratona') || empty('Carregando…'), { span });
  const rows = D.maratona.filter(r => !r.del || r.del === false || r.del === 'false');
  const shows = rows.filter(r => r.k === 'show'), goal = Number(rows.find(r => r.id === 'settings')?.goal) || 0;
  const name = r => r.t || r.o || r.id.replace(/^show:/, '').replace(/\b\w/g, c => c.toUpperCase());
  const eps = shows.flatMap(s => Object.values(s.w || {}).filter(w => w && w.date && w.date >= a && w.date <= b).map(w => ({ s, w })));
  const per = {}; eps.forEach(x => per[x.s.id] = (per[x.s.id] || 0) + 1);
  const y = a.slice(0, 4), done = shows.filter(s => s.st === 'Concluída' && String(s.done || '').startsWith(y)).length;
  const watching = shows.filter(s => s.st === 'Assistindo');
  return card('maratona', `<div class="kv"><div><small>Episódios no período</small><b>${eps.length}</b></div><div><small>Séries concluídas em ${y}</small><b>${done}${goal ? ' / ' + goal : ''}</b></div></div>${goal ? `<div style="margin-top:8px"><small>Meta anual de séries</small>${bar(pct(done, goal), '#b0566a')}</div>` : ''}
  ${Object.keys(per).length ? `<div class="agday" style="margin-top:12px">Assistidos</div><div>${Object.entries(per).sort((x, y2) => y2[1] - x[1]).slice(0, 6).map(([id, n]) => `<span class="tag">${esc(name(shows.find(s => s.id === id)))} · ${n} ep.</span>`).join('')}</div>` : ''}
  ${watching.length ? `<div class="agday" style="margin-top:12px">Assistindo</div><div>${watching.slice(0, 6).map(s => `<span class="tag">${esc(name(s))}</span>`).join('')}</div>` : ''}`, { span, title: 'Maratona · metas' });
}
const GAR = { cache: {}, busy: {}, cat: '', more: false };
async function garLoad(a, b) {
  const k = a + '|' + b; if (GAR.busy[k] || GAR.cache[k]) return; GAR.busy[k] = true;
  try { GAR.cache[k] = await all('garimpo_items', 'id,s:payload->>savedAt,c:payload->>category,th:payload->>thumb,u:payload->>url,t:payload->>title,au:payload->>authorName,tx:payload->>text', q => q.gte('payload->>savedAt', a).lte('payload->>savedAt', b + '~')); }
  catch (e) { GAR.cache[k] = { err: e.message }; }
  GAR.busy[k] = false; render();
}
function garimpoCard(a, b) {
  const k = a + '|' + b, c = GAR.cache[k];
  if (!c) { garLoad(a, b); return card('garimpo', empty('Carregando os salvos…'), { span: 's8', title: 'Garimpo · salvos do mês' }); }
  if (c.err) return card('garimpo', `<div class="err">${esc(c.err)}</div>`, { span: 's8', title: 'Garimpo · salvos do mês' });
  const items = c.filter(x => x.s && x.s >= a && x.s <= b + '~').sort((x, y) => String(y.s).localeCompare(String(x.s)));
  const catOf = x => x.c && x.c !== 'false' ? x.c : 'Sem categoria', by = {};
  items.forEach(x => by[catOf(x)] = (by[catOf(x)] || 0) + 1);
  const cats = Object.entries(by).sort((x, y) => y[1] - x[1]);
  const shown = items.filter(x => !GAR.cat || catOf(x) === GAR.cat), lim = 200;
  const chips = `<div class="garchips"><button data-act="gar-cat" data-cat="" class="${GAR.cat ? '' : 'on'}">Tudo · ${items.length}</button>${cats.map(([n, q]) => `<button data-act="gar-cat" data-cat="${esc(n)}" class="${GAR.cat === n ? 'on' : ''}">${esc(n)} · ${q}</button>`).join('')}</div>`;
  const grid = shown.length ? `<div class="gargrid">${shown.slice(0, lim).map(x => { const img = safeUrl(x.th), href = safeUrl(x.u) || APPS.garimpo.url, cap = x.t || x.au || (x.tx || '').slice(0, 60); return `<a class="garit" href="${esc(href)}" target="_blank" rel="noopener" title="${esc(catOf(x) + (cap ? ' · ' + cap : ''))}">${img ? `<img src="${esc(img)}" alt="" loading="lazy">` : `<span class="gartxt">${esc((x.tx || x.t || 'Salvo').slice(0, 90))}</span>`}<span class="garcat">${esc(catOf(x))}</span></a>`; }).join('')}</div>${shown.length > lim ? `<button class="ghost" data-act="gar-more" style="color:var(--sage);padding:8px 0">Ver todos os ${shown.length}</button>` : ''}` : empty('Nada salvo neste período.');
  return card('garimpo', chips + grid, { span: 's8', title: 'Garimpo · salvos do mês' });
}
/* Roda da vida (Pião): a última revisão feita antes do trimestre começar */
function rodaSvg(areas, scores, prev) {
  const C = 200, CY = 175, R = 120, n = areas.length; if (!n) return ''; const step = 2 * Math.PI / n, pt = (r, a) => [C + r * Math.cos(a), CY + r * Math.sin(a)].map(v => v.toFixed(1));
  const wedge = (r, a0, a1) => { if (r <= 0) return ''; const [x0, y0] = pt(r, a0), [x1, y1] = pt(r, a1); return `M${C} ${CY}L${x0} ${y0}A${r} ${r} 0 0 1 ${x1} ${y1}Z`; };
  let s = '<svg class="roda" viewBox="-30 -5 460 360" role="img" aria-label="Roda da vida">';
  areas.forEach((a, i) => { const a0 = -Math.PI / 2 + i * step; s += `<path d="${wedge(R, a0, a0 + step)}" fill="${esc(a.color)}" opacity=".14"/>`; });
  for (let k = 1; k <= 10; k++) s += `<circle cx="${C}" cy="${CY}" r="${R * k / 10}" fill="none" stroke="${k % 5 ? '#3b222018' : '#3b222040'}" stroke-width="${k === 10 ? 1.4 : .7}"/>`;
  areas.forEach((a, i) => {
    const a0 = -Math.PI / 2 + i * step, a1 = a0 + step, v = scores[a.id];
    if (typeof v === 'number') s += `<path d="${wedge(R * v / 10, a0, a1)}" fill="${esc(a.color)}" opacity=".9" stroke="#fff" stroke-width="1.5"/>`;
    const [lx, ly] = pt(R, a0); s += `<line x1="${C}" y1="${CY}" x2="${lx}" y2="${ly}" stroke="#fff" stroke-width="2"/>`;
    const p = prev?.[a.id]; if (typeof p === 'number' && p > 0) { const [x0, y0] = pt(R * p / 10, a0), [x1, y1] = pt(R * p / 10, a1); s += `<path d="M${x0} ${y0}A${R * p / 10} ${R * p / 10} 0 0 1 ${x1} ${y1}" fill="none" stroke="#3b2220" stroke-width="1.6" stroke-dasharray="4 4"/>`; }
    const mid = a0 + step / 2, [tx, ty] = pt(R + 14, mid), cos = Math.cos(mid), anchor = Math.abs(cos) < .25 ? 'middle' : cos > 0 ? 'start' : 'end', dy = Math.sin(mid) < -.5 ? -4 : Math.sin(mid) > .5 ? 10 : 4;
    s += `<text x="${tx}" y="${(+ty + dy).toFixed(1)}" text-anchor="${anchor}" font-size="11" fill="#3b2220">${esc(a.name.length > 16 ? a.name.slice(0, 15) + '…' : a.name)}${typeof v === 'number' ? `<tspan font-weight="700" dx="4">${String(v).replace('.', ',')}</tspan>` : ''}</text>`;
  });
  return s + '</svg>';
}
/* semestre e ano: média das revisões feitas no período × média do período anterior (vazias não contam) */
function rodaMediaCard(S, revs, qOf, a, b, nM, span, T) {
  const areas = (S.areas || []).filter(x => !x.off);
  const inP = (x0, x1) => revs.filter(r => r.q >= qOf(x0) && r.q <= qOf(x1));
  const avgOf = list => { const o = {}; areas.forEach(x => { const v = list.map(r => r.scores[x.id]).filter(v => typeof v === 'number'); if (v.length) o[x.id] = Math.round(sum(v) / v.length * 10) / 10; }); return o; };
  const pa = addMonths(a, -nM), pb = addDays(a, -1), cur = inP(a, b), old = inP(pa, pb);
  const lab = (x0) => nM > 6 ? 'de ' + x0.slice(0, 4) : (+x0.slice(5, 7) <= 6 ? '1º' : '2º') + ' semestre ' + x0.slice(0, 4);
  const qN = list => { const l = list.map(r => +r.q.slice(-1) + 'º'); return (l.length > 1 ? l.slice(0, -1).join(', ') + ' e ' + l.at(-1) : l[0]) + ' tri'; };
  if (!cur.length && !old.length) return card('piao', empty('Ainda não há revisão da roda da vida no Pião neste período nem no anterior.'), { span, title: T });
  const main = cur.length ? cur : old, sc = avgOf(main), pv = cur.length && old.length ? avgOf(old) : null;
  const lastImp = [...main].reverse().find(r => r.importance)?.importance;
  let w = 0, t = 0; areas.forEach(x => { const v = sc[x.id]; if (typeof v !== 'number') return; const i = lastImp ? (lastImp[x.id] ?? 3) : 1; w += i; t += i * v; });
  const avg = w ? t / w : null, f1 = v => (Math.round(v * 10) / 10).toLocaleString('pt-BR');
  const sorted = areas.filter(x => typeof sc[x.id] === 'number').sort((x, y) => sc[y.id] - sc[x.id]);
  const list = sorted.map(x => { const v = sc[x.id], p0 = pv?.[x.id], dd = typeof p0 === 'number' ? Math.round((v - p0) * 10) / 10 : null; return `<div class="rd-row"><span class="dot" style="background:${esc(x.color)}"></span><span class="rd-n">${esc(x.name)}</span><b>${f1(v)}</b><i class="${dd > 0 ? 'up' : dd < 0 ? 'down' : ''}">${dd == null || dd === 0 ? '' : (dd > 0 ? '+' : '') + f1(dd)}</i></div>`; }).join('');
  const what = cur.length ? `Média ${nM > 6 ? 'do ano' : 'do semestre'} · ${cur.length} revisão(ões): ${qN(cur)}` : `Ainda sem revisão ${nM > 6 ? 'neste ano' : 'neste semestre'} · mostrando a média ${nM > 6 ? 'de ' + pa.slice(0, 4) : 'do ' + lab(pa)} (${qN(old)})`;
  const head = `<div class="rd-head"><div><small>${what}</small><b>${avg != null ? f1(avg) : '—'}</b><span>${lastImp ? 'média pelo que importa' : 'de média'}</span></div>${pv ? `<small class="muted">tracejado: média ${nM > 6 ? 'de ' + pa.slice(0, 4) : 'do ' + lab(pa)} (${qN(old)})</small>` : cur.length ? `<small class="muted">sem revisão no período anterior para comparar</small>` : ''}</div>`;
  return card('piao', `<div class="rd">${head}<div class="rd-body"><div class="rd-wheel">${rodaSvg(areas, sc, pv)}</div><div class="rd-list">${list}</div></div></div>`, { span, title: T });
}
function rodaCard(a, b, span = 's12') {
  const S = D.piao, T = 'Pião · roda da vida'; if (!S) return card('piao', errOf('piao') || empty('Carregando…'), { span, title: T });
  const qOf = d => d.slice(0, 4) + '-T' + (Math.floor((+d.slice(5, 7) - 1) / 3) + 1), q = qOf(a);
  const revs = [...(S.reviews || [])].filter(r => r && r.q && r.scores).sort((x, y) => x.q < y.q ? -1 : 1);
  const nM = monthsOf(a, b).length;
  if (nM > 3) return rodaMediaCard(S, revs, qOf, a, b, nM, span, T);
  let r = [...revs].reverse().find(x => x.q < q), own = false;
  if (!r) { const qb = qOf(b); r = [...revs].reverse().find(x => x.q >= q && x.q <= qb); own = !!r; }
  if (!r) return card('piao', empty('Ainda não há revisão da roda da vida no Pião antes deste ' + perName(a, b) + '.'), { span, title: T });
  const prev = [...revs].reverse().find(x => x.q < r.q);
  const areas = (S.areas || []).filter(x => !x.off), imp = id => r.importance?.[id] ?? 3;
  let w = 0, t = 0; areas.forEach(x => { const v = r.scores[x.id]; if (typeof v !== 'number') return; const i = r.importance ? imp(x.id) : 1; w += i; t += i * v; });
  const avg = w ? t / w : null, qLab = x => +x.slice(-1) + 'º trimestre ' + x.slice(0, 4);
  const sorted = areas.filter(x => typeof r.scores[x.id] === 'number').sort((x, y) => r.scores[y.id] - r.scores[x.id]);
  const list = sorted.map(x => { const v = r.scores[x.id], pv = prev?.scores?.[x.id], dd = typeof pv === 'number' ? v - pv : null; return `<div class="rd-row"><span class="dot" style="background:${esc(x.color)}"></span><span class="rd-n">${esc(x.name)}${r.notes?.[x.id] ? `<small>${esc(r.notes[x.id])}</small>` : ''}</span><b>${v}</b><i class="${dd > 0 ? 'up' : dd < 0 ? 'down' : ''}">${dd == null || dd === 0 ? '' : (dd > 0 ? '+' : '') + dd}</i></div>`; }).join('');
  const head = `<div class="rd-head"><div><small>${own ? 'Revisão deste ' + perName(a, b) + ' (não há uma anterior)' : 'Ponto de partida: revisão do ' + esc(qLab(r.q))}${r.date ? ' · feita em ' + esc(br(r.date)) : ''}</small><b>${avg != null ? avg.toFixed(1).replace('.', ',') : '—'}</b><span>${r.importance ? 'média pelo que importa' : 'de média'}</span></div>${prev ? `<small class="muted">tracejado: ${esc(qLab(prev.q))}</small>` : ''}</div>`;
  return card('piao', `<div class="rd">${head}<div class="rd-body"><div class="rd-wheel">${rodaSvg(areas, r.scores, prev?.scores)}</div><div class="rd-list">${list}</div></div></div>`, { span, title: T });
}
function cultivoCard(a, b, span = 's12') {
  const S = D.cultivo; if (!S) return card('cultivo', errOf('cultivo') || empty('Carregando…'), { span });
  const t = today(), ps = (S.promises || []).filter(p => p.start <= b && p.end >= a).sort((x, y) => (x.order ?? 0) - (y.order ?? 0));
  if (!ps.length) return card('cultivo', empty('Nenhuma promessa neste período.'), { span, title: 'Cultivo · promessas' });
  const doneOf = p => Math.max(0, Math.floor(Number(p.creditedDays) || 0)) + Object.keys(p.log || {}).filter(k => (p.prayerIds?.length || 0) > 0 && p.prayerIds.every(id => (p.log[k] || []).includes(id))).length;
  return card('cultivo', `<div class="cols2">${ps.map(p => { const d = doneOf(p), tot = Number(p.days) || 1, todayOk = (p.prayerIds?.length || 0) > 0 && p.prayerIds.every(id => (p.log?.[t] || []).includes(id)); return `<div class="li" style="border:0"><span class="t"><b>${esc(p.name)}</b>${bar(pct(d, tot), '#d63b3b')}<small>${p.start > t ? 'Começa em ' + br(p.start) : d + ' de ' + tot + ' dias'} · até ${br(p.end)}${p.start <= t && p.end >= t ? (todayOk ? ' · <span class="tag ok">rezada hoje</span>' : ' · <span class="tag warn">falta hoje</span>') : ''}</small></span></div>`; }).join('')}</div>`, { span, title: 'Cultivo · promessas' });
}
/* ---------- MÊS: Pipoca, Maratona, Estante e Ensaio com imagens ---------- */
function pipocaMonthCard(a, b, span = 's4') {
  const T = 'Pipoca · mês'; if (!D.pipoca) return card('pipoca', errOf('pipoca') || empty('Carregando…'), { span, title: T });
  const I = pipocaInfo(), st = Object.fromEntries(D.pipoca.map(r => [r.id, r.payload || {}]));
  const films = D.pipoca.filter(r => String(r.id).startsWith('film:') && r.payload && !r.payload.deleted);
  const title = r => r.payload.title || I.get(r.id)?.title || String(r.id).split(':')[1].replace(/(^|\s)\S/g, c => c.toUpperCase());
  const poster = r => safeUrl(r.payload.poster) || I.get(r.id)?.poster || '';
  const m = a.slice(0, 7), qs = [[m + '-01', m + '-15'], [m + '-16', monthEnd(m)]], half = d => d.slice(0, 8) + (+d.slice(8) <= 15 ? '01' : '16');
  const goal = p => { const n = st['quinzena:' + p]?.goal; return Number.isInteger(n) && n >= 0 ? n : 3; };
  const tile = r => { const w = r.payload.watchedDate, pst = poster(r); return `<a class="pfilm${w ? ' done' : ''}" href="${esc(APPS.pipoca.url)}" target="_blank" rel="noopener" title="${esc(title(r))}">${pst ? `<img src="${esc(pst)}" alt="" loading="lazy">` : '<span class="nocov">🎬</span>'}<b>${esc(title(r))}</b><small>${w ? '✓ ' + esc(br(w)) : 'planejado'}</small></a>`; };
  let tot = 0, g = 0;
  const qh = qs.map(([p, e]) => { const seen = films.filter(r => r.payload.watchedDate >= p && r.payload.watchedDate <= e), plan = films.filter(r => !r.payload.watchedDate && ((Array.isArray(r.payload.planPeriods) && r.payload.planPeriods.includes(p)) || (r.payload.planDate && half(r.payload.planDate) === p))); tot += seen.length; g += goal(p);
    return `<div class="agday" style="margin-top:10px">${br(p)}–${br(e)} · ${seen.length} de ${goal(p)}</div>${seen.length || plan.length ? `<div class="pfilms pfm">${[...plan, ...seen].map(tile).join('')}</div>` : '<small class="muted">Nenhum filme nesta quinzena.</small>'}`; }).join('');
  return card('pipoca', `<div class="mhead"><b>${tot} de ${g}</b> filmes no mês${bar(pct(tot, g), '#283644')}</div>${qh}`, { span, title: T });
}
// episódios escolhidos no Maratona para as semanas que tocam o período, por série
function marPlanned(a, b) {
  const rows = (D.maratona || []).filter(r => !r.del || r.del === false || r.del === 'false'), o = {};
  const shows = new Set(rows.filter(r => r.k === 'show').map(r => r.id));
  rows.filter(r => r.k === 'plan' && shows.has(r.sid)).forEach(p => { const w = p.wk || monday(p.dt || '1970-01-05'); if (addDays(w, 6) >= a && w <= b) { o[p.sid] ||= new Set(); (Array.isArray(p.keys) ? p.keys : []).forEach(k => o[p.sid].add(k)); } });
  return o;
}
function maratonaMonthCard(a, b, span = 's4') {
  const T = 'Maratona · mês'; if (!D.maratona) return card('maratona', errOf('maratona') || empty('Carregando…'), { span, title: T });
  const rows = D.maratona.filter(r => !r.del || r.del === false || r.del === 'false'), shows = rows.filter(r => r.k === 'show');
  const name = r => r.t || r.o || String(r.id).replace(/^show:/, '').replace(/(^|\s)\S/g, c => c.toUpperCase());
  const planK = marPlanned(a, b);
  const per = shows.map(s => ({ s, n: Object.values(s.w || {}).filter(w => w && w.date >= a && w.date <= b).length, pk: [...(planK[s.id] || [])] })).filter(x => x.n || x.pk.length).sort((x, y) => (x.pk.length ? 0 : 1) - (y.pk.length ? 0 : 1) || y.n - x.n);
  const plTot = sum(per.map(x => x.pk.length)), plSeen = sum(per.map(x => x.pk.filter(k => x.s.w?.[k]?.date).length));
  const watching = shows.filter(s => s.st === 'Assistindo' && !per.some(x => x.s.id === s.id));
  const ids = [...per.map(x => x.s.id), ...watching.map(s => s.id)]; if (ids.length) setTimeout(() => marEpsLoad(ids), 0);
  const tile = (s, n, pk = []) => { const cov = safeUrl(s.cover), sp = MEPS.have[s.id], fin = s.st === 'Concluída', ps = pk.filter(k => s.w?.[k]?.date).length; return `<a class="pfilm${fin ? ' fin' : ''}${pk.length && ps === pk.length ? ' done' : ''}" href="${esc(APPS.maratona.url)}" target="_blank" rel="noopener" title="${esc(name(s))}">${cov ? `<img src="${esc(cov)}" alt="" loading="lazy">` : '<span class="nocov">📺</span>'}<b>${esc(name(s))}</b><small>${pk.length ? `planejados: ${ps}/${pk.length}` : n ? n + ' ep. no mês' : 'assistindo'}${fin ? ' · ✓ concluída' : ''}</small>${sp && sp.total ? `<span class="pf-bar"><i style="width:${pct(sp.seen, sp.total)}%"></i></span><small>${sp.seen}/${sp.total} da série</small>` : ''}</a>`; };
  const eps = sum(per.map(x => x.n));
  return card('maratona', `<div class="mhead"><b>${eps}</b> episódio(s) no mês · <b>${plTot}</b> planejado(s)${plTot ? ` · ${plSeen} já visto(s)${bar(pct(plSeen, plTot), '#82556c')}` : ''}</div>${per.length || watching.length ? `<div class="pfilms pfm">${per.map(x => tile(x.s, x.n, x.pk)).join('')}${watching.slice(0, 6).map(s => tile(s, 0)).join('')}</div>` : empty('Nenhum episódio assistido neste mês.')}`, { span, title: T });
}
function estanteMonthCard(a, b, span = 's4') {
  const T = 'Estante · mês'; if (!D.lume) return card('estante', errOf('lume') || empty('Carregando…'), { span, title: T });
  const S = estante(), logs = S.logs.filter(l => l.date >= a && l.date <= b), pages = sum(logs.map(l => +l.pages || 0)), days = new Set(logs.filter(l => +l.pages > 0).map(l => l.date)).size;
  const plan = sum(S.plans.filter(p => p.date >= a && p.date <= b).map(p => +p.pages || 0));
  const lendo = Object.values(S.books).filter(bk => bk.status === 'Lendo').map(bk => bk._id);
  const canon = id => S.books[id]?._id || id;
  const ids = [...new Set([...logs.map(l => canon(l.bookId)), ...S.plans.filter(p => p.date >= a && p.date <= b).map(p => canon(p.bookId)), ...lendo])];
  const tile = id => { const bk = S.books[id]; if (!bk) return ''; const mp = sum(logs.filter(l => canon(l.bookId) === id).map(l => +l.pages || 0)), tp = S.total(id), cov = safeUrl(bk.cover), fin = bk.pages && tp >= bk.pages; return `<a class="pfilm${fin ? ' fin' : ''}" href="${esc(APPS.estante.url)}" target="_blank" rel="noopener" title="${esc(bk.title)}">${cov ? `<img src="${esc(cov)}" alt="" loading="lazy">` : `<span class="nocov">📖</span>`}<b>${esc(bk.title)}</b><small>${mp ? mp + ' pág. no mês' : bk.status === 'Lendo' ? 'lendo' : 'planejado'}${fin ? ' · ✓ terminado' : ''}</small>${bk.pages ? `<span class="pf-bar"><i style="width:${pct(tp, bk.pages)}%;background:#c9921a"></i></span><small>${Math.round(pct(tp, bk.pages))}% do livro</small>` : ''}</a>`; };
  return card('estante', `<div class="mhead"><b>${pages}</b> páginas no mês · <b>${plan}</b> planejadas · ${days} dia(s) lendo${plan ? bar(pct(pages, plan), '#c9921a') : ''}</div>${ids.length ? `<div class="pfilms pfm">${ids.map(tile).join('')}</div>` : empty('Nenhuma leitura registrada neste mês.')}`, { span, title: T });
}
// texto escolhido no Ensaio para o período: por semana que toca o período ou, nos antigos, por dia
const ensPlanned = (x, a, b) => Array.isArray(x.planWeeks) ? x.planWeeks.some(w => w <= b && addDays(w, 6) >= a) : /^\d{4}-\d{2}-\d{2}$/.test(x.planned || '') && x.planned >= a && x.planned <= b;
function ensaioMonthCard(a, b, span = 's8') {
  const T = 'Ensaio · mês'; if (!D.ensaio) return card('ensaio', errOf('ensaio') || empty('Carregando…'), { span, title: T });
  const it = rowsP(D.ensaio).filter(x => x.title && x._id !== 'settings');
  const inM = x => ensPlanned(x, a, b);
  const isRead = x => x.status === 'done' && String(x.completed || '').slice(0, 10) >= a && String(x.completed || '').slice(0, 10) <= b;
  const list = it.filter(x => inM(x) || isRead(x)).sort((x, y) => (x.status === 'done') - (y.status === 'done') || String(y.completed || '').localeCompare(String(x.completed || '')));
  const nRead = it.filter(isRead).length, nPlan = it.filter(inM).length, mins = list.filter(isRead).reduce((n, x) => n + (Number(x.minutes) || 0), 0);
  const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
  const tile = x => { const done = x.status === 'done', ic = ['Palestra', 'Entrevista', 'Debate'].includes(x.type) ? '🎤' : x.type === 'Livro' ? '📖' : '📰', site = x.source || host(x.url);
    return `<a class="ens${done ? ' done' : ''}" href="${esc(safeUrl(x.url) || APPS.ensaio.url)}" target="_blank" rel="noopener"><span class="ens-top"><em>${ic} ${esc(x.type || 'Texto')}</em>${x.minutes ? `<i>⏱ ${esc(x.minutes)} min</i>` : ''}</span><b class="ens-t">${esc(x.title)}</b>${x.author ? `<span class="ens-a">por ${esc(x.author)}</span>` : ''}<span class="ens-f">${site ? `<span class="ens-s">↗ ${esc(site)}</span>` : '<span></span>'}<span class="ens-st">${done ? '✓ lido' + (x.completed ? ' ' + esc(br(String(x.completed).slice(0, 10))) : '') : 'a ler'}</span></span></a>`; };
  return card('ensaio', `<div class="mhead"><b>${nRead}/${nPlan}</b> textos lidos/planejados${mins ? ' · ' + mins + ' min de leitura' : ''}${nPlan ? bar(pct(nRead, nPlan), '#34483e') : ''}</div>${list.length ? `<div class="enss">${list.map(tile).join('')}</div>` : empty('Nenhum texto escolhido ou lido neste mês.')}`, { span, title: T });
}
const VITM = {};
async function vitLoad(a, b) {
  const k = a + '|' + b; if (VITM[k]) return; VITM[k] = { busy: true };
  try {
    const [al, tr, pl] = await Promise.all([
      all('discos_albums', 'id,title,artist,cover_url,itunes_cover_url,status,started_at,completed_at', q => q.in('status', ['ouvindo', 'concluido'])),
      all('discos_tracks', 'album_id,rating,updated_at', q => q.not('rating', 'is', null).gte('updated_at', a).lte('updated_at', b + 'T23:59:59')),
      all('discos_playlists', 'id,name,kind,month_label,cover_url,created_at', q => q.gte('created_at', a).lte('created_at', b + 'T23:59:59'))]);
    const miss = [...new Set(tr.map(t => t.album_id))].filter(id => !al.some(x => x.id === id));
    if (miss.length) al.push(...await all('discos_albums', 'id,title,artist,cover_url,itunes_cover_url,status,started_at,completed_at', q => q.in('id', miss)));
    VITM[k] = { al, tr, pl };
  } catch (e) { VITM[k] = { err: e.message || String(e) }; }
  render();
}
function vitrolaMonthCard(a, b, span = 's4') {
  const T = 'Vitrola · mês', V = VITM[a + '|' + b];
  if (!V) { vitLoad(a, b); return card('vitrola', empty('Carregando…'), { span, title: T }); }
  if (V.busy) return card('vitrola', empty('Carregando…'), { span, title: T });
  if (V.err) return card('vitrola', `<div class="err">${esc(V.err)}</div>`, { span, title: T });
  const done = V.al.filter(x => x.status === 'concluido' && x.completed_at >= a && x.completed_at <= b), now = V.al.filter(x => x.status === 'ouvindo');
  const rated = new Set(V.tr.map(t => t.album_id)), ratedN = rated.size, nTracks = V.tr.length;
  const avgOf = id => { const r = V.tr.filter(t => t.album_id === id).map(t => +t.rating); return r.length ? sum(r) / r.length : null; };
  const sugg = (D.vitPlans || []).filter(p => addDays(p.week, 6) >= a && p.week <= b).map(p => (D.discos || []).find(x => x.id === p.album_id)).filter(Boolean).map(x => ({ ...x, sugg: true }));
  const albums = [...done, ...V.al.filter(x => rated.has(x.id) && !done.includes(x)), ...now.filter(x => !done.includes(x) && !rated.has(x.id)), ...sugg.filter(x => !V.al.some(y => y.id === x.id))];
  const tile = x => { const cov = safeUrl(x.itunes_cover_url) || safeUrl(x.cover_url), av = avgOf(x.id); return `<a class="pfilm sq" href="${esc(APPS.vitrola.url)}" target="_blank" rel="noopener" title="${esc(x.title)} · ${esc(x.artist || '')}">${cov ? `<img src="${esc(cov)}" alt="" loading="lazy">` : '<span class="nocov">💿</span>'}<b>${esc(x.title)}</b><small>${esc(x.artist || '')}${av != null ? ' · ★ ' + av.toFixed(1) : ''}</small><small>${x.status === 'concluido' || rated.has(x.id) ? '✓ ouvido' : x.status === 'ouvindo' ? 'ouvindo' : x.sugg ? 'disco da semana' : ''}</small></a>`; };
  const heard = new Set([...done.map(x => x.id), ...rated]);
  const kv = `<div class="kv kv3" style="margin-top:0"><div><small>Ouvidos</small><b>${heard.size}</b></div><div><small>Com nota</small><b>${ratedN}</b></div><div><small>Playlists</small><b>${V.pl.length}</b></div></div>`;
  const sub = `<p class="muted" style="font-size:12px;margin:6px 0 8px">${nTracks ? nTracks + ' faixa(s) avaliada(s)' : 'Nenhuma faixa avaliada'}${now.length ? ' · ouvindo agora: ' + esc(now.slice(0, 2).map(x => x.title).join(', ')) : ''}</p>`;
  const pls = V.pl.length ? `<div class="agday" style="margin-top:10px">Playlists novas</div><div>${V.pl.map(p => `<span class="tag">🎧 ${esc(p.name)}${p.month_label ? ' · ' + esc(p.month_label) : ''}</span>`).join('')}</div>` : '';
  return card('vitrola', kv + sub + (albums.length ? `<div class="pfilms pfm">${albums.map(tile).join('')}</div>` : '') + pls, { span, title: T });
}
function bolsoMonthCard(a, b, span = 's4') {
  const S = D.bolso, T = 'Bolso · mês'; if (!S) return card('bolso', errOf('bolso') || empty('Carregando…'), { span, title: T });
  const m = a.slice(0, 7), tx = (S.tx || []).filter(t => t && !t.deleted && typeof t.date === 'string' && t.date.slice(0, 7) === m);
  const exp = tx.filter(t => t.kind === 'expense'), inc = tx.filter(t => t.kind === 'income'), out = sum(exp.map(t => +t.amount || 0)), inn = sum(inc.map(t => +t.amount || 0));
  const cats = {}; exp.forEach(t => { const c = t.category || 'Outros'; cats[c] = (cats[c] || 0) + (+t.amount || 0); });
  const ub = sum(exp.filter(t => UBER_RE.test(t.desc || '')).map(t => +t.amount || 0));
  const budget = (S.budget || []).filter(x => x.month === m), goals = S.goals || [];
  const boxBal = id => { const bx = (S.boxes || []).find(x => x.id === id); if (!bx) return 0; return (+bx.opening || 0) + sum((S.tx || []).filter(t => t.box === id && t.date <= today()).map(t => t.kind === 'deposit' ? +t.amount : t.kind === 'withdraw' ? -t.amount : 0)); };
  const kv = `<div class="kv kv3 kvm" style="margin-top:0"><div><small>Entrou</small><b>${brl(inn)}</b></div><div><small>Saiu</small><b>${brl(out)}</b></div><div><small>Saldo</small><b style="color:${inn - out >= 0 ? '#4f8a5f' : '#d0582f'}">${brl(inn - out)}</b></div></div>`;
  const bH = budget.length ? `<div class="agday" style="margin-top:12px">Limites do mês</div>` + budget.map(x => { const used = cats[x.category] || 0, over = used > x.limit; return `<div style="margin:6px 0"><div class="pxrow"><span>${esc(x.category)}</span><b style="${over ? 'color:#d0582f' : ''}">${brl(used)} / ${brl(x.limit)}</b></div>${bar(pct(used, x.limit), over ? '#d0582f' : '#b48a2c')}</div>`; }).join('') : '';
  const gH = goals.length ? `<div class="agday" style="margin-top:12px">Metas</div>` + goals.map(g => { const v = g.box ? boxBal(g.box) : +g.saved || 0; return `<div style="margin:6px 0"><div class="pxrow"><span>${esc(g.name)}</span><b>${brl(v)} / ${brl(g.target)}</b></div>${bar(pct(v, g.target), '#4f8a5f')}<small class="muted">${v >= g.target ? 'Meta alcançada ✓' : 'Faltam ' + brl(g.target - v)}${g.deadline ? ' · até ' + esc(br(g.deadline)) : ''}</small></div>`; }).join('') : '';
  const top = Object.entries(cats).sort((x, y) => y[1] - x[1]).slice(0, 5), mx = top[0]?.[1] || 1;
  const cH = top.length ? `<div class="agday" style="margin-top:12px">Onde mais gastei</div>` + top.map(([c, v]) => `<div class="pxrow"><span>${esc(c)}</span><b>${brl(v)}</b></div><div class="bar" style="margin:2px 0 6px"><i style="width:${v / mx * 100}%;background:#b48a2c"></i></div>`).join('') + (ub ? `<small class="muted">🚗 Uber e corridas no mês: ${brl(ub)}</small>` : '') : '';
  const none = !budget.length && !goals.length ? `<p class="muted" style="font-size:12px;margin:10px 0 0">Nenhum limite ou meta cadastrado no Bolso.</p>` : '';
  return card('bolso', kv + bH + gH + cH + none, { span, title: T });
}
function pixelMonthCard(a, b, span = 's4') {
  const T = 'Pixel · mês'; if (!D.pixelDays) return card('pixel', errOf('pixelDays') || empty('Carregando…'), { span, title: T });
  const dayTot = d => { const r = D.pixelDays.filter(x => x.day === d); return r.length ? sum(r.map(x => x.total)) : null; };
  const weeks = []; for (let w = monday(a); w <= b; w = addDays(w, 7)) { const ds = Array.from({ length: 7 }, (_, i) => addDays(w, i)).filter(d => d >= a && d <= b && d <= today()), v = ds.map(dayTot).filter(x => x != null); weeks.push({ w, n: v.length, avg: v.length ? sum(v) / v.length : null, tot: sum(v) }); }
  const had = weeks.filter(x => x.avg != null); if (!had.length) return card('pixel', empty('Sem tempo de tela registrado neste mês.'), { span, title: T });
  const mx = Math.max(...had.map(x => x.avg)), tot = sum(had.map(x => x.tot)), days = sum(had.map(x => x.n));
  const m = new Map(); D.pixelDays.filter(x => x.day >= a && x.day <= b).forEach(r => (r.apps || []).forEach(x => { const o = m.get(x.package) || { name: x.name || x.package, min: 0 }; o.min += Number(x.minutes) || 0; m.set(x.package, o); }));
  const apps = [...m.values()].sort((x, y) => y.min - x.min).slice(0, 4), amx = apps[0]?.min || 1;
  const wH = weeks.map(x => `<div class="pw-row"><span>${esc(br(x.w))}–${esc(br(addDays(x.w, 6)))}</span><i class="pw-b"><u style="width:${x.avg != null ? x.avg / mx * 100 : 0}%"></u></i><b>${x.avg != null ? hm(x.avg) + '/dia' : '—'}</b></div>`).join('');
  return card('pixel', `<div class="kv kv3" style="margin-top:0"><div><small>No mês</small><b>${hm(tot)}</b></div><div><small>Média/dia</small><b>${hm(tot / days)}</b></div><div><small>Dias</small><b>${days}</b></div></div><div class="agday" style="margin-top:12px">Por semana</div>${wH}<div class="agday" style="margin-top:12px">Apps do mês</div>${apps.map(x => `<div class="pxrow"><span>${esc(String(x.name).replace(/^\w/, c => c.toUpperCase()))}</span><b>${hm(x.min)}</b></div><div class="bar" style="margin:2px 0 6px"><i style="width:${x.min / amx * 100}%;background:#8463c4"></i></div>`).join('')}`, { span, title: T });
}
const CONFLICT_REASONS = { comunicacao: '💬 Comunicação', rotina: '🕰️ Tempo e rotina', tarefas: '🏠 Tarefas', dinheiro: '💳 Dinheiro', limites: '🚧 Limites', expectativas: '🎯 Expectativas', inseguranca: '💭 Insegurança', familia: '👥 Família', planos: '📅 Planos', outros: '📝 Outros' };
function mareMonthCard(a, b, span = 's4') {
  const T = 'Maré · mês'; if (D.emo == null && D.well == null) return card('mare', errOf('emo', 'well') || empty('Carregando…'), { span, title: T });
  const t0 = today(), fams = {}, cPeople = {}, cCats = {}, cDays = []; let anx = 0, conf = 0, reg = 0;
  const cell = d => {
    let es = (D.emo || []).filter(e => e.date === d); if (es.some(e => e.period === 'daily')) es = es.filter(e => e.period === 'daily');
    const w = (D.well || []).find(x => x.date === d)?.details; if (es.length || w) reg++;
    es.forEach(e => { if (MARE_FAM[e.family]) fams[e.family] = (fams[e.family] || 0) + 1; });
    if (w?.anxiety?.occurred === true) anx += w.anxiety.count || 1;
    if (w?.conflict?.occurred === true || (w?.conflict?.events || []).length) { const evs = w.conflict.events || []; conf += evs.length || 1; cDays.push(d); evs.forEach(ev => { if (ev.personName) cPeople[ev.personName] = (cPeople[ev.personName] || 0) + 1; (ev.categories || []).forEach(c => cCats[c] = (cCats[c] || 0) + 1); }); (w.conflict.categories || []).forEach(c => cCats[c] = (cCats[c] || 0) + 1); }
    const f = es[0] ? MARE_FAM[es[0].family] : null, h = mareVals(w, 'health').at(-1);
    return `<span class="mm-c${d === t0 ? ' now' : ''}${d > t0 ? ' fut' : ''}" title="${esc(brDay(d))}${es.length ? ' · ' + esc(es.map(y => y.specific || y.group_name || MARE_FAM[y.family]?.[0]).join(', ')) : ''}"><i style="${f ? 'background:' + f[1] : ''}" class="${f ? '' : 'e'}">${MARE_HEALTH[h] ? MARE_HEALTH[h][0] : ''}</i><small>${+d.slice(8)}</small></span>`;
  };
  const first = (pd(a).getDay() + 6) % 7, days = []; for (let d = a; d <= b; d = addDays(d, 1)) days.push(d);
  const grid = `<div class="mm-grid">${['S', 'T', 'Q', 'Q', 'S', 'S', 'D'].map(x => `<b>${x}</b>`).join('')}${'<span></span>'.repeat(first)}${days.map(cell).join('')}</div>`;
  const top = Object.entries(fams).sort((x, y) => y[1] - x[1]).slice(0, 3);
  const tags = `<div style="margin-top:10px">${top.map(([f, n]) => `<span class="tag" style="background:${MARE_FAM[f][1]}">${esc(MARE_FAM[f][0])} · ${n}</span>`).join('')}${anx ? `<span class="tag warn">${anx} crise(s) de ansiedade</span>` : reg ? '<span class="tag ok">Sem crises</span>' : ''}${conf ? `<span class="tag bad">${conf} conflito(s)</span>` : reg ? '<span class="tag ok">Sem conflitos</span>' : ''}</div><p class="muted" style="font-size:11px;margin:6px 0 0">${reg} dia(s) registrados · cor = emoção principal · emoji = saúde</p>`;
  const confH = `<div class="mc-box"><div class="mc-h"><b>Conflitos no mês</b><span class="mc-n${conf ? ' bad' : ''}">${conf}</span></div>${conf ? `<small>${cDays.length} dia(s): ${cDays.map(d => esc(br(d))).join(', ')}</small>${Object.keys(cPeople).length ? `<div>${Object.entries(cPeople).sort((x, y) => y[1] - x[1]).map(([p2, n]) => `<span class="tag">${esc(p2)} · ${n}</span>`).join('')}</div>` : ''}${Object.keys(cCats).length ? `<div>${Object.entries(cCats).sort((x, y) => y[1] - x[1]).map(([c, n]) => `<span class="tag warn">${esc(CONFLICT_REASONS[c] || c)} · ${n}</span>`).join('')}</div>` : ''}` : '<small>Nenhum conflito registrado. 💛</small>'}</div>`;
  return card('mare', grid + tags + confH, { span, title: T });
}
function sequenciaMonthCard(a, b, span = 's4') {
  const T = 'Sequência · mês'; if (!D.seqDaily) return card('sequencia', errOf('seqDaily') || empty('Carregando…'), { span, title: T });
  const by = Object.fromEntries(D.seqDaily.map(r => [r.day, r.data || {}])), t0 = today(), days = []; for (let d = a; d <= b; d = addDays(d, 1)) days.push(d);
  const row = (label, k) => { let T2 = 0, D2 = 0, S2 = 0, n = 0, full = 0; const dots = days.map(d => { const x = by[d]?.[k]; if (d > t0) return '<i class="fut"></i>'; if (!x || !x.total) return `<i class="nd" title="${esc(brDay(d))}: sem registro"></i>`; n++; T2 += x.total; D2 += x.done || 0; S2 += x.skip || 0; const f = (x.done || 0) / x.total; if (f >= 1) full++; return `<i style="background:color-mix(in srgb,#4f8a5f ${Math.round(25 + f * 75)}%,#fff)" title="${esc(brDay(d))}: ✓${x.done || 0} ✗${x.skip || 0} de ${x.total} · ${Math.round(f * 100)}%"></i>`; }).join('');
    return `<div class="sm-row"><div class="sw-lab"><b>${label}</b><small>${n ? `${Math.round(pct(D2, T2))}% feito · ✓${D2} ✗${S2} · ${full} dia(s) completos` : 'sem registro'}</small></div><div class="sm-dots">${dots}</div></div>`; };
  return card('sequencia', row('Rotina', 'today') + row('Casa', 'house') + `<small class="seqmeta">Cada bolinha é um dia: quanto mais verde, mais da rotina foi feita.</small>`, { span, title: T });
}
function postalMonthCard(a, b, span = 's4') {
  const S = D.postal, T = 'Postal · mês'; if (!S) return card('postal', errOf('postal') || empty('Carregando…'), { span, title: T });
  const ex = (S.experiences || []).filter(e => !e.deleted && e.date >= a && e.date <= b).sort((x, y) => (x.date + (x.time || '')).localeCompare(y.date + (y.time || '')));
  const done = ex.filter(e => e.status === 'Realizada'), cats = {}; done.forEach(e => { const c = e.category || 'Outros'; cats[c] = (cats[c] || 0) + 1; });
  const rated = done.filter(e => e.rating && !isNaN(+e.rating)), avg = rated.length ? sum(rated.map(e => +e.rating)) / rated.length : null;
  const trips = (S.trips || []).filter(t => !t.deleted && t.end >= a && t.start <= b);
  const tile = e => { const l = Array.isArray(e.photos) ? e.photos : [], v = l[+e.cover || 0] || l[0], id = v && /^drive:/.test(v) ? driveId(v) : '', u = v && !id ? safeUrl(v) : '';
    return `<a class="pw-post${e.status === 'Realizada' ? '' : ' plan'}" href="${esc(APPS.postal.url)}" target="_blank" rel="noopener"><span class="pw-ph">${id ? `<img data-drive="${esc(id)}" alt="">` : u ? `<img src="${esc(u)}" alt="">` : `<span style="font-size:24px">${e.category === 'Restaurantes' ? '🍽️' : '📍'}</span>`}${l.length > 1 ? `<i>${l.length}</i>` : ''}</span><b>${esc(e.name)}</b><small>${esc(brDay(e.date))}${e.status === 'Realizada' && e.rating ? ' · ★ ' + esc(e.rating) : e.status !== 'Realizada' ? ' · planejado' : ''}</small></a>`; };
  if (ex.some(e => (e.photos || []).some(v => /^drive:/.test(v)))) setTimeout(hydratePhotos, 0);
  const kv = `<div class="kv kv3" style="margin-top:0"><div><small>Visitados</small><b>${done.length}</b></div><div><small>Planejados</small><b>${ex.length - done.length}</b></div><div><small>Nota média</small><b>${avg != null ? '★ ' + avg.toFixed(1) : '—'}</b></div></div>`;
  const tags = Object.keys(cats).length ? `<div style="margin:8px 0 2px">${Object.entries(cats).sort((x, y) => y[1] - x[1]).map(([c, n]) => `<span class="tag">${c === 'Restaurantes' ? '🍽️' : '📍'} ${esc(c)} · ${n}</span>`).join('')}</div>` : '';
  const tr = trips.length ? `<div style="margin:4px 0">${trips.map(t => `<span class="tag">✈️ ${esc(t.name)} · ${br(t.start)}${t.end !== t.start ? '–' + br(t.end) : ''}</span>`).join('')}</div>` : '';
  return card('postal', kv + tags + tr + (ex.length ? `<div class="pw-grid cmp" style="margin-top:8px">${ex.map(tile).join('')}</div>` : empty('Nenhuma experiência neste mês.')), { span, title: T });
}
const ASTM = {};
function astralMonthCard(a, b, span = 's4 astrow') {
  const T = 'Astral · mês', C = window.AstralCalc, p = D.astral?.profile;
  if (!p) return card('astral', empty(D.astral ? 'Cadastre seu mapa no Astral.' : 'Carregando…'), { span, title: T });
  if (!C) { loadAstral(); return card('astral', empty('Carregando o céu do mês…'), { span, title: T }); }
  const y = +a.slice(0, 4), k = JSON.stringify(p) + y;
  let A = ASTM[k];
  if (!A) { try { const nat = C.natal(p), sj = C.saju(p); A = ASTM[k] = { ev: C.yearForecast(nat, y), sj, months: [...C.sajuMonths(sj, y - 1), ...C.sajuMonths(sj, y)] }; } catch (e) { return card('astral', `<div class="err">${esc(e.message)}</div>`, { span, title: T }); } }
  const A0 = pd(a), B1 = new Date(pd(b).getTime() + 86400000);
  const fDay = d => d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }).replace('.', ''), fTime = d => d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  const vs = x => String(x).replace(/([☀-⛿])/g, '$1︎');
  const imp = e => e.weight >= 3 || e.kind === 'eclipse' || e.kind === 'ingress' || (e.kind === 'station' && e.weight >= 2) || e.kind === 'moon';
  const ev = A.ev.filter(e => e.date >= A0 && e.date < B1 && imp(e)).sort((x, y2) => x.date - y2.date);
  const now = new Date(), sm = A.months.filter(m => m.start < B1 && m.end > A0);
  const sjH = sm.map(m => `<div class="as-sj${now >= m.start && now < m.end ? ' now' : ''}"><span class="as-han"><i class="el-${m.stem.el}">${m.stem.h}</i><i class="el-${m.branch.el}">${m.branch.h}</i></span><span><b>${fDay(m.start)} – ${fDay(m.end)}</b>${now >= m.start && now < m.end ? ' <em class="tag t-intenso">agora</em>' : ''}<small>${esc(m.stem.k)} ${esc(m.branch.k)} · ${esc(m.branch.a)} de ${esc(m.stem.el)}</small><small><b>${esc(m.god.n)}</b>: ${esc(m.god.t)}. No ramo, <b>${esc(m.godB.n)}</b>: ${esc(m.godB.t)}.</small></span></div>`).join('');
  const evH = ev.map(e => `<div class="as-ev${e.date < now ? ' past' : ''}"><span class="as-g">${esc(vs(e.glyph || '•'))}</span><span><b>${esc(e.title)}</b> <em class="tag t-${esc(e.tone)}">${esc(e.tone)}</em><small>${fDay(e.date)} · ${e.date.toLocaleDateString('pt-BR', { weekday: 'short' })}${e.kind === 'moon' || e.kind === 'eclipse' ? ' · ' + fTime(e.date) : ''}</small><span class="as-t">${esc(e.text)}</span>${e.from && e.until ? `<small>⏳ de ${fDay(e.from)} a ${fDay(e.until)}</small>` : e.until ? `<small>⏳ até ${fDay(e.until)}</small>` : ''}${e.tip ? `<span class="as-tip">💡 ${esc(e.tip)}</span>` : ''}</span></div>`).join('');
  return card('astral', `<div class="as-scroll">${sjH ? `<div class="agday" style="margin-top:0">Saju · meses solares</div>${sjH}` : ''}<div class="agday">Principais do mês · ${ev.length}</div>${evH || empty('Nada de importante neste mês.')}</div>`, { span, title: T });
}
function midiaNumCard(a, b, span = 's12') {
  const inR = d => d && String(d).slice(0, 10) >= a && String(d).slice(0, 10) <= b;
  const tile = (k, nums) => { const [[v, l], ...rest] = nums; return `<a class="mn-t" href="${esc(APPS[k].url)}" target="_blank" rel="noopener"><span class="mn-h"><img src="${esc(APPS[k].icon)}" alt="">${esc(APPS[k].n)}<i>↗</i></span><span class="mn-big"><b>${v}</b><small>${esc(l)}</small></span>${rest.length ? `<span class="mn-rows">${rest.map(([v2, l2]) => `<span><small>${esc(l2)}</small><b>${v2}</b></span>`).join('')}</span>` : ''}</a>`; };
  const out = [];
  if (D.pipoca) { const f = D.pipoca.filter(r => String(r.id).startsWith('film:') && r.payload && !r.payload.deleted); out.push(tile('pipoca', [[f.filter(r => inR(r.payload.watchedDate)).length, 'filmes vistos'], [f.filter(r => !r.payload.watchedDate && (r.payload.planPeriods || []).some(inR)).length, 'planejados']])); }
  if (D.maratona) { const sh = D.maratona.filter(r => r.k === 'show' && !(r.del === true || r.del === 'true')); out.push(tile('maratona', [[sum(sh.map(s2 => Object.values(s2.w || {}).filter(w => w && inR(w.date)).length)), 'episódios'], [sum(Object.values(marPlanned(a, b)).map(x => x.size)), 'planejados']])); }
  for (const k of ['prosa', 'diva']) if (D[k]) { const eps = rowsP(D[k]).filter(x => x.kind === 'episode'); out.push(tile(k, [[eps.filter(e => e.status === 'done' && inR(e.watched || e.lastListened)).length, k === 'prosa' ? 'ouvidos' : 'vistos'], [eps.filter(e => e.status === 'pending').length, 'na fila']])); }
  if (D.lume) { const S = estante(), logs = S.logs.filter(l => inR(l.date)); out.push(tile('estante', [[sum(logs.map(l => +l.pages || 0)), 'páginas'], [sum(S.plans.filter(p => inR(p.date)).map(p => +p.pages || 0)), 'planejadas']])); }
  const V = VITM[a + '|' + b]; if (!V) vitLoad(a, b);
  if (V && !V.busy && !V.err) { const rated = new Set(V.tr.map(t => t.album_id)), heard = new Set([...V.al.filter(x => x.status === 'concluido' && inR(x.completed_at)).map(x => x.id), ...rated]); out.push(tile('vitrola', [[heard.size, 'discos ouvidos'], [rated.size, 'com nota'], [V.pl.length, 'playlists']])); }
  else out.push(tile('vitrola', [['…', 'carregando']]));
  if (D.ensaio) { const it = rowsP(D.ensaio).filter(x => x.title && x._id !== 'settings'), rd = it.filter(x => x.status === 'done' && inR(x.completed)); out.push(tile('ensaio', [[rd.length, 'textos lidos'], [it.filter(x => ensPlanned(x, a, b)).length, 'planejados'], [sum(rd.map(x => Number(x.minutes) || 0)), 'min de leitura']])); }
  return `<section class="card ${span}"><div class="hd"><h2>Mídias em números</h2><span class="muted mn-per">${br(a)} – ${br(b)}</span></div><div class="mn-grid">${out.join('')}</div></section>`;
}
/* ---------- resumos do trimestre, semestre e ano ---------- */
const perName = (a, b) => { const n = monthsOf(a, b).length; return n > 6 ? 'ano' : n > 3 ? 'semestre' : n > 1 ? 'trimestre' : 'mês'; };
// barras verticais por mês, para quando o período tem muitos meses
const colBars = (items, color) => `<div class="cb-g">${items.map(x => `<span title="${esc(x.tip || '')}"><em>${x.txt ?? ''}</em><i>${(x.bars || [[x.p, color]]).map(([p, c]) => `<u style="height:${Math.max(0, Math.min(100, p || 0))}%;background:${c}"></u>`).join('')}</i><small>${esc(x.lab)}</small></span>`).join('')}</div>`;
const longP = (a, b) => monthsOf(a, b).length > 6;
const monthsOf = (a, b) => { const o = []; for (let m = a.slice(0, 7); m <= b.slice(0, 7);) { o.push(m); const [y, mm] = m.split('-').map(Number); m = mm === 12 ? `${y + 1}-01` : `${y}-${String(mm + 1).padStart(2, '0')}`; } return o; };
const mesCurto = m => MES[+m.slice(5) - 1].slice(0, 3).replace(/^./, c => c.toUpperCase());
function bolsoTriCard(a, b, span = 's4') {
  const S = D.bolso, T = 'Bolso · ' + perName(a, b); if (!S) return card('bolso', errOf('bolso') || empty('Carregando…'), { span, title: T });
  const tx = (S.tx || []).filter(t => t && !t.deleted && typeof t.date === 'string' && t.date >= a && t.date <= b);
  const exp = tx.filter(t => t.kind === 'expense'), inc = tx.filter(t => t.kind === 'income'), out = sum(exp.map(t => +t.amount || 0)), inn = sum(inc.map(t => +t.amount || 0));
  const ms = monthsOf(a, b).map(m => ({ m, out: sum(exp.filter(t => t.date.startsWith(m)).map(t => +t.amount || 0)), inn: sum(inc.filter(t => t.date.startsWith(m)).map(t => +t.amount || 0)) }));
  const mx = Math.max(1, ...ms.map(x => Math.max(x.out, x.inn)));
  const cats = {}; exp.forEach(t => { const c = t.category || 'Outros'; cats[c] = (cats[c] || 0) + (+t.amount || 0); });
  const top = Object.entries(cats).sort((x, y) => y[1] - x[1]).slice(0, 4), ub = sum(exp.filter(t => UBER_RE.test(t.desc || '')).map(t => +t.amount || 0));
  const kv = `<div class="kv kv3 kvm" style="margin-top:0"><div><small>Entrou</small><b>${brl(inn)}</b></div><div><small>Saiu</small><b>${brl(out)}</b></div><div><small>Saldo</small><b style="color:${inn - out >= 0 ? '#4f8a5f' : '#d0582f'}">${brl(inn - out)}</b></div></div>`;
  const mH = longP(a, b) ? `<div class="agday" style="margin-top:12px">Mês a mês</div>` + colBars(ms.map(x => ({ lab: mesCurto(x.m).slice(0, 1), tip: `${mesCurto(x.m)}: entrou ${brl(x.inn)} · saiu ${brl(x.out)}`, bars: [[x.inn / mx * 100, '#9cc8a6'], [x.out / mx * 100, '#e3a37f']] }))) + `<small class="muted">verde = entrou · laranja = saiu</small>` :
    `<div class="agday" style="margin-top:12px">Mês a mês</div>` + ms.map(x => `<div class="tb-m"><span>${mesCurto(x.m)}</span><span class="tb-bars"><i style="width:${x.inn / mx * 100}%;background:#9cc8a6"></i><i style="width:${x.out / mx * 100}%;background:#e3a37f"></i></span><b style="color:${x.inn - x.out >= 0 ? '#4f8a5f' : '#d0582f'}">${brl(x.inn - x.out)}</b></div>`).join('') + `<small class="muted">verde = entrou · laranja = saiu · à direita, o saldo</small>`;
  const cH = top.length ? `<div class="agday" style="margin-top:12px">Onde mais gastei</div>` + top.map(([c, v]) => `<div class="pxrow"><span>${esc(c)}</span><b>${brl(v)}</b></div>`).join('') + (ub ? `<div class="pxrow"><span>🚗 Uber e corridas</span><b>${brl(ub)}</b></div>` : '') : '';
  return card('bolso', kv + mH + cH, { span, title: T });
}
function fichTriCard(a, b, span = 's4') {
  const T = 'Fichário · ' + perName(a, b); if (!D.fichario) return card('fichario', errOf('fichario') || empty('Carregando…'), { span, title: T });
  const F = fich(), inR = x => x && x >= a && x <= b;
  const top = id => { let t = F.topics.find(x => x.id === id), n = 0; while (t && t.parent && n++ < 8) { const p2 = F.topics.find(x => x.id === t.parent); if (!p2) break; t = p2; } return t; };
  const ts = (F.F.tasks || []).filter(t => inR(t.day) || inR(t.due) || (!t.day && !t.due && t.week && t.week <= b && addDays(t.week, 6) >= a));
  if (!ts.length) return card('fichario', empty('Nenhuma tarefa planejada neste ' + perName(a, b) + '.'), { span, title: T });
  const done = ts.filter(t => t.done).length, g = {};
  ts.forEach(t => { const r = top(t.topic), k = r?.id || '_'; (g[k] ||= { t: r, n: 0, ok: 0 }).n++; if (t.done) g[k].ok++; });
  const when = t => t.day || t.due || t.week || '';
  const ms = monthsOf(a, b).map(m => { const l = ts.filter(t => when(t).startsWith(m)); return { m, n: l.length, ok: l.filter(t => t.done).length }; });
  const areas = Object.values(g).sort((x, y) => y.n - x.n);
  const head = `<div class="kv kv3" style="margin-top:0"><div><small>Planejadas</small><b>${ts.length}</b></div><div><small>Concluídas</small><b>${done}</b></div><div><small>Feito</small><b>${Math.round(pct(done, ts.length))}%</b></div></div>`;
  const mH = longP(a, b) ? `<div class="agday" style="margin-top:12px">Mês a mês</div>` + colBars(ms.map(x => ({ lab: mesCurto(x.m).slice(0, 1), p: pct(x.ok, x.n), txt: x.n ? x.ok : '', tip: `${mesCurto(x.m)}: ${x.ok} de ${x.n}` })), 'var(--sage)') :
    `<div class="agday" style="margin-top:12px">Mês a mês</div>` + ms.map(x => `<div class="pxrow"><span>${mesCurto(x.m)}</span><b>${x.ok}/${x.n}</b></div>${bar(pct(x.ok, x.n))}`).join('');
  const aH = `<div class="agday" style="margin-top:12px">Por área</div>` + areas.map(x => `<div class="pxrow"><span><span class="fa-dot" style="display:inline-block;background:${esc(x.t?.color || '#8c716a')}"></span> ${esc(x.t?.name || 'Sem área')}</span><b>${x.ok}/${x.n}${x.ok === x.n ? ' ✓' : ''}</b></div><div class="bar" style="margin:2px 0 6px"><i style="width:${pct(x.ok, x.n)}%;background:${esc(x.t?.color || '#8c716a')}"></i></div>`).join('');
  return card('fichario', head + mH + aH, { span, title: T });
}
function mareTriCard(a, b, span = 's4') {
  const T = 'Maré · ' + perName(a, b); if (D.emo == null && D.well == null) return card('mare', errOf('emo', 'well') || empty('Carregando…'), { span, title: T });
  const t0 = today(), fams = {}, H = { great: 5, ok: 4, 'so-so': 3, bad: 2, 'very-bad': 1 }, acc = { health: [] }; let anx = 0, conf = 0, reg = 0;
  Object.keys(MARE_SCALE).forEach(k => acc[k] = []);
  const dot = d => {
    if (d > t0) return '<i class="fut"></i>';
    let es = (D.emo || []).filter(e => e.date === d); if (es.some(e => e.period === 'daily')) es = es.filter(e => e.period === 'daily');
    const w = (D.well || []).find(x => x.date === d)?.details; if (es.length || w) reg++;
    es.forEach(e => { if (MARE_FAM[e.family]) fams[e.family] = (fams[e.family] || 0) + 1; });
    if (w?.anxiety?.occurred === true) anx += w.anxiety.count || 1;
    if (w?.conflict?.occurred === true || (w?.conflict?.events || []).length) conf += (w.conflict.events || []).length || 1;
    mareVals(w, 'health').forEach(h => H[h] && acc.health.push(H[h]));
    for (const k of Object.keys(MARE_SCALE)) { let vs = mareVals(w, k).map(Number).filter(n => n >= 1 && n <= 5); if (!vs.length && (k === 'energy' || k === 'stress')) vs = es.map(e => num(e[k])).filter(n => n >= 1 && n <= 5); acc[k].push(...vs); }
    const f = es[0] ? MARE_FAM[es[0].family] : null;
    return f ? `<i style="background:${f[1]}" title="${esc(brDay(d))} · ${esc(es.map(y => y.specific || y.group_name || MARE_FAM[y.family]?.[0]).join(', '))}"></i>` : `<i class="nd" title="${esc(brDay(d))} · sem registro"></i>`;
  };
  const byM = {}; for (let d = a; d <= b; d = addDays(d, 1)) (byM[d.slice(0, 7)] ||= []).push(dot(d));
  const dots = `<div class="wdq${monthsOf(a, b).length <= 3 ? ' wdq2' : ''}"><span class="wdq-ms">${Object.entries(byM).map(([m, l]) => `<span class="wdq-m"><small>${mesCurto(m)}</small><span class="wd-dots">${l.join('')}</span></span>`).join('')}</span></div>`;
  const avg = l => l.length ? sum(l) / l.length : null;
  const sc = [['Saúde', avg(acc.health), ['#d56b76', '#e49670', '#e4c17c', '#99ce9c', '#57ad82']], ...Object.entries(MARE_SCALE).map(([k, [n, c]]) => [n, avg(acc[k]), c])];
  const scH = `<div class="agday" style="margin-top:12px">Notas médias (de 1 a 5)</div>` + sc.map(([n, v, c]) => `<div class="tm-s"><span>${esc(n)}</span><i class="tm-b"><u style="width:${v ? v / 5 * 100 : 0}%;background:${v ? c[Math.round(v) - 1] : 'transparent'}"></u></i><b>${v ? v.toFixed(1).replace('.', ',') : '—'}</b></div>`).join('');
  const topF = Object.entries(fams).sort((x, y) => y[1] - x[1]).slice(0, 3);
  const tags = `<div style="margin-top:10px">${topF.map(([f, n]) => `<span class="tag" style="background:${MARE_FAM[f][1]}">${esc(MARE_FAM[f][0])} · ${n}</span>`).join('')}${anx ? `<span class="tag warn">${anx} crise(s) de ansiedade</span>` : reg ? '<span class="tag ok">Sem crises</span>' : ''}${conf ? `<span class="tag bad">${conf} conflito(s)</span>` : reg ? '<span class="tag ok">Sem conflitos</span>' : ''}</div><p class="muted" style="font-size:11px;margin:6px 0 0">${reg} dia(s) registrados · cada bolinha é um dia, na cor da emoção principal</p>`;
  return card('mare', dots + scH + tags, { span, title: T });
}
function seqTriCard(a, b, span = 's12') {
  const T = 'Sequência · ' + perName(a, b); if (!D.seqDaily) return card('sequencia', errOf('seqDaily') || empty('Carregando…'), { span, title: T });
  const by = Object.fromEntries(D.seqDaily.map(r => [r.day, r.data || {}])), t0 = today();
  const stat = (k, x0, x1) => { let T2 = 0, D2 = 0, full = 0, n = 0; for (let d = x0; d <= x1 && d <= t0; d = addDays(d, 1)) { const x = by[d]?.[k]; if (!x || !x.total) continue; n++; T2 += x.total; D2 += x.done || 0; if ((x.done || 0) >= x.total) full++; } return { p: T2 ? D2 / T2 * 100 : null, full, n }; };
  const ms = monthsOf(a, b);
  const row = (label, k) => { const all = stat(k, a, b); return `<div class="st-two st-seq"><div class="st-kv"><small><b>${label}</b></small><b>${all.p == null ? '—' : Math.round(all.p) + '%'}</b><small>${all.full} dia(s) completos</small></div><div style="flex:1">${longP(a, b) ? colBars(ms.map(m => { const x = stat(k, m + '-01', monthEnd(m)); return { lab: mesCurto(m).slice(0, 1), p: x.p, txt: x.p == null ? '' : Math.round(x.p), tip: `${mesCurto(m)}: ${x.p == null ? 'sem registro' : Math.round(x.p) + '%'}` }; }), '#4f8a5f') : ms.map(m => { const x = stat(k, m + '-01', monthEnd(m)); return `<div class="pw-row sq-row" title="${x.n} dia(s) registrados · ${x.full} completos"><span>${mesCurto(m)}</span><i class="pw-b"><u style="width:${x.p || 0}%"></u></i><b>${x.p == null ? '—' : Math.round(x.p) + '%'}</b></div>`; }).join('')}</div></div>`; };
  return card('sequencia', row('Rotina', 'today') + row('Casa', 'house'), { span, title: T });
}
function pixelTriCard(a, b, span = 's12') {
  const T = 'Pixel · ' + perName(a, b); if (!D.pixelDays) return card('pixel', errOf('pixelDays') || empty('Carregando…'), { span, title: T });
  const tot = {}; D.pixelDays.filter(x => x.day >= a && x.day <= b).forEach(r => tot[r.day] = (tot[r.day] || 0) + (Number(r.total) || 0));
  const ds = Object.keys(tot); if (!ds.length) return card('pixel', empty('Sem tempo de tela neste ' + perName(a, b) + '.'), { span, title: T });
  const ms = monthsOf(a, b).map(m => { const l = ds.filter(d => d.startsWith(m)); return { m, avg: l.length ? sum(l.map(d => tot[d])) / l.length : null }; }), mx = Math.max(1, ...ms.map(x => x.avg || 0));
  const app = new Map(); D.pixelDays.filter(x => x.day >= a && x.day <= b).forEach(r => (r.apps || []).forEach(x => app.set(x.name || x.package, (app.get(x.name || x.package) || 0) + (Number(x.minutes) || 0))));
  const topA = [...app.entries()].sort((x, y) => y[1] - x[1])[0], all = sum(Object.values(tot));
  return card('pixel', `<div class="st-two"><div class="st-kv"><b>${hm(all / ds.length)}</b><small>por dia, em média</small>${topA ? `<small>mais usado: <b>${esc(String(topA[0]).replace(/^\w/, c => c.toUpperCase()))}</b></small>` : ''}</div><div style="flex:1">${longP(a, b) ? colBars(ms.map(x => ({ lab: mesCurto(x.m).slice(0, 1), p: x.avg != null ? x.avg / mx * 100 : 0, tip: `${mesCurto(x.m)}: ${x.avg != null ? hm(x.avg) + '/dia' : 'sem registro'}` })), '#8463c4') : ms.map(x => `<div class="pw-row"><span>${mesCurto(x.m)}</span><i class="pw-b"><u style="width:${x.avg != null ? x.avg / mx * 100 : 0}%"></u></i><b>${x.avg != null ? hm(x.avg) : '—'}</b></div>`).join('')}</div></div>`, { span, title: T });
}
function postalTriCard(a, b, span = 's12') {
  const S = D.postal, T = 'Postal · ' + perName(a, b); if (!S) return card('postal', errOf('postal') || empty('Carregando…'), { span, title: T });
  const ex = (S.experiences || []).filter(e => !e.deleted && e.date >= a && e.date <= b), done = ex.filter(e => e.status === 'Realizada');
  const rated = done.filter(e => e.rating && !isNaN(+e.rating)), avg = rated.length ? sum(rated.map(e => +e.rating)) / rated.length : null;
  const rest = done.filter(e => e.category === 'Restaurantes').length;
  const trips = (S.trips || []).filter(t => !t.deleted && t.end >= a && t.start <= b);
  const top = [...rated].sort((x, y) => +y.rating - +x.rating || (y.photos?.length ? 1 : 0) - (x.photos?.length ? 1 : 0)).slice(0, 4);
  const tile = e => { const l = Array.isArray(e.photos) ? e.photos : [], v = l[+e.cover || 0] || l[0], id = v && /^drive:/.test(v) ? driveId(v) : '', u = v && !id ? safeUrl(v) : '';
    return `<a class="pw-post" href="${esc(APPS.postal.url)}" target="_blank" rel="noopener"><span class="pw-ph">${id ? `<img data-drive="${esc(id)}" alt="">` : u ? `<img src="${esc(u)}" alt="">` : `<span style="font-size:24px">${e.category === 'Restaurantes' ? '🍽️' : '📍'}</span>`}<em class="pt-star">★ ${esc(e.rating)}</em></span><b>${esc(e.name)}</b><small>${esc(br(e.date))}${e.category ? ' · ' + esc(e.category) : ''}</small></a>`; };
  if (top.some(e => (e.photos || []).some(v => /^drive:/.test(v)))) setTimeout(hydratePhotos, 0);
  return card('postal', `<div class="kv kv3" style="margin-top:0"><div><small>Visitados</small><b>${done.length}</b></div><div><small>Restaurantes</small><b>${rest}</b></div><div><small>Nota média</small><b>${avg != null ? '★ ' + avg.toFixed(1).replace('.', ',') : '—'}</b></div></div>${top.length ? `<div class="agday" style="margin-top:12px">Mais bem avaliadas</div><div class="pw-grid cmp pt-top">${top.map(tile).join('')}</div>` : ''}<div style="margin-top:8px">${ex.length - done.length ? `<span class="tag">${ex.length - done.length} planejado(s)</span>` : ''}${trips.map(t => `<span class="tag">✈️ ${esc(t.name)}</span>`).join('')}</div>`, { span, title: T });
}
function penduloTriCard(a, b, span = 's6') {
  const T = 'Pêndulo · ' + perName(a, b); if (!D.ciclos) return card('pendulo', errOf('ciclos') || empty('Carregando…'), { span, title: T });
  const rows = Object.fromEntries(D.ciclos.map(r => [r.dia, r.registro || {}])), m = pendModel(rows), t = today();
  const last = m.a.filter(s => s <= t).at(-1), next = m.a.length ? addDays(m.a.at(-1), m.len) : null;
  const bleed = s => { let n = 0; for (let d = s; n < 15; d = addDays(d, 1)) { const r = rows[d] || {}; if (r.start && d !== s) break; if (d === s || ['Leve', 'Moderado', 'Intenso'].includes(r.flow)) n++; else break; } return n; };
  const cyc = m.a.map((s, i) => ({ s, len: m.a[i + 1] ? diffDays(m.a[i + 1], s) : null, per: bleed(s) })).filter(c => c.s <= b && (c.len == null ? true : addDays(c.s, c.len - 1) >= a));
  const byM = {}; let sex = 0, reg = 0; const sy = {}, fl = {};
  for (let d = a; d <= b; d = addDays(d, 1)) {
    const r = rows[d]; if (r && d >= a) { reg++; if (r.sex && r.sex !== 'Não') sex++; (r.symptoms || []).forEach(x => sy[x] = (sy[x] || 0) + 1); if (r.flow) fl[r.flow] = (fl[r.flow] || 0) + 1; }
    const ph = d > t && !rows[d] ? pendPhase(rows, m, d) : pendPhase(rows, m, d);
    (byM[d.slice(0, 7)] ||= []).push(`<i style="background:${PEND_COL[ph]}" class="${d === t ? 'pt-now' : ''}${d > t ? ' pt-fut' : ''}" title="${esc(brDay(d))} · ${esc(ph)}">${r?.sex && r.sex !== 'Não' ? '♥' : ''}</i>`);
  }
  const used = [...new Set(Object.values(byM).flat().map(x => x.match(/· ([^"]+)"/)[1]))];
  const strip = `<div class="wdq${monthsOf(a, b).length <= 3 ? ' wdq2' : ''} pt-strip"><span class="wdq-ms">${Object.entries(byM).map(([mm, l]) => `<span class="wdq-m"><small>${mesCurto(mm)}</small><span class="wd-dots">${l.join('')}</span></span>`).join('')}</span></div><div class="plegend pt-leg">${used.map(x => `<span><i style="background:${PEND_COL[x]}"></i>${esc(x.replace(' registrada', '').replace(' estimada', ''))}</span>`).join('')}<span>♥ relação</span></div>`;
  const kv = `<div class="kv kv3" style="margin-top:0"><div><small>Dia do ciclo</small><b>${last ? diffDays(t, last) + 1 : '—'}</b></div><div><small>Ciclo médio</small><b>${m.mean ? m.mean + ' dias' : '—'}</b></div><div><small>Próxima</small><b>${next ? br(next) : '—'}</b></div></div>`;
  const cH = cyc.length ? `<div class="agday" style="margin-top:12px">Ciclos do ${perName(a, b)}</div>` + cyc.map(c => `<div class="pt-c"><span><b>${br(c.s)}</b><small>início</small></span><span><b>${c.per}</b><small>dia(s) de fluxo</small></span><span><b>${c.len ?? diffDays(t, c.s) + 1}</b><small>${c.len ? 'dias de ciclo' : 'dias até agora'}</small></span><span class="pt-d">${c.len && m.mean ? (c.len === m.mean ? 'na média' : (c.len > m.mean ? '+' : '') + (c.len - m.mean) + ' da média') : c.len ? '' : 'em andamento'}</span></div>`).join('') : '';
  const tags = `<div class="agday" style="margin-top:12px">No ${perName(a, b)}</div><div><span class="tag">${reg} dia(s) registrados</span>${sex ? `<span class="tag">♥ ${sex} relação(ões)</span>` : ''}${Object.entries(fl).sort((x, y) => y[1] - x[1]).map(([f, n]) => `<span class="tag">${esc(f)} · ${n}</span>`).join('')}${Object.entries(sy).sort((x, y) => y[1] - x[1]).slice(0, 8).map(([x, n]) => `<span class="tag warn">${esc(x)} · ${n}</span>`).join('')}</div>`;
  return card('pendulo', kv + `<div class="agday" style="margin-top:12px">Fases dia a dia</div>` + strip + cH + tags, { span, title: T });
}
function viewMes() {
  const [a, b] = rangeOf('mes', ref), r = refIn(a, b);
  return `<div class="grid">${safe(heroLongo, 'mes', a, b, 's8')}${safe(piaoCard, piaoKey('mes', ref), 's4')}
  ${safe(astralMonthCard, a, b, 's8 fillrow')}${safe(ringSemana, a, b, true, 's4')}
  ${safe(todoistCard, 'mes', a, b, 's12')}
  ${safe(pipocaMonthCard, a, b, 's3 mrowm')}${safe(maratonaMonthCard, a, b, 's3 mrowm')}${podCard('prosa', a, b, true, 's3 mrowm')}${podCard('diva', a, b, true, 's3 mrowm')}
  ${safe(estanteMonthCard, a, b, 's4 mrowm')}${safe(vitrolaMonthCard, a, b, 's4 mrowm')}${safe(ensaioMonthCard, a, b, 's4 mrowm')}
  ${safe(bolsoMonthCard, a, b)}${safe(pixelMonthCard, a, b)}${safe(fichCard, r, 's4', [a, b])}
  ${safe(penduloCard, a, b)}${safe(mareMonthCard, a, b, 's4')}<div class="s4 colstack">${safe(sequenciaMonthCard, a, b, 's12')}${quickMes(true)}</div>
  ${safe(pautaWeekCard, a, 's4', b)}${safe(camarimWeekCard, a, 's4', b)}${safe(postalMonthCard, a, b)}
  ${spanAs(safe(garimpoCard, a, b), 's12')}</div>`;
}
function viewLongo(v) {
  const [a, b] = rangeOf(v, ref);
  let extra = '';
  extra = safe(rodaCard, a, b, 's6') + safe(ringSemana, a, b, true, 's6') + safe(midiaNumCard, a, b) + safe(bolsoTriCard, a, b) + safe(fichTriCard, a, b) + safe(mareTriCard, a, b) + safe(penduloTriCard, a, b) + `<div class="s6 colstack">${safe(seqTriCard, a, b)}${safe(pixelTriCard, a, b)}</div>` + safe(postalTriCard, a, b, 's6') + safe(cultivoCard, a, b, 's6');
  if (v === 'ano') extra += safe(acervoAno);
  return `<div class="grid">${safe(heroLongo, v, a, b)}${safe(piaoCard, piaoKey(v, ref), 's4')}
  ${safe(todoistCard, v, a, b, 's12')}${extra}</div>`;
}
function acervoAno() { return acervoCard(refIn(...rangeOf('ano', ref))); }
function viewApps() {
  return `<div class="grid"><section class="card s12"><h2 style="margin-bottom:14px">Meus apps</h2><div class="apps">${Object.entries(APPS).filter(([k]) => k !== 'agenda').sort((x, y) => x[1].n.localeCompare(y[1].n)).map(([k, A]) => `<a href="${esc(A.url)}" target="_blank" rel="noopener"${EMB_SKIP.has(k) ? '' : ` data-pane="${k}"`}><img src="${esc(A.icon)}" alt="" loading="lazy">${esc(A.n)}</a>`).join('')}</div></section>
  <section class="card s12"><h2 style="margin-bottom:8px">Google Agenda</h2><p class="muted" style="margin-top:0">${CAL.state === 'ok' ? 'Conectada ✓' : CAL.state === 'disconnected' ? 'Ainda não conectada.' : CAL.err ? esc(CAL.err) : 'Verificando…'}</p><div class="setrow"><button class="primary" data-act="cal-connect">${CAL.state === 'ok' ? 'Reconectar' : 'Conectar'}</button>${CAL.state === 'ok' ? '<button data-act="cal-disconnect">Desconectar</button>' : ''}</div></section></div>`;
}

/* ---------- Pinterest: imagem do dia ---------- */
let pinsBusy = false;
async function syncPins(force) {
  const M = D.mirante || {}, last = Date.parse(M.pinsSyncedAt || 0);
  if (pinsBusy || E.mirante || (!force && Date.now() - last < 12 * 3600000)) return;
  pinsBusy = true;
  try {
    const { data } = await sb.auth.getSession();
    const r = await fetch(SB + '/functions/v1/mirante-pins', { method: 'POST', headers: { apikey: KEY, Authorization: 'Bearer ' + data?.session?.access_token, 'Content-Type': 'application/json' }, body: '{}' });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw Error(j.error || 'Falha ao ler o Pinterest');
    D.mirante = { ...(D.mirante || {}), pins: j.pins, pinsBoard: j.board, pinsSyncedAt: j.syncedAt }; delete E.pins; writeCache();
  } catch (e) { E.pins = e.message; }
  pinsBusy = false; render();
}
// imagem de cada dia: só repete depois de passar por todas (olha os dias anteriores, até o tamanho da pasta)
let pinSeqMemo = { sig: '', m: {} };
function pinForDay(d, pins, mem) {
  const n = pins.length, keys = new Set(pins.map(x => x.key)), sig = n + '|' + pins[0].key + '|' + JSON.stringify(mem);
  if (pinSeqMemo.sig !== sig) pinSeqMemo = { sig, m: {} };
  const memo = pinSeqMemo.m;
  if (memo[d]) return pins.find(x => x.key === memo[d]);
  const start = addDays(d < today() ? d : today(), -n), seq = [];
  for (let x = start; x <= d; x = addDays(x, 1)) {
    let k = memo[x] || (keys.has(mem[x]) ? mem[x] : null);
    if (!k && x >= addDays(today(), -2) || !k && x === d) {
      const used = new Set(seq.slice(-(n - 1)).filter(Boolean)), free = pins.filter(y => !used.has(y.key));
      const pool = free.length ? free : pins; k = pool[seeded('pin' + x, pool.length)].key;
    }
    if (k) memo[x] = k;
    seq.push(k);
  }
  return pins.find(x => x.key === memo[d]) || pins[0];
}
/* enquadramento: computador e celular guardam posições separadas (no celular a foto fica inteira até ela ajustar) */
let pinEdit = null, pinDrag = null, pinLate = false;
const pinMob = matchMedia('(max-width:820px)');
const pinSaved = key => { const p = D.mirante?.pinPos?.[key]; return pinMob.matches ? p?.m : (p && p.x != null ? p : null); };
const pinCss = p => `object-position:${+p.x}% ${+p.y}%;transform-origin:${+p.x}% ${+p.y}%;transform:scale(${+p.z || 1})`;
function pinStart(key) { const p = pinSaved(key) || { x: 50, y: 50 }; pinEdit = { key, x: +p.x, y: +p.y, z: +p.z || 1 }; render(); }
pinMob.addEventListener('change', () => { pinEdit = null; pinDrag = null; render(); });
// lê a versão mais nova antes de gravar, para um aparelho não apagar o ajuste feito no outro
async function pinWrite(change) {
  const q = await sb.from('mirante_state').select('data').eq('user_id', user.id).maybeSingle();
  if (q.error) return q.error;
  const cur = q.data?.data || {}, upd = change(cur);
  const { error } = await sb.from('mirante_state').upsert({ user_id: user.id, data: { ...cur, ...upd }, updated_at: new Date().toISOString() });
  if (!error) D.mirante = { ...(D.mirante || {}), ...cur, ...upd };
  return error;
}
function pinCard(d, top) {
  const M = D.mirante || {}, pins = (M.pins || []).filter(p => safeUrl(p.img)).sort((a, b) => a.key.localeCompare(b.key));
  const board = M.pinsBoard || 'ventinjadi/frases', href = 'https://br.pinterest.com/' + board + '/';
  if (!pins.length) return card('pinterest', E.pins ? `<div class="err">${esc(E.pins)}</div>` : empty(pinsBusy || !D.mirante ? 'Buscando as imagens do Pinterest…' : 'Nenhuma imagem encontrada na pasta.'), { href });
  const p = pinForDay(d, pins, M.pinDay || {}), ed = pinEdit?.key === p.key ? pinEdit : null;
  if (M.pinDay?.[d] !== p.key && d <= today()) pinRemember(d, p.key);
  const saved = pinSaved(p.key), pos = ed || saved || { x: 50, y: 50 };
  return `<div class="card s4 pinfull${ed ? ' editing' : ''}${ed || saved ? ' crop' : ''}" data-pin="${esc(p.key)}" data-href="${esc(safeUrl(p.link) || href)}" title="${ed ? '' : 'Toque para abrir no Pinterest'}"><img src="${esc(p.img)}" alt="Frase do dia, da pasta Frases do Pinterest" loading="lazy" draggable="false" style="${pinCss(pos)}"><span class="pinlabel">Frase do dia ${ed ? '· arraste a imagem' : '↗'}</span>${ed || pins.length < 2 ? '' : `<button class="pinswap" data-act="pin-swap" data-day="${d}" data-cur="${esc(p.key)}" title="Trocar a imagem de hoje"${pinSwapBusy ? ' disabled' : ''}>↻ Trocar</button>`}${ed ? '' : `<button class="pinadj" data-act="pin-edit" data-key="${esc(p.key)}">✥ Ajustar</button>`}${ed ? `<div class="pinbar"><label class="pinzoom">Zoom<input type="range" id="pinZoom" min="1" max="3" step="0.05" value="${ed.z}" aria-label="Zoom da imagem"></label><button data-act="pin-reset">${pinMob.matches ? 'Foto inteira' : 'Centralizar'}</button><button data-act="pin-cancel">Cancelar</button><button class="primary" data-act="pin-save">Salvar</button></div>` : ''}</div>`;
}
let pinSwapBusy = false, pickMemo = {}, pickMemoT = null;
// guarda o que apareceu em cada dia/semana (imagem, frase, disco), para não mudar quando entram itens novos
function pickRemember(field, k, val) {
  if (!user || !val || pickMemo[field + '|' + k] === val) return; pickMemo[field + '|' + k] = val;
  clearTimeout(pickMemoT);
  pickMemoT = setTimeout(async () => {
    const add = pickMemo; pickMemo = {};
    const q = await sb.from('mirante_state').select('data').eq('user_id', user.id).maybeSingle();
    if (q.error) return;
    const cur = q.data?.data || {}, upd = {}; let changed = false;
    for (const [fk, v] of Object.entries(add)) { const [f, k] = fk.split('|'); upd[f] ||= { ...(cur[f] || {}) }; if (!upd[f][k]) { upd[f][k] = v; changed = true; } }
    if (!changed) return;
    for (const f of Object.keys(upd)) upd[f] = Object.fromEntries(Object.entries(upd[f]).filter(([k]) => k >= addDays(today(), -120)));
    const data = { ...cur, ...upd };
    const { error } = await sb.from('mirante_state').upsert({ user_id: user.id, data, updated_at: new Date().toISOString() });
    if (!error) { D.mirante = { ...(D.mirante || {}), ...upd }; writeCache(); }
  }, 1500);
}
const pinRemember = (d, key) => pickRemember('pinDay', d, key);
async function swapPin(d, cur) {
  const all = (D.mirante?.pins || []).filter(p => safeUrl(p.img) && p.key !== cur), mem = D.mirante?.pinDay || {};
  const used = new Set(Array.from({ length: all.length }, (_, i) => mem[addDays(d, -1 - i)] || mem[addDays(d, 1 + i)]).filter(Boolean));
  const pins = all.filter(p => !used.has(p.key)).length ? all.filter(p => !used.has(p.key)) : all;
  if (!pins.length || pinSwapBusy) return;
  const pick = pins[Math.floor(Math.random() * pins.length)], prev = D.mirante;
  const days = cur => ({ pinDay: Object.fromEntries(Object.entries({ ...(cur.pinDay || {}), [d]: pick.key }).filter(([k]) => k >= addDays(today(), -90))) });
  pinSwapBusy = true; D.mirante = { ...(prev || {}), ...days(prev || {}) }; render();
  const error = await pinWrite(days);
  pinSwapBusy = false;
  if (error) { D.mirante = prev; flash({ ok: false, m: 'Não consegui trocar a imagem: ' + error.message }); return; }
  writeCache(); render();
}
async function savePinPos(clear) {
  if (!pinEdit) return;
  const { key } = pinEdit, mob = pinMob.matches, n = v => Math.round(v * 100) / 100, v = { x: n(pinEdit.x), y: n(pinEdit.y), z: n(pinEdit.z) };
  const error = await pinWrite(cur => {
    const old = { ...(cur.pinPos?.[key] || {}) };
    if (!mob) Object.assign(old, v); else if (clear) delete old.m; else old.m = v;
    return { pinPos: { ...(cur.pinPos || {}), [key]: old } };
  });
  if (error) return flash({ ok: false, m: 'Não consegui salvar a posição: ' + error.message });
  pinEdit = null; writeCache(); flash({ ok: true, m: clear ? 'A foto voltou a aparecer inteira.' : 'Posição da imagem salva.' });
}
/* clique abre o pin; o botão Ajustar (ou dois cliques) ajusta a posição */
let pinClickTimer = null;
document.addEventListener('click', e => {
  const c = e.target.closest('.pinfull'); if (!c || c.classList.contains('editing') || e.target.closest('button')) return;
  e.preventDefault(); clearTimeout(pinClickTimer);
  pinClickTimer = setTimeout(() => window.open(c.dataset.href, '_blank', 'noopener'), 500);
});
document.addEventListener('dblclick', e => {
  const c = e.target.closest('.pinfull'); if (!c || c.classList.contains('editing') || e.target.closest('button')) return;
  e.preventDefault(); clearTimeout(pinClickTimer); pinStart(c.dataset.pin);
});
const pinPaint = () => { const img = document.querySelector('.pinfull.editing img'); if (img && pinEdit) img.style.cssText = pinCss(pinEdit); };
document.addEventListener('input', e => { if (e.target.id === 'pinZoom' && pinEdit) { pinEdit.z = +e.target.value; pinPaint(); } });
document.addEventListener('pointerdown', e => {
  const img = e.target.closest('.pinfull.editing img'); if (!img || !pinEdit) return;
  e.preventDefault(); img.setPointerCapture(e.pointerId);
  const bw = img.offsetWidth, bh = img.offsetHeight, nw = img.naturalWidth || 1, nh = img.naturalHeight || 1, k = Math.max(bw / nw, bh / nh) * pinEdit.z;
  pinDrag = { sx: e.clientX, sy: e.clientY, x0: pinEdit.x, y0: pinEdit.y, ox: nw * k - bw, oy: nh * k - bh };
});
document.addEventListener('pointermove', e => {
  if (!pinDrag || !pinEdit) return;
  const d = pinDrag, clamp = v => Math.max(0, Math.min(100, v));
  if (d.ox > 1) pinEdit.x = clamp(d.x0 - (e.clientX - d.sx) / d.ox * 100);
  if (d.oy > 1) pinEdit.y = clamp(d.y0 - (e.clientY - d.sy) / d.oy * 100);
  pinPaint();
});
// a tela não é redesenhada no meio do arraste; se algo mudou, redesenha ao soltar
const pinDrop = () => { if (!pinDrag) return; pinDrag = null; if (pinLate) { pinLate = false; render(); } };
document.addEventListener('pointerup', pinDrop); document.addEventListener('pointercancel', pinDrop);

/* ---------- água: grava no Gota (mesmo formato do Gota) ---------- */
let noticeTimer = null;
const flash = n => { notice = n; render(); clearTimeout(noticeTimer); noticeTimer = setTimeout(() => { if (notice === n) { notice = null; render(); } }, 8000); };
async function addWater(ml) {
  const d = view === 'dia' ? ref : today();
  if (waterBusy || !user || d > today() || !(ml > 0 && ml <= 10000)) return;
  waterBusy = true;
  const id = crypto.randomUUID ? crypto.randomUUID() : '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, c => (c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> c / 4).toString(16)), now = new Date().toISOString();
  const payload = { date: d, ml, source: 'Mirante', ...(d === today() ? { time: now } : {}) };
  D.gota = [...(D.gota || []), { id, kind: 'entry', payload }]; render();
  const { error } = await sb.from('gota_items').insert({ user_id: user.id, id, kind: 'entry', payload, updated_at: now });
  waterBusy = false;
  if (error) { D.gota = D.gota.filter(r => r.id !== id); flash({ ok: false, m: 'Não consegui registrar a água: ' + error.message }); return; }
  writeCache();
  const G = gotaDay(d);
  flash({ ok: true, undo: { id, payload }, m: '+' + ml + ' ml registrados no Gota. ' + (G.goal ? (G.ml >= G.goal ? 'Meta do dia atingida! 💧' : 'Faltam ' + fmt((G.goal - G.ml) / 1000, 2) + ' L.') : '') });
}
async function undoWater(u) {
  if (!u) return;
  const payload = { ...u.payload, deleted: true }, now = new Date().toISOString();
  const { error } = await sb.from('gota_items').update({ payload, updated_at: now }).eq('user_id', user.id).eq('id', u.id);
  if (error) return flash({ ok: false, m: 'Não consegui desfazer: ' + error.message });
  D.gota = (D.gota || []).map(r => r.id === u.id ? { ...r, payload } : r); writeCache();
  flash({ ok: true, m: 'Registro de água desfeito.' });
}

/* ---------- Bolso: gastos do dia (grava no Bolso no mesmo formato e com a mesma trava de versão) ---------- */
const BOLSO_METHODS = [['pix', 'Pix'], ['debit', 'Débito'], ['credit', 'Crédito'], ['cash', 'Dinheiro'], ['boleto', 'Boleto'], ['benefit', 'Vale-alimentação'], ['other', 'Outro']];
const methodName = m => (BOLSO_METHODS.find(x => x[0] === m) || [, m || ''])[1];
const brl = c => (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const bolsoValid = s => s?.version === 1 && Array.isArray(s.tx) && Array.isArray(s.accounts) && Array.isArray(s.cards) && Array.isArray(s.categories);
const bolsoAcc = (S, id) => { const a = (S.accounts || []).find(x => x.id === id); return a ? ((S.banks || []).find(b => b.id === a.bank)?.name || '') + ' · ' + a.name : ''; };
const bolsoCard = (S, id) => { const a = (S.cards || []).find(x => x.id === id); return a ? ((S.banks || []).find(b => b.id === a.bank)?.name || '') + ' · ' + a.name : ''; };
function bolsoCats(S) {
  const since = addDays(today(), -60), n = {};
  (S.tx || []).filter(t => t.kind === 'expense' && t.date >= since).forEach(t => n[t.category] = (n[t.category] || 0) + 1);
  return [...(S.categories || [])].sort((a, b) => (n[b] || 0) - (n[a] || 0));
}
function bolsoCard_(d, span = 's6') {
  const S = D.bolso; if (!S) return card('bolso', errOf('bolso') || empty('Carregando…'), { span, title: 'Gastos do dia' });
  const xs = (S.tx || []).filter(t => t.kind === 'expense' && t.date === d);
  const tot = sum(xs.map(t => t.amount)), quick = bolsoCats(S).slice(0, 5);
  const list = xs.length ? `<div class="list">${xs.map(t => `<div class="li"><span class="dot" style="background:#b48a2c"></span><span class="t"><b>${esc(t.desc || t.category)}</b><small>${esc([t.category, methodName(t.method), t.method === 'credit' ? bolsoCard(S, t.card) + (t.installments > 1 ? ' · ' + t.installments + 'x' : '') : bolsoAcc(S, t.account)].filter(Boolean).join(' · '))}</small></span><span class="r"><b style="color:var(--ink)">${brl(t.amount)}</b></span></div>`).join('')}</div>` : empty(d === today() ? 'Nenhum gasto registrado hoje.' : 'Nenhum gasto neste dia.');
  const btns = d <= today() ? `<div class="spend-btns"><button class="primary" data-act="spend" data-cat="">+ Novo gasto</button>${quick.map(c => `<button data-act="spend" data-cat="${esc(c)}">${esc(c)}</button>`).join('')}</div>` : '';
  return card('bolso', `<div class="big">${brl(tot)} <small>${xs.length ? 'em ' + xs.length + ' gasto(s)' : ''}</small></div>${btns}<div style="margin-top:8px">${list}</div>`, { span, title: 'Gastos do dia' });
}
const UBER_RE = /\buber\b|\b99\s?(pop|taxi|táxi)?\b|\btáxi\b|\btaxi\b|\bindrive\b/i;
function bolsoWeekCard(a, span = 's4') {
  const S = D.bolso, T = 'Bolso · semana'; if (!S) return card('bolso', errOf('bolso') || empty('Carregando…'), { span, title: T });
  const b = addDays(a, 6), exp = (S.tx || []).filter(t => t && t.kind === 'expense' && !t.deleted && typeof t.date === 'string');
  const xs = exp.filter(t => t.date >= a && t.date <= b).sort((x, y) => y.date.localeCompare(x.date)), tot = sum(xs.map(t => +t.amount || 0));
  const prev = sum(exp.filter(t => t.date >= addDays(a, -7) && t.date < a).map(t => +t.amount || 0)), diff = tot - prev;
  const days = Array.from({ length: 7 }, (_, i) => addDays(a, i)), perDay = days.map(d => sum(xs.filter(t => t.date === d).map(t => +t.amount || 0))), mx = Math.max(1, ...perDay);
  const li = t => `<div class="bw-li"><span>${esc(t.desc || t.category)}<small>${esc(brDay(t.date))} · ${esc(t.category || '')}</small></span><b>${brl(+t.amount || 0)}</b></div>`;
  const ub = xs.filter(t => UBER_RE.test(t.desc || '')), ubTot = sum(ub.map(t => +t.amount || 0));
  const cats = {}; xs.forEach(t => { const c = t.category || 'Outros'; (cats[c] ||= []).push(t); });
  const catRows = Object.entries(cats).map(([c, l]) => [c, l, sum(l.map(t => +t.amount || 0))]).sort((x, y) => y[2] - x[2]);
  const bars = `<div class="bw-bars">${days.map((d, i) => `<div class="bw-bar${d === today() ? ' today' : ''}" title="${esc(brDay(d))} · ${brl(perDay[i])}"><i style="height:${Math.max(perDay[i] ? 6 : 0, perDay[i] / mx * 100)}%"></i><small>${SEM[pd(d).getDay()].slice(0, 1).toUpperCase()}</small></div>`).join('')}</div>`;
  const uber = `<details class="bw-uber"><summary><span>🚗 Uber e corridas</span><b>${brl(ubTot)}</b><small>${ub.length} corrida(s)${ub.length ? ' · ver' : ''}</small></summary>${ub.map(li).join('')}</details>`;
  const catsH = catRows.length ? catRows.map(([c, l, v]) => `<details class="bw-cat"><summary><span>${esc(c)}</span><b>${brl(v)}</b>${bar(pct(v, tot), '#b48a2c')}<small>${l.length} gasto(s)</small></summary>${l.map(li).join('')}</details>`).join('') : empty('Nenhum gasto nesta semana.');
  const body = `<div class="big">${brl(tot)} <small>${xs.length} gasto(s)</small></div><p class="muted" style="font-size:12px;margin:2px 0 8px">${prev || tot ? (diff === 0 ? 'Igual à semana passada' : brl(Math.abs(diff)) + (diff > 0 ? ' a mais' : ' a menos') + ' que a semana passada') : ''}</p>${bars}${uber}<div class="bw-cats">${catsH}</div>`;
  return card('bolso', body, { span, title: T });
}
function spendForm(cat) {
  const S = D.bolso; if (!S) return;
  const d = view === 'dia' && ref <= today() ? ref : today();
  let last = {}; try { last = JSON.parse(localStorage.getItem('mirante-bolso-last') || '{}'); } catch { }
  const accs = S.accounts || [], cards = S.cards || [];
  const method = last.method && (last.method !== 'credit' || cards.length) ? last.method : 'pix';
  const opt = (arr, sel) => arr.map(([v, t]) => `<option value="${esc(v)}"${v === sel ? ' selected' : ''}>${esc(t)}</option>`).join('');
  const dlg = $('dlg');
  dlg.innerHTML = `<form method="dialog" id="spendForm" class="dform"><h2>Novo gasto</h2><p class="muted" style="margin:2px 0 10px">Vai direto para o Bolso.</p>
  <label>Descrição<input name="desc" required maxlength="120" placeholder="Ex.: almoço"></label>
  <div class="row2"><label>Valor (R$)<input name="amount" required inputmode="decimal" placeholder="0,00"></label><label>Data<input name="date" type="date" required value="${d}" max="${today()}"></label></div>
  <label>Categoria<select name="category">${opt(bolsoCats(S).map(c => [c, c]), cat || last.category || 'Outros')}</select></label>
  <label>Forma de pagamento<select name="method">${opt(BOLSO_METHODS.filter(m => m[0] !== 'credit' || cards.length), method)}</select></label>
  <label class="f-acc">Conta de origem<select name="account">${opt(accs.map(a => [a.id, bolsoAcc(S, a.id)]), last.account)}</select></label>
  <div class="row2 f-card"><label>Cartão<select name="card">${opt(cards.map(c => [c.id, bolsoCard(S, c.id)]), last.card)}</select></label><label>Parcelas<input name="installments" type="number" min="1" max="120" value="1"></label></div>
  <div class="err" id="spendErr"></div>
  <div class="setrow" style="justify-content:flex-end;margin-top:12px"><button type="button" data-act="dlg-close">Cancelar</button><button class="primary" id="spendSave" type="submit">Salvar no Bolso</button></div></form>`;
  const f = $('spendForm'), sync = () => { const cr = f.method.value === 'credit'; f.querySelector('.f-acc').hidden = cr; f.querySelector('.f-card').hidden = !cr; };
  f.method.onchange = sync; sync();
  if (!accs.length && !cards.length) $('spendErr').textContent = 'Cadastre uma conta no Bolso antes de registrar gastos.';
  f.onsubmit = e => { e.preventDefault(); saveSpend(f); };
  dlg.showModal(); setTimeout(() => f.desc.focus(), 50);
}
const shiftM = (m, n) => { const [y, k] = m.split('-').map(Number), x = new Date(y, k - 1 + n, 1); return x.getFullYear() + '-' + pad(x.getMonth() + 1); };
async function bolsoWrite(fn) {
  for (let attempt = 0; attempt < 2; attempt++) {
    const { data, error } = await sb.from('bolso_state').select('data,updated_at').eq('user_id', user.id).maybeSingle();
    if (error) throw Error(error.message);
    if (!data || !bolsoValid(data.data)) throw Error('Não encontrei os dados do Bolso em um formato compatível. Nada foi alterado.');
    const next = structuredClone(data.data); fn(next);
    const upd = await sb.from('bolso_state').update({ data: next, updated_at: new Date().toISOString() }).eq('user_id', user.id).eq('updated_at', data.updated_at).select('updated_at').maybeSingle();
    if (upd.error) throw Error(upd.error.message);
    if (upd.data) { D.bolso = next; writeCache(); return; }
  }
  throw Error('O Bolso foi alterado ao mesmo tempo em outro lugar. Tente de novo.');
}
async function saveSpend(f) {
  const err = $('spendErr'), btn = $('spendSave'); err.textContent = '';
  try {
    const S = D.bolso, raw = String(f.amount.value).replace(/[R$\s]/g, '');
    const norm = raw.includes(',') ? raw.replace(/\./g, '').replace(',', '.') : raw;
    const amount = Math.round(Number(norm) * 100);
    if (!Number.isSafeInteger(amount) || amount <= 0) throw Error('Informe um valor positivo.');
    const desc = f.desc.value.trim(); if (!desc) throw Error('Descrição obrigatória.');
    const date = f.date.value; if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw Error('Data inválida.');
    const method = f.method.value, credit = method === 'credit';
    const t = { kind: 'expense', amount, method, category: f.category.value, account: credit ? '' : f.account.value, card: credit ? f.card.value : '', box: '', to: '', installments: 1, desc, date, recKey: '' };
    if (credit) {
      const c = (S.cards || []).find(x => x.id === t.card); if (!c) throw Error('Selecione um cartão.');
      const n = Number(f.installments.value); if (!Number.isInteger(n) || n < 1 || n > 120) throw Error('Parcelas entre 1 e 120.');
      t.installments = n; t.firstMonth = shiftM(date.slice(0, 7), (+date.slice(8) > +c.close ? 1 : 0) + (+c.due <= +c.close ? 1 : 0));
    } else if (!(S.accounts || []).some(a => a.id === t.account)) throw Error('Selecione uma conta.');
    t.id = crypto.randomUUID ? crypto.randomUUID() : 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
    btn.disabled = true; btn.textContent = 'Salvando…';
    await bolsoWrite(s => s.tx.push(t));
    try { localStorage.setItem('mirante-bolso-last', JSON.stringify({ method, account: t.account || undefined, card: t.card || undefined, category: t.category })); } catch { }
    $('dlg').close();
    flash({ ok: true, m: brl(amount) + ' em ' + t.category + ' registrado no Bolso.', undoSpend: t.id });
  } catch (e) { err.textContent = e.message; btn.disabled = false; btn.textContent = 'Salvar no Bolso'; }
}
async function undoSpend(id) {
  try { await bolsoWrite(s => { s.tx = s.tx.filter(t => t.id !== id); }); flash({ ok: true, m: 'Gasto removido do Bolso.' }); }
  catch (e) { flash({ ok: false, m: 'Não consegui desfazer: ' + e.message }); }
}

/* ---------- Todoist: projeto "Meu planejamento" ---------- */
const TD = { state: 'unknown', data: null, t: 0, busy: false, err: '' };
async function tdCall(body) {
  const { data } = await sb.auth.getSession();
  const r = await fetch(SB + '/functions/v1/mirante-todoist', { method: 'POST', headers: { apikey: KEY, Authorization: 'Bearer ' + data?.session?.access_token, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({})); if (!r.ok) { const e = Error(j.error || 'Falha no Todoist'); e.code = j.code; throw e; } return j;
}
async function tdLoad(force) {
  if (TD.data && !TD.busy && TD.state !== 'disconnected' && TD.data.doneRange?.[0]?.slice(0, 4) !== (ref || today()).slice(0, 4) && Date.now() - TD.t > 3000) force = true;
  if (TD.busy || TD.state === 'disconnected' || (!force && TD.data && Date.now() - TD.t < 5 * 60000)) return;
  TD.busy = true;
  const y = (ref || today()).slice(0, 4); try { TD.data = await tdCall({ action: 'data', since: y + '-01-01', until: y + '-12-31' }); TD.data.done = Array.isArray(TD.data.done) ? TD.data.done : []; TD.state = 'ok'; TD.err = ''; try { localStorage.setItem('mirante-td:' + user.id, JSON.stringify(TD.data)); } catch { } }
  catch (e) { if (e.code === 'connect') TD.state = 'disconnected'; else { TD.state = 'error'; TD.err = e.message; } }
  TD.t = Date.now(); TD.busy = false; render();
}
const tdNorm = x => String(x || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
function tdProject(v, r) {
  const P = TD.data?.projects || [], kids = id => P.filter(p => p.parent === id);
  const y = r.slice(0, 4), m = +r.slice(5, 7), sN = m <= 6 ? 1 : 2, qN = Math.floor((m - 1) / 3) + 1;
  const year = kids(TD.data?.root).find(p => tdNorm(p.name) === y); if (!year || v === 'ano') return year;
  const sem = kids(year.id).find(p => new RegExp('^' + sN + '\\s*[ºo°]?\\s*semestre').test(tdNorm(p.name))); if (!sem || v === 'semestre') return sem;
  const under = P.filter(p => { let x = p; for (let i = 0; i < 4 && x; i++) { if (x.parent === sem.id) return true; x = P.find(q => q.id === x.parent); } return false; });
  if (v === 'trimestre') return under.find(p => new RegExp('^' + qN + '\\s*[ºo°]?\\s*trimestre').test(tdNorm(p.name)));
  return under.find(p => tdNorm(p.name) === tdNorm(MES[m - 1]));
}
// Tarefas "só daquele dia": feriados e avisos (com * no início), eventos esportivos do Pódio e etiqueta @evento.
// Não são concluíveis; depois que a data passa, não aparecem como atrasadas.
const tdOneDay = t => /^\*\s/.test(t.content || '') || /onde assistir:/i.test(t.description || '') || (t.labels || []).some(l => tdNorm(l) === 'evento');
const TD_PRI = { 4: '#d1453b', 3: '#eb8909', 2: '#246fe0', 1: '#b9a9a5' };
function tdRow(t, d, showDue) {
  const P = TD.data?.projects || [], proj = P.find(p => p.id === t.project)?.name || '';
  const due = t.due?.date, late = due && due < today() && !tdOneDay(t), time = t.due?.datetime ? timeOf(t.due.datetime) : '';
  const dueTxt = !due ? '' : due === today() ? 'hoje' + (time ? ' ' + time : '') : due === addDays(today(), 1) ? 'amanhã' : brDay(due);
  const info = /^\*\s/.test(t.content), text = info ? t.content.replace(/^\*\s+/, '') : t.content;
  if (t.done) return `<label class="task done${t.parent ? ' sub' : ''}"><input type="checkbox" checked ${t.due?.recurring ? 'disabled title="Tarefa recorrente concluída"' : `data-act="td-reopen" data-id="${esc(t.id)}" title="Reabrir no Todoist"`} style="accent-color:#8a7a76"><span class="t"><b>${esc(text)}</b><small>${esc(proj)}${t.due?.recurring ? ' · 🔁' : ''} · concluída</small></span></label>`;
  return `<label class="task${t.parent ? ' sub' : ''}${info ? ' info' : ''}">${info ? `<span class="infodot" style="background:${TD_PRI[t.priority] || '#e9b0a3'}" title="Tarefa sem conclusão (marcada com * no Todoist)"></span>` : `<input type="checkbox" data-act="td-close" data-id="${esc(t.id)}" style="accent-color:${TD_PRI[t.priority] || TD_PRI[1]}">`}<span class="t"><b>${esc(text)}</b><small>${esc(proj)}${showDue && dueTxt ? ` · <span style="${late ? 'color:var(--roseI);font-weight:600' : ''}">${late ? 'atrasada · ' : ''}${esc(dueTxt)}</span>` : (!showDue && time ? ' · ' + time : '')}${t.due?.recurring ? ' · 🔁' : ''}${(t.labels || []).map(l => ' · @' + esc(l)).join('')}</small></span></label>`;
}
function todoistCard(v, a, b, span = 's4') {
  const title = v === 'dia' || v === 'semana' ? 'Planejamento · Todoist' : v === 'semestre' || v === 'ano' ? 'Planejamento · Todoist (P1)' : 'Planejamento · Todoist (P1 e P2)', href = 'https://app.todoist.com/app/project/' + (TD.data?.root || '');
  const C = (h) => `<section class="card ${span}"><a class="hd" href="${esc(TD.data?.root ? href : 'https://app.todoist.com/')}" target="_blank" rel="noopener"><img src="${esc(TD_ICON)}" alt=""><h2>${title}</h2><span class="go">Abrir ↗</span></a>${h}</section>`;
  if (TD.state === 'unknown' && !TD.data) { tdLoad(); return C(empty('Carregando o Todoist…')); }
  if (TD.state === 'disconnected') return C(`<p class="muted" style="margin-top:0">Cole o seu token do Todoist para trazer as tarefas de <b>Meu planejamento</b>. Ele fica em <a href="https://app.todoist.com/app/settings/integrations/developer" target="_blank" rel="noopener" style="color:var(--sage)">Configurações › Integrações › Desenvolvedor</a>.</p><form class="dform" data-form="td-token"><input name="token" placeholder="Token de API do Todoist" autocomplete="off" required><div class="err" id="tdErr"></div><button class="primary" style="margin-top:8px">Conectar</button></form>`);
  if (!TD.data) return C(`<div class="err">${esc(TD.err || 'Não consegui ler o Todoist.')}</div><button data-act="td-retry" style="margin-top:8px">Tentar de novo</button>`);
  tdLoad();
  const T = [...(TD.data.tasks || []), ...(TD.data.done || [])].filter(t => v === 'dia' || v === 'semana' || (t.priority || 1) >= (v === 'semestre' || v === 'ano' ? 4 : 3)), ord = (x, y) => (x.due?.date || '9999').localeCompare(y.due?.date || '9999') || (!!x.done - !!y.done) || (y.priority - x.priority) || x.order - y.order;
  let h = '';
  if (v === 'dia') {
    const list = T.filter(t => t.due?.date === a).sort(ord), late = T.filter(t => !t.done && t.due?.date && t.due.date < a && a === today() && !tdOneDay(t)).sort(ord);
    h = (list.length ? `<div class="tasks">${list.map(t => tdRow(t, a, false)).join('')}</div>` : empty('Nenhuma tarefa do planejamento para este dia.')) + (late.length ? `<div class="agday" style="margin-top:12px">Atrasadas · ${late.length}</div><div class="tasks">${late.map(t => tdRow(t, a, true)).join('')}</div>` : '');
  } else if (v === 'semana') {
    const days = Array.from({ length: 7 }, (_, i) => addDays(a, i));
    h = `<div class="tdweek">${days.map(d => { const l = T.filter(t => t.due?.date === d).sort(ord); return `<div class="tdday${d === today() ? ' today' : ''}"><div class="agday" style="margin:0 0 4px">${esc(brDay(d))}</div>${l.length ? `<div class="tasks">${l.map(t => tdRow(t, d, false)).join('')}</div>` : '<div class="muted" style="font-size:12.5px">—</div>'}</div>`; }).join('')}</div>`;
    const nod = T.filter(t => !t.due && tdProject('mes', a)?.id === t.project);
  } else if (v === 'mes') {
    const p = tdProject('mes', refIn(a, b)), first = pd(a).getDay(), lead = (first + 6) % 7, n = +b.slice(8), t0 = today();
    const cRows = D.ciclos ? Object.fromEntries(D.ciclos.map(r => [r.dia, r.registro || {}])) : null, cM = cRows && pendModel(cRows), enUsed = new Set();
    const inMonth = T.filter(t => t.due?.date && t.due.date >= a && t.due.date <= b).sort(ord);
    const chip = t => { const info = /^\*\s/.test(t.content), txt = info ? t.content.replace(/^\*\s+/, '') : t.content; return `<a class="calchip${info ? ' info' : ''}${t.done ? ' done' : ''}" href="https://app.todoist.com/app/task/${encodeURIComponent(t.id)}" target="_blank" rel="noopener" title="${esc(txt)}" style="--p:${TD_PRI[t.priority] || TD_PRI[1]}">${esc(txt)}</a>`; };
    let cells = '';
    for (let i = 0; i < lead; i++) cells += '<div class="calcell out"></div>';
    for (let i = 1; i <= n; i++) {
      const d = a.slice(0, 8) + pad(i), l = inMonth.filter(t => t.due.date === d);
      const en = cM && energiaDia(cRows, cM, d); if (en) enUsed.add(en);
      cells += `<div class="calcell${d === t0 ? ' today' : ''}${d < t0 ? ' past' : ''}${en ? ' en' : ''}"${en ? ` style="--en:${ENERGIA[en][1]}" title="Energia: ${esc(ENERGIA[en][0])}"` : ''}><span class="calnum">${i}${en ? `<i class="enmark en-${en}"></i>` : ''}</span>${l.slice(0, 3).map(chip).join('')}${l.length > 3 ? `<span class="calmore" title="${esc(l.slice(3).map(x => x.content.replace(/^\*\s+/, '')).join(' · '))}">+${l.length - 3}</span>` : ''}</div>`;
    }
    while ((lead + n) % 7 && cells.split('calcell').length - 1 < Math.ceil((lead + n) / 7) * 7) cells += '<div class="calcell out"></div>';
    const undated = p ? T.filter(t => t.project === p.id && !t.due).sort(ord) : [];
    const enLeg = enUsed.size ? `<div class="enleg"><b>Energia do ciclo</b><button type="button" class="enhelp" data-act="en-help">O que significa?</button>${Object.keys(ENERGIA).filter(k => enUsed.has(k)).map(k => `<span><i style="background:${ENERGIA[k][1]}"></i>${esc(ENERGIA[k][0])}</span>`).join('')}<small>${cM.mean ? 'Estimativa pelo ciclo médio de ' + cM.mean + ' dias' : 'Estimativa com ciclo de 28 dias (ainda sem média no Pêndulo)'}</small></div>` : '';
    h = `<div class="calgrid">${['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'].map(w => `<div class="calhead">${w}</div>`).join('')}${cells}</div>` + enLeg
      + (undated.length ? `<div class="agday" style="margin-top:14px">Sem data · ${esc(p.name)}</div><div class="tasks">${undated.map(t => tdRow(t, a, false)).join('')}</div>` : '')
      + (!p ? '<p class="muted" style="font-size:12.5px;margin-top:8px">Não encontrei o projeto deste mês em "Meu planejamento"; o calendário mostra as tarefas com data de todos os projetos do planejamento.</p>' : '');
  } else if (['trimestre', 'semestre', 'ano'].includes(v)) {
    const p = tdProject(v, refIn(a, b)), t0 = today(), P = TD.data.projects || [];
    const months = []; for (let m = a.slice(0, 7); m <= b.slice(0, 7); m = addMonths(m + '-01', 1).slice(0, 7)) months.push(m);
    const badge = t => { const dd = t.due?.date; return dd ? `<span class="tdbadge${dd < t0 && !tdOneDay(t) ? ' late' : dd === t0 ? ' now' : ''}"><b>${+dd.slice(8)}</b><small>${SEM[pd(dd).getDay()]}</small></span>` : '<span class="tdbadge none"><small>s/ data</small></span>'; };
    const item = (t, showProj) => { const info = /^\*\s/.test(t.content), txt = info ? t.content.replace(/^\*\s+/, '') : t.content, proj = P.find(x => x.id === t.project)?.name || ''; return `<div class="tditem${info ? ' info' : ''}${t.done ? ' done' : ''}">${badge(t)}${info ? '' : t.done ? `<input type="checkbox" checked ${t.due?.recurring ? 'disabled' : `data-act="td-reopen" data-id="${esc(t.id)}"`} style="accent-color:#8a7a76">` : `<input type="checkbox" data-act="td-close" data-id="${esc(t.id)}" style="accent-color:${TD_PRI[t.priority] || TD_PRI[1]}">`}<span class="t"><b>${esc(txt)}</b>${showProj && proj ? `<small>${esc(proj)}</small>` : ''}</span></div>`; };
    const own = p ? T.filter(t => t.project === p.id && !t.due).sort(ord) : [];
    const cards = months.map(m => {
      const mp = tdProject('mes', m + '-01'), dated = T.filter(t => t.due?.date && t.due.date.slice(0, 7) === m).sort(ord), und = mp ? T.filter(t => t.project === mp.id && !t.due).sort(ord) : [];
      const all = [...dated, ...und], cur = m === t0.slice(0, 7), past = m < t0.slice(0, 7);
      return `<div class="tdmonth${cur ? ' cur' : ''}${past ? ' past' : ''}"><div class="tdmhead"><b>${MES[+m.slice(5) - 1]}</b><span class="tag">${all.length}</span></div>${all.length ? `<div class="tdmlist">${all.slice(0, v === 'ano' ? 5 : 8).map(t => item(t, true)).join('')}${all.length > (v === 'ano' ? 5 : 8) ? `<div class="muted" style="font-size:12px;padding:4px 2px">+ ${all.length - (v === 'ano' ? 5 : 8)} tarefa(s)</div>` : ''}</div>` : '<div class="muted" style="font-size:12.5px;padding:6px 2px">Nada marcado.</div>'}</div>`;
    }).join('');
    h = (own.length ? `<div class="agday" style="margin-top:0">${esc(p.name)} · sem data</div><div class="tdown">${own.map(t => item(t, false)).join('')}</div>` : '')
      + `<div class="tdmonths m${months.length}">${cards}</div>`
      + (!p ? '<p class="muted" style="font-size:12.5px;margin-top:8px">Não encontrei o projeto deste período em "Meu planejamento"; os meses mostram as tarefas com data de todo o planejamento.</p>' : '');
  } else {
    const p = tdProject(v, refIn(a, b));
    if (!p) h = empty('Não encontrei no Todoist o projeto deste período dentro de "Meu planejamento".');
    else { const l = T.filter(t => t.project === p.id).sort(ord); h = `<div class="muted" style="font-size:12.5px;margin-bottom:6px">Projeto <b>${esc(p.name)}</b> · ${l.length} tarefa(s)</div>` + (l.length ? `<div class="tasks${l.length > 8 ? ' agscroll' : ''}">${l.map(t => tdRow(t, a, true)).join('')}</div>` : empty('Nenhuma tarefa neste projeto.')); }
  }
  return C(h);
}
const TD_ICON = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect width="48" height="48" rx="12" fill="#e7ebe1"/><path d="M13 17l4 4 7-8M13 29l4 4 7-8" fill="none" stroke="#d63b3b" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><path d="M28 18h8M28 30h8" stroke="#3b2220" stroke-width="3" stroke-linecap="round"/></svg>');
async function tdClose(id) {
  const t = TD.data?.tasks.find(x => x.id === id); if (!t) return;
  const dn = { ...t, done: true }; TD.data.tasks = TD.data.tasks.filter(x => x.id !== id); if (!t.due?.recurring) (TD.data.done ||= []).push(dn); render();
  try { await tdCall({ action: 'close', id }); flash({ ok: true, m: 'Tarefa concluída no Todoist.', undoTd: t }); if (t.due?.recurring) TD.t = 0; }
  catch (e) { TD.data.done = (TD.data.done || []).filter(x => x !== dn); TD.data.tasks.push(t); flash({ ok: false, m: 'Não consegui concluir: ' + e.message }); }
}
async function tdReopen(t) {
  try { await tdCall({ action: 'reopen', id: t.id }); TD.data.done = (TD.data.done || []).filter(x => x.id !== t.id); const { done, doneAt, ...open } = t; if (!TD.data.tasks.some(x => x.id === t.id)) TD.data.tasks.push(open); render(); flash({ ok: true, m: 'Tarefa reaberta no Todoist.' }); }
  catch (e) { flash({ ok: false, m: 'Não consegui reabrir: ' + e.message }); }
}
document.addEventListener('submit', async e => {
  const f = e.target.closest('[data-form="td-token"]'); if (!f) return; e.preventDefault();
  const btn = f.querySelector('button'); btn.disabled = true; btn.textContent = 'Conectando…';
  try { await tdCall({ action: 'save_token', token: f.token.value.trim() }); TD.state = 'unknown'; TD.data = null; await tdLoad(true); }
  catch (er) { const x = f.querySelector('#tdErr'); if (x) x.textContent = er.message; btn.disabled = false; btn.textContent = 'Conectar'; }
});

/* ---------- apps abertos dentro do Mirante ---------- */
/* Os apps moram no mesmo endereço (ventinjadi.github.io), então abrem num quadro à direita.
   Para entrar com a mesma conta, o Mirante pede ao servidor um login novo e próprio para aquele app
   (não reaproveita o login do Mirante, para um não derrubar o outro ao renovar a sessão). */
const EMB_SKIP = new Set(['agenda', 'pinterest']);
const PANE = { k: null, seq: 0 };
let SIDE_ALL = false; try { SIDE_ALL = localStorage.getItem('mirante-side-all') === '1'; } catch { }
const embApps = () => Object.entries(APPS).filter(([k]) => !EMB_SKIP.has(k)).sort((x, y) => x[1].n.localeCompare(y[1].n, 'pt-BR'));
const embFlagsKey = () => 'mirante-embed-done:' + (user?.id || '');
const embFlags = () => { try { return JSON.parse(localStorage.getItem(embFlagsKey()) || '{}') || {}; } catch { return {}; } };
const embMark = k => { try { const f = embFlags(); f[k] = Date.now(); localStorage.setItem(embFlagsKey(), JSON.stringify(f)); } catch { } };
async function embedHash() {
  const { data } = await sb.auth.getSession(); const t = data?.session?.access_token;
  if (!t) throw Error('Entre no Mirante primeiro.');
  const r = await fetch(SB + '/functions/v1/mirante-embed', { method: 'POST', headers: { apikey: KEY, Authorization: 'Bearer ' + t, 'Content-Type': 'application/json' }, body: '{}' });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.token_hash) throw Error(j.error || 'Não foi possível preparar o login.');
  const tmp = window.MIRANTE_MOCK_EMBED || supabase.createClient(SB, KEY, { auth: { storageKey: 'mirante-embed-tmp', persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
  const { data: v, error } = await tmp.auth.verifyOtp({ token_hash: j.token_hash, type: 'magiclink' });
  const s = v?.session; if (error || !s) throw Error(error?.message || 'Não foi possível preparar o login.');
  return '#' + new URLSearchParams({ access_token: s.access_token, refresh_token: s.refresh_token, expires_in: String(s.expires_in || 3600), expires_at: String(s.expires_at || ''), token_type: 'bearer', type: 'magiclink' });
}
async function openPane(k, relogin) {
  const A = APPS[k]; if (!A) return;
  if (EMB_SKIP.has(k)) { open(A.url, '_blank', 'noopener'); return; }
  const seq = ++PANE.seq; PANE.k = k;
  $('app').classList.add('paning');
  $('pane').innerHTML = `<div class="pane-hd"><img src="${esc(A.icon)}" alt=""><b>${esc(A.n)}</b><span class="pane-st" id="paneSt">${relogin || !embFlags()[k] ? 'Entrando com a sua conta…' : ''}</span><button data-act="pane-reload" title="Recarregar o ${esc(A.n)}" aria-label="Recarregar">↻</button><button data-act="pane-login" title="Entrar no ${esc(A.n)} com a conta do Mirante">Usar meu login</button><a class="btn-lk" href="${esc(A.url)}" target="_blank" rel="noopener" title="Abrir em outra aba">Nova aba ↗</a><button class="primary" data-act="pane-close" aria-label="Fechar e voltar ao painel">✕ Fechar</button></div><iframe id="paneFrame" title="${esc(A.n)}" allow="camera; microphone; geolocation; clipboard-read; clipboard-write; fullscreen"></iframe>`;
  render();
  let hash = '';
  if (relogin || !embFlags()[k]) {
    try { hash = await embedHash(); embMark(k); }
    catch (e) { const st = $('paneSt'); if (st && PANE.seq === seq) st.textContent = 'Não consegui entrar automaticamente: ' + e.message; }
  }
  if (PANE.seq !== seq) return;
  const st = $('paneSt'); if (st && hash) st.textContent = '';
  const f = $('paneFrame'); f.src = A.url + hash;
}
function closePane() {
  if (!PANE.k) return; PANE.k = null; PANE.seq++;
  $('pane').innerHTML = ''; $('app').classList.remove('paning');
}

/* ---------- render ---------- */
function greet() {
  const h = new Date().getHours(), n = (D.astral?.profile?.name || user?.user_metadata?.full_name || '').split(' ')[0];
  return (h < 5 ? 'Boa noite' : h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite') + (n ? ', ' + n : '') + ' ' + (h >= 5 && h < 18 ? '☀️' : '🌙');
}
function render() {
  if (!user) return;
  if (pinDrag) { pinLate = true; return; }
  const navHtml = VIEWS.map(([k, t, p]) => `<button data-view="${k}" class="${view === k && !PANE.k ? 'on' : ''}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${p}"/></svg>${t}</button>`).join('');
  const embA = embApps();
  $('nav').innerHTML = navHtml + `<button class="allbtn${SIDE_ALL ? ' open' : ''}" data-act="side-all" aria-expanded="${SIDE_ALL}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/></svg>Ver todos<span class="chev">›</span></button>` + (SIDE_ALL ? `<div class="sideapps">${embA.map(([k, A]) => `<a href="${esc(A.url)}" target="_blank" rel="noopener" data-pane="${k}" class="${PANE.k === k ? 'on' : ''}"><img src="${esc(A.icon)}" alt="" loading="lazy">${esc(A.n)}</a>`).join('')}</div>` : '');
  $('mtabs').innerHTML = VIEWS.map(([k, t]) => `<button data-view="${k}" class="${view === k ? 'on' : ''}">${t.replace('Trimestral', 'Trim.').replace('Semestral', 'Sem.')}</button>`).join('') + `<button data-view="apps" class="${view === 'apps' || PANE.k ? 'on' : ''}">Apps</button>`;
  document.querySelectorAll('aside .foot [data-view]').forEach(b => b.classList.toggle('on', b.dataset.view === view && !PANE.k));
  $('greet').textContent = greet();
  const T = { dia: 'Seu dia', semana: 'Sua semana', mes: 'Seu mês', trimestre: 'Seu trimestre', semestre: 'Seu semestre', ano: 'Seu ano', apps: 'Meus apps' };
  $('title').textContent = T[view];
  $('sub').textContent = view === 'dia' ? longDay(ref) : view === 'apps' ? 'Toque para abrir' : rangeLabel(view, ref) + (['mes', 'trimestre', 'semestre'].includes(view) ? ' · ' + br(rangeOf(view, ref)[0]) + ' a ' + br(rangeOf(view, ref)[1]) : '');
  $('ctrl').style.visibility = view === 'apps' ? 'hidden' : '';
  $('range').textContent = view === 'apps' ? '' : rangeLabel(view, ref);
  const y = scrollY;
  $('notice').innerHTML = notice ? `<div class="notice ${notice.ok ? 'ok' : 'bad'}"><span>${esc(notice.m)}</span>${notice.undo ? `<button data-act="water-undo">Desfazer</button>` : ''}${notice.undoSpend ? `<button data-act="spend-undo">Desfazer</button>` : ''}${notice.undoTd ? `<button data-act="td-undo">Desfazer</button>` : ''}<button class="ghost" data-act="notice-close" aria-label="Fechar">✕</button></div>` : '';
  $('view').innerHTML = view === 'dia' ? viewDia() : view === 'semana' ? viewSemana() : view === 'mes' ? viewMes() : view === 'apps' ? viewApps() : viewLongo(view);
  scrollTo(0, y);
}

/* ---------- eventos ---------- */
document.addEventListener('click', async e => {
  const pn = e.target.closest('[data-pane]');
  if (pn && !e.ctrlKey && !e.metaKey && !e.shiftKey && e.button === 0) { e.preventDefault(); openPane(pn.dataset.pane); return; }
  const v = e.target.closest('[data-view]'); if (v) { closePane(); view = v.dataset.view; try { localStorage.setItem('mirante-view', view); } catch { } render(); scrollTo(0, 0); return; }
  const a = e.target.closest('[data-act]'); if (!a) return;
  const act = a.dataset.act;
  if (act === 'side-all') { SIDE_ALL = !SIDE_ALL; try { localStorage.setItem('mirante-side-all', SIDE_ALL ? '1' : ''); } catch { } render(); return; }
  if (act === 'pane-close') { closePane(); render(); return; }
  if (act === 'pane-reload') { const f = $('paneFrame'); try { f.contentWindow.location.reload(); } catch { f.src = f.src; } return; }
  if (act === 'pane-login' && PANE.k) { openPane(PANE.k, true); return; }
  if (act === 'cal-connect') connectCal();
  if (act === 'notice-close') { notice = null; render(); }
  if (act === 'pin-save') savePinPos();
  if (act === 'pin-edit') pinStart(a.dataset.key);
  if (act === 'vit-swap') vitSwap(a.dataset.week, a.dataset.cur);
  if (act === 'quote-swap') quoteSwap(a.dataset.week, a.dataset.cur, a.dataset.field || 'quoteWeek');
  if (act === 'gar-cat') { GAR.cat = a.dataset.cat; GAR.more = false; render(); }
  if (act === 'gar-more') { GAR.more = true; render(); }
  if (act === 'td-close') { e.preventDefault(); tdClose(a.dataset.id); }
  if (act === 'td-reopen') { e.preventDefault(); const t = (TD.data?.done || []).find(x => x.id === a.dataset.id); if (t) tdReopen(t); }
  if (act === 'td-undo') { const t = notice?.undoTd; notice = null; if (t) tdReopen(t); }
  if (act === 'td-retry') { TD.state = 'unknown'; TD.data = null; tdLoad(true); }
  if (act === 'task') toggleTask(a.dataset.id, a.checked);
  if (act === 'etq-buy') etqToggle(a.dataset.id, true);
  if (act === 'etq-undo') etqToggle(a.dataset.id, false);
  if (act === 'ag-day') { AGSEL[a.dataset.week] = a.dataset.day; render(); }
  if (act === 'inbox-toggle') { INBOX.open = !INBOX.open; render(); }
  if (act === 'pin-swap') swapPin(a.dataset.day, a.dataset.cur);
  if (act === 'spend') spendForm(a.dataset.cat);
  if (act === 'spend-undo') { const id = notice?.undoSpend; notice = null; undoSpend(id); }
  if (act === 'dlg-close') $('dlg').close();
  if (act === 'en-help') energiaHelp();
  if (act === 'pin-cancel') { pinEdit = null; render(); }
  if (act === 'pin-reset' && pinEdit) { if (pinMob.matches) savePinPos(true); else { pinEdit.x = 50; pinEdit.y = 50; pinEdit.z = 1; render(); } }
  if (act === 'water') addWater(Number(a.dataset.ml) || 250);
  if (act === 'water-undo') undoWater(notice?.undo);
  if (act === 'cal-retry') { const [x, y] = rangeOf(view === 'apps' ? 'dia' : view, ref); CAL.state = 'unknown'; loadCal(x, y, true); }
  if (act === 'cal-disconnect') { if (!confirm('Desconectar o Google Agenda do Mirante?')) return; try { await calFn('disconnect'); CAL.state = 'disconnected'; CAL.cache = {}; render(); } catch (er) { alert(er.message); } }
});
$('prev').onclick = () => { ref = shiftRef(view, ref, -1); render(); };
$('next').onclick = () => { ref = shiftRef(view, ref, 1); render(); };
$('todayBtn').onclick = () => { ref = today(); render(); };
$('reload').onclick = () => { GAR.cache = {}; CAL.cache = {}; ACV.t = 0; INBOX.cache = {}; TD.t = 0; loadAll(); tdLoad(true); };
$('logout').onclick = async () => { const key = user && cacheKey(); await sb.auth.signOut(); try { if (key) await within(cacheOp('readwrite', s => s.delete(key)), 1500); } catch { } location.reload(); };
/* resumo do Sequência: busca leve sempre que volta ao Mirante e a cada minuto */
let seqBusy = false;
async function refreshSeq() {
  if (!user || seqBusy || loading) return; seqBusy = true;
  try { const r = await LOAD.seqDaily(), changed = JSON.stringify(r) !== JSON.stringify(D.seqDaily); D.seqDaily = r; delete E.seqDaily; if (changed) { writeCache(); if (!document.querySelector('dialog[open]')) render(); } } catch { }
  seqBusy = false;
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') refreshSeq(); });
addEventListener('focus', () => refreshSeq());
setInterval(() => { if (document.visibilityState === 'visible') refreshSeq(); }, 60000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && user && Date.now() - (loadedAt || 0) > 2 * 60000) { if (ref < today() && view === 'dia') ref = today(); CAL.cache = {}; loadAll(); } });

/* ---------- login ---------- */
const msg = t => { $('loginMsg').textContent = t; };
$('loginForm').onsubmit = async e => { e.preventDefault(); msg('Entrando…'); const { error } = await sb.auth.signInWithPassword({ email: $('email').value.trim(), password: $('pass').value }); msg(error ? 'Não foi possível entrar: ' + error.message : ''); };
$('signup').onclick = async () => { if (!$('loginForm').reportValidity()) return; msg('Criando conta…'); const { error } = await sb.auth.signUp({ email: $('email').value.trim(), password: $('pass').value, options: { emailRedirectTo: location.origin + location.pathname } }); msg(error ? error.message : 'Conta criada. Confira seu e-mail para confirmar.'); };
$('google').onclick = () => sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + location.pathname } });

async function start(session) {
  const u = session?.user || null;
  if (!u) { user = null; $('app').classList.add('hidden'); $('login').classList.remove('hidden'); return; }
  if (user?.id === u.id) return;
  user = u; $('login').classList.add('hidden'); $('app').classList.remove('hidden');
  try { const v = localStorage.getItem('mirante-view'); if (v && (VIEWS.some(x => x[0] === v) || v === 'apps')) view = v; } catch { }
  await readCache(); if (user?.id !== u.id) return;
  try { TD.data = JSON.parse(localStorage.getItem('mirante-td:' + u.id) || 'null'); } catch { } render(); loadAll();
  if (D.astral?.profile) loadAstral();
  calFn('status').then(j => { if (!j.connected) { CAL.state = 'disconnected'; render(); } }).catch(() => { });
}
(() => { const u = new URL(location.href), a = u.searchParams.get('agenda'); if (!a) return; notice = { ok: a === 'ok', m: u.searchParams.get('m') || (a === 'ok' ? 'Google Agenda conectado!' : 'Não foi possível conectar a agenda.') }; u.searchParams.delete('agenda'); u.searchParams.delete('m'); history.replaceState(null, '', u.pathname + u.search + u.hash); })();
sb.auth.getSession().then(({ data }) => start(data.session));
sb.auth.onAuthStateChange((_e, s) => start(s));
setInterval(() => { if (user && view === 'dia' && ref === addDays(today(), -1)) { ref = today(); render(); } }, 60000);
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
