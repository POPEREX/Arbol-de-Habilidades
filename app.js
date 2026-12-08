'use strict';

/* ===================== Datos ===================== */
const STORAGE_KEY = 'metas.v1';
const AREAS_INICIALES = ['Estudio', 'Ejercicio', 'Alimentación', 'Familia', 'Novia'];
const AREA_COLORS = {
  'Estudio': '#2563eb', 'Ejercicio': '#ea580c', 'Alimentación': '#16a34a',
  'Familia': '#9333ea', 'Novia': '#e11d48'
};
const EXTRA_COLORS = ['#0891b2', '#ca8a04', '#4f46e5', '#be185d', '#65a30d'];
// Qué vale una casilla según el área
const UNIDAD = { 'Estudio': ['bloque de 50 min', 'bloques de 50 min'], 'Ejercicio': ['sesión', 'sesiones'] };
// Tipo por defecto al elegir un área en el formulario
const TIPO_POR_AREA = { 'Estudio': 'acumulada', 'Ejercicio': 'semanal' };

const uid = () => Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);

function seed() {
  return {
    version: 1,
    areas: [...AREAS_INICIALES],
    goals: [{
      id: uid(), name: 'Cálculo', area: 'Estudio', type: 'acumulada', total: 10,
      topics: ['Álgebra', 'Límites', 'Derivadas', 'Aplicaciones', 'Integrales']
        .map(name => ({ id: uid(), name, mastered: null }))
    }],
    // Registro de marcas: { id, g: metaId, t: temaId|null, d: 'AAAA-MM-DD', ts }
    log: []
  };
}

function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const data = JSON.parse(raw);
      if (isValid(data)) return data;
    }
  } catch (e) { console.warn('No se pudo leer el guardado', e); }
  return seed();
}

function isValid(d) {
  return d && Array.isArray(d.areas) && Array.isArray(d.goals) && Array.isArray(d.log);
}

let state = load();
function save() { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
save();

/* ===================== Fechas ===================== */
const pad = n => String(n).padStart(2, '0');
const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseDay = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
function weekKey(d = new Date()) {           // lunes de la semana de d
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const dow = (x.getDay() + 6) % 7;            // lunes = 0
  x.setDate(x.getDate() - dow);
  return dayKey(x);
}
const fmtDay = (k, opts = { weekday: 'short', day: 'numeric', month: 'short' }) =>
  parseDay(k).toLocaleDateString('es', opts);

/* ===================== Lógica de metas ===================== */
const areaColor = a => AREA_COLORS[a] || EXTRA_COLORS[Math.max(0, state.areas.indexOf(a)) % EXTRA_COLORS.length];
const unit = (area, n) => { const u = UNIDAD[area] || ['casilla', 'casillas']; return n === 1 ? u[0] : u[1]; };
const goalById = id => state.goals.find(g => g.id === id);
const hasTopics = g => g.type === 'acumulada' && g.topics && g.topics.length > 0;

/** Tema activo: el primero no dominado (null si no hay temas o todos dominados). */
function activeTopic(g) {
  if (!hasTopics(g)) return null;
  return g.topics.find(t => !t.mastered) || null;
}

/** Marcas que cuentan para la casilla actual de la meta. */
function entriesFor(g, topicId = undefined) {
  if (g.type === 'semanal') {
    const wk = weekKey();
    return state.log.filter(e => e.g === g.id && weekKey(parseDay(e.d)) === wk);
  }
  if (hasTopics(g)) {
    const tid = topicId === undefined ? activeTopic(g)?.id : topicId;
    return state.log.filter(e => e.g === g.id && e.t === tid);
  }
  return state.log.filter(e => e.g === g.id);
}

function mark(g) {
  if (hasTopics(g) && !activeTopic(g)) return;
  if (entriesFor(g).length >= g.total) return;
  const t = hasTopics(g) ? activeTopic(g).id : null;
  state.log.push({ id: uid(), g: g.id, t, d: dayKey(), ts: Date.now() });
  save();
}

/** Desmarcar: quita la marca más reciente (prioriza las de hoy). */
function unmark(g) {
  const list = entriesFor(g);
  if (!list.length) return;
  const today = dayKey();
  const pool = list.some(e => e.d === today) ? list.filter(e => e.d === today) : list;
  const last = pool.reduce((a, b) => (b.ts > a.ts ? b : a));
  state.log = state.log.filter(e => e.id !== last.id);
  save();
}

function setMastered(g, topicId, value) {
  const t = g.topics.find(x => x.id === topicId);
  if (!t) return;
  t.mastered = value ? dayKey() : null;
  save();
}

/** Progreso global de la meta (0..1) y textos. */
function goalProgress(g) {
  if (g.type === 'semanal') {
    const n = entriesFor(g).length;
    return { done: Math.min(n, g.total), total: g.total, label: `${n}/${g.total} esta semana` };
  }
  if (hasTopics(g)) {
    const total = g.total * g.topics.length;
    let done = 0;
    for (const t of g.topics) done += t.mastered ? g.total : Math.min(entriesFor(g, t.id).length, g.total);
    const m = g.topics.filter(t => t.mastered).length;
    return { done, total, label: `${m}/${g.topics.length} temas dominados` };
  }
  const n = entriesFor(g).length;
  return { done: Math.min(n, g.total), total: g.total, label: `${n}/${g.total}` };
}

/** Historial de semanas para metas semanales (más reciente primero). */
function weeklyHistory(g, max = 8) {
  const counts = {};
  for (const e of state.log) if (e.g === g.id) {
    const wk = weekKey(parseDay(e.d));
    counts[wk] = (counts[wk] || 0) + 1;
  }
  const cur = weekKey();
  return Object.keys(counts).filter(k => k !== cur).sort().reverse().slice(0, max)
    .map(k => ({ week: k, n: counts[k] }));
}

/* ===================== Utilidades UI ===================== */
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
const bar = (done, total, cls = '') => `<div class="bar ${cls}" role="progressbar" aria-valuenow="${pct(done, total)}" aria-valuemin="0" aria-valuemax="100"><i style="width:${pct(done, total)}%"></i></div>`;

let toastTimer;
function toast(msg) {
  const el = $('#toast');
  el.textContent = msg; el.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 1800);
}
const buzz = () => { if (navigator.vibrate) navigator.vibrate(8); };

function groupByArea(goals) {
  const order = [...state.areas, ...new Set(goals.map(g => g.area).filter(a => !state.areas.includes(a)))];
  return order.map(a => ({ area: a, goals: goals.filter(g => g.area === a) })).filter(x => x.goals.length);
}

/* ===================== Pantalla: Hoy ===================== */
function renderHoy() {
  const today = dayKey();
  $('#subtitle').textContent = new Date().toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' });
  if (!state.goals.length) {
    return `<div class="empty muted">No tienes metas todavía.<br><br><button class="btn primary" data-act="go-metas">Crear una meta</button></div>`;
  }
  return groupByArea(state.goals).map(({ area, goals }) => `
    <div class="area-title" style="--c:${areaColor(area)}"><span class="dot"></span>${esc(area)}</div>
    ${goals.map(g => cardHoy(g, today)).join('')}
  `).join('');
}

function cardHoy(g, today) {
  const c = areaColor(g.area);
  const topic = activeTopic(g);
  const finished = hasTopics(g) && !topic;
  const entries = finished ? [] : entriesFor(g);
  const n = entries.length;
  const todayCount = state.log.filter(e => e.g === g.id && e.d === today).length;
  // Marcas ordenadas por tiempo para resaltar las de hoy
  const sorted = [...entries].sort((a, b) => a.ts - b.ts);

  let sub;
  if (g.type === 'semanal') sub = `Semana del ${fmtDay(weekKey(), { day: 'numeric', month: 'short' })} · reinicia el lunes`;
  else if (finished) sub = 'Todos los temas dominados 🎉';
  else if (topic) sub = `Tema: <b>${esc(topic.name)}</b> (${g.topics.indexOf(topic) + 1}/${g.topics.length})`;
  else sub = 'Acumulada';

  let boxes = '';
  if (!finished) {
    for (let i = 0; i < g.total; i++) {
      const on = i < n;
      const isToday = on && sorted[i] && sorted[i].d === today;
      boxes += `<button class="box ${on ? 'on' : ''} ${isToday ? 'today' : ''}" data-act="${on ? 'unmark' : 'mark'}" data-id="${g.id}"
        aria-label="${on ? 'Desmarcar' : 'Marcar'} ${esc(unit(g.area, 1))}">${on ? '✓' : ''}</button>`;
    }
  }

  const full = topic && n >= g.total;
  return `
    <section class="card" style="--c:${c}">
      <div class="row between">
        <h3>${esc(g.name)}</h3>
        <span class="counter">${finished ? '' : `${Math.min(n, g.total)}/${g.total}`}</span>
      </div>
      <div class="meta">${sub}<br>1 casilla = 1 ${esc(unit(g.area, 1))}${todayCount ? ` · hoy: ${todayCount}` : ''}</div>
      ${finished ? '' : `<div class="boxes">${boxes}</div>`}
      ${full ? `<button class="btn mastery" data-act="master" data-id="${g.id}" data-topic="${topic.id}">Marcar «${esc(topic.name)}» como dominado</button>` : ''}
    </section>`;
}

/* ===================== Pantalla: Progreso ===================== */
function renderProgreso() {
  $('#subtitle').textContent = 'Tu árbol de metas';
  if (!state.goals.length) return `<div class="empty muted">Aún no hay metas.</div>`;
  return groupByArea(state.goals).map(({ area, goals }) => {
    const c = areaColor(area);
    return `
    <section class="card" style="--c:${c}">
      <div class="row"><span class="dot"></span><h3>${esc(area)}</h3></div>
      <ul class="tree" style="margin-top:6px">
        ${goals.map(g => nodeGoal(g)).join('')}
      </ul>
    </section>`;
  }).join('');
}

function nodeGoal(g) {
  const p = goalProgress(g);
  let children = '';
  if (hasTopics(g)) {
    const active = activeTopic(g);
    const lastMasteredIdx = g.topics.map(t => !!t.mastered).lastIndexOf(true);
    children = `<ul class="tree">${g.topics.map((t, i) => {
      const n = t.mastered ? g.total : Math.min(entriesFor(g, t.id).length, g.total);
      const locked = !t.mastered && t !== active;
      const status = t.mastered ? `<span class="tag">✓ dominado</span>` : locked ? '🔒' : '';
      const canUndo = t.mastered && i === lastMasteredIdx &&
        !(g.topics[i + 1] && entriesFor(g, g.topics[i + 1].id).length);
      return `<li class="node ${locked ? 'locked' : ''}">
        <div class="node-head">
          <span class="node-name">${esc(t.name)}</span>${bar(n, g.total)}<span class="node-num">${n}/${g.total}</span>
        </div>
        <div class="row small muted" style="margin-top:3px;gap:10px">${status}
          ${t.mastered ? `<span>${fmtDay(t.mastered, { day: 'numeric', month: 'short' })}</span>` : ''}
          ${canUndo ? `<button class="btn ghost sm" data-act="unmaster" data-id="${g.id}" data-topic="${t.id}">Quitar dominado</button>` : ''}
        </div>
      </li>`;
    }).join('')}</ul>`;
  } else if (g.type === 'semanal') {
    const h = weeklyHistory(g);
    children = h.length
      ? `<div class="history">${h.map(w => `
          <span class="muted">Sem. ${fmtDay(w.week, { day: 'numeric', month: 'short' })}</span>
          ${bar(Math.min(w.n, g.total), g.total)}
          <span class="muted">${w.n}/${g.total}${w.n >= g.total ? ' ✓' : ''}</span>`).join('')}</div>`
      : `<p class="small muted" style="margin:6px 0 0">El historial aparecerá a partir del próximo lunes.</p>`;
  }
  return `<li class="node">
    <div class="node-head">
      <b class="node-name">${esc(g.name)}</b>${bar(p.done, p.total, 'lg')}<span class="node-num">${pct(p.done, p.total)}%</span>
    </div>
    <div class="small muted" style="margin:2px 0 4px">${p.label} · ${g.type}</div>
    ${children}
  </li>`;
}

/* ===================== Pantalla: Metas ===================== */
function renderMetas() {
  $('#subtitle').textContent = 'Crear, editar y borrar';
  const list = groupByArea(state.goals).map(({ area, goals }) => `
    <div class="area-title" style="--c:${areaColor(area)}"><span class="dot"></span>${esc(area)}</div>
    ${goals.map(g => `
      <section class="card">
        <div class="row between">
          <div>
            <h3>${esc(g.name)}</h3>
            <div class="small muted">${g.type === 'semanal' ? 'Semanal' : 'Acumulada'} · ${g.total} ${esc(unit(g.area, g.total))}${hasTopics(g) ? ` por tema · ${g.topics.length} temas` : ''}</div>
          </div>
          <div class="row">
            <button class="btn sm" data-act="edit" data-id="${g.id}">Editar</button>
            <button class="btn danger sm" data-act="delete" data-id="${g.id}">Borrar</button>
          </div>
        </div>
      </section>`).join('')}
  `).join('');

  return `
    <button class="btn primary block" data-act="new" style="margin-top:8px">+ Nueva meta</button>
    ${list || '<p class="empty muted">No hay metas.</p>'}
    <div class="area-title"><span class="dot" style="--c:var(--muted)"></span>Áreas</div>
    <section class="card">
      <div class="row wrap">${state.areas.map(a => `
        <span class="tag" style="display:inline-flex;align-items:center;gap:6px;padding:5px 10px">
          <span class="dot" style="--c:${areaColor(a)}"></span>${esc(a)}
          ${AREAS_INICIALES.includes(a) || state.goals.some(g => g.area === a) ? '' :
            `<button class="btn danger sm" style="padding:0 2px" data-act="del-area" data-area="${esc(a)}" aria-label="Borrar área">×</button>`}
        </span>`).join('')}
      </div>
      <button class="btn ghost sm" data-act="add-area" style="margin-top:8px">+ Añadir área</button>
    </section>
    <div class="area-title"><span class="dot" style="--c:var(--muted)"></span>Copia de seguridad</div>
    <section class="card">
      <p class="small muted" style="margin-top:0">Tus datos solo viven en este iPhone. Exporta una copia de vez en cuando.</p>
      <div class="row">
        <button class="btn" data-act="export" style="flex:1">Exportar copia</button>
        <button class="btn" data-act="import" style="flex:1">Importar copia</button>
      </div>
    </section>
    <p class="small muted" style="text-align:center">${state.log.length} casillas marcadas en total</p>`;
}

/* ===================== Formulario de meta ===================== */
let editingId = null;
const form = $('#goalForm');
const dlg = $('#dlg');

function fillAreaSelect(selected) {
  form.area.innerHTML = state.areas.map(a => `<option ${a === selected ? 'selected' : ''}>${esc(a)}</option>`).join('');
}

function refreshFormHints() {
  const acc = form.type.value === 'acumulada';
  $('#topicsWrap').style.display = acc ? '' : 'none';
  const withTopics = acc && form.topics.value.trim().length > 0;
  $('#totalLabel').textContent = form.type.value === 'semanal' ? 'Casillas por semana'
    : withTopics ? 'Casillas por tema' : 'Total de casillas';
  $('#unitHint').textContent = `1 casilla = 1 ${unit(form.area.value, 1)}.` +
    (form.type.value === 'semanal' ? ' Se reinicia cada lunes y se guarda el historial.' : ' Se acumula.');
}

function openForm(g = null) {
  editingId = g ? g.id : null;
  $('#dlgTitle').textContent = g ? 'Editar meta' : 'Nueva meta';
  fillAreaSelect(g ? g.area : state.areas[0]);
  form.name.value = g ? g.name : '';
  form.type.value = g ? g.type : (TIPO_POR_AREA[form.area.value] || 'acumulada');
  form.total.value = g ? g.total : (form.type.value === 'semanal' ? 4 : 10);
  form.topics.value = g && g.topics ? g.topics.map(t => t.name).join('\n') : '';
  refreshFormHints();
  dlg.showModal();
}

form.area.addEventListener('change', () => {
  if (!editingId && TIPO_POR_AREA[form.area.value]) {
    form.type.value = TIPO_POR_AREA[form.area.value];
    form.total.value = form.type.value === 'semanal' ? 4 : 10;
  }
  refreshFormHints();
});
form.type.addEventListener('change', () => {
  if (!editingId) form.total.value = form.type.value === 'semanal' ? 4 : 10;
  refreshFormHints();
});
form.topics.addEventListener('input', refreshFormHints);
$('#cancelBtn').addEventListener('click', () => dlg.close());

form.addEventListener('submit', e => {
  e.preventDefault();
  const name = form.name.value.trim();
  const total = Math.max(1, Math.min(200, parseInt(form.total.value, 10) || 1));
  if (!name) return;
  const type = form.type.value;
  const names = type === 'acumulada'
    ? [...new Set(form.topics.value.split('\n').map(s => s.trim()).filter(Boolean))] : [];

  const existing = editingId ? goalById(editingId) : null;
  // Conserva id y estado "dominado" de los temas que mantienen su nombre
  const oldTopics = existing?.topics || [];
  const topics = names.map(n => oldTopics.find(t => t.name === n) || { id: uid(), name: n, mastered: null });

  if (existing) {
    Object.assign(existing, { name, area: form.area.value, type, total, topics });
    toast('Meta actualizada');
  } else {
    state.goals.push({ id: uid(), name, area: form.area.value, type, total, topics });
    toast('Meta creada');
  }
  save(); dlg.close(); render();
});

/* ===================== Copia de seguridad ===================== */
async function exportData() {
  const payload = JSON.stringify({ app: 'metas-pwa', exportedAt: new Date().toISOString(), data: state }, null, 2);
  const filename = `metas-copia-${dayKey()}.json`;
  const file = new File([payload], filename, { type: 'application/json' });
  // En iPhone, compartir permite "Guardar en Archivos"
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title: 'Copia de Metas' }); return; }
    catch (err) { if (err.name === 'AbortError') return; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file); a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

$('#importFile').addEventListener('change', async e => {
  const f = e.target.files[0];
  e.target.value = '';
  if (!f) return;
  try {
    const parsed = JSON.parse(await f.text());
    const data = parsed.data || parsed;
    if (!isValid(data)) throw new Error('Formato no válido');
    if (!confirm(`¿Reemplazar tus datos actuales por esta copia?\n(${data.goals.length} metas, ${data.log.length} casillas)`)) return;
    state = data; save(); render(); toast('Copia importada');
  } catch (err) {
    alert('No se pudo importar: ' + err.message);
  }
});

/* ===================== Navegación y eventos ===================== */
let tab = 'hoy';
const TITLES = { hoy: 'Hoy', progreso: 'Progreso', metas: 'Metas' };
const RENDER = { hoy: renderHoy, progreso: renderProgreso, metas: renderMetas };

function render() {
  $('#title').textContent = TITLES[tab];
  $('#view').innerHTML = RENDER[tab]();
  document.querySelectorAll('.tabbar button').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
}

document.querySelector('.tabbar').addEventListener('click', e => {
  const b = e.target.closest('button[data-tab]');
  if (!b) return;
  tab = b.dataset.tab; render(); window.scrollTo(0, 0);
});

$('#view').addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const g = el.dataset.id ? goalById(el.dataset.id) : null;
  switch (el.dataset.act) {
    case 'mark': mark(g); buzz(); break;
    case 'unmark': unmark(g); buzz(); toast('Casilla desmarcada'); break;
    case 'master': {
      const t = g.topics.find(x => x.id === el.dataset.topic);
      setMastered(g, t.id, true);
      const next = activeTopic(g);
      toast(next ? `¡${t.name} dominado! Desbloqueado: ${next.name}` : `¡${g.name} completado!`);
      break;
    }
    case 'unmaster': setMastered(g, el.dataset.topic, false); toast('Tema vuelve a estar activo'); break;
    case 'go-metas': tab = 'metas'; break;
    case 'new': openForm(); return;
    case 'edit': openForm(g); return;
    case 'delete':
      if (!confirm(`¿Borrar «${g.name}» y todas sus casillas marcadas?`)) return;
      state.goals = state.goals.filter(x => x.id !== g.id);
      state.log = state.log.filter(x => x.g !== g.id);
      save(); toast('Meta borrada'); break;
    case 'add-area': {
      const name = (prompt('Nombre de la nueva área') || '').trim();
      if (!name) return;
      if (state.areas.some(a => a.toLowerCase() === name.toLowerCase())) { toast('Esa área ya existe'); return; }
      state.areas.push(name); save(); break;
    }
    case 'del-area':
      state.areas = state.areas.filter(a => a !== el.dataset.area); save(); break;
    case 'export': exportData(); return;
    case 'import': $('#importFile').click(); return;
  }
  render();
});

// Si la app queda abierta y cambia el día o la semana, refresca al volver
let lastDay = dayKey();
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && dayKey() !== lastDay) { lastDay = dayKey(); render(); }
});

render();

/* ===================== PWA ===================== */
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(console.warn));
}
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
