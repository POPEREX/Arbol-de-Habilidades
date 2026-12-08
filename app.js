'use strict';

/* ===================== Configuración ===================== */
const STORAGE_KEY = 'metas.v1';
const DATA_VERSION = 2;

// Los tres pilares del árbol
const PILLARS = [
  // Paleta inspirada en el bosque de bambú de Arashiyama
  { id: 'conocimiento', name: 'Conocimiento', icon: '🧠', color: '#6cc4a1' },  // jade
  { id: 'cuerpo',       name: 'Cuerpo',       icon: '💪', color: '#a9cf5b' },  // bambú
  { id: 'social',       name: 'Social',       icon: '🫂', color: '#e3d77e' }   // hoja al sol
];
const AREAS_INICIALES = [
  { name: 'Estudio',      pillar: 'conocimiento' },
  { name: 'Lectura',      pillar: 'conocimiento' },
  { name: 'Ejercicio',    pillar: 'cuerpo' },
  { name: 'Alimentación', pillar: 'cuerpo' },
  { name: 'Familia',      pillar: 'social' },
  { name: 'Amigos',       pillar: 'social' },
  { name: 'Novia',        pillar: 'social' }
];
const AREA_ICON = {
  'Estudio': '🎓', 'Lectura': '📚', 'Ejercicio': '🏋️', 'Alimentación': '🥗',
  'Familia': '🏠', 'Amigos': '🤝', 'Novia': '❤️'
};
const AREA_COLORS = {
  'Estudio': '#2563eb', 'Lectura': '#0891b2', 'Ejercicio': '#ea580c', 'Alimentación': '#16a34a',
  'Familia': '#9333ea', 'Amigos': '#ca8a04', 'Novia': '#e11d48'
};
const EXTRA_COLORS = ['#4f46e5', '#be185d', '#65a30d', '#0d9488', '#b45309'];
// Qué vale una casilla según el área
const UNIDAD = {
  'Estudio': ['bloque de 50 min', 'bloques de 50 min'],
  'Ejercicio': ['sesión', 'sesiones'],
  'Lectura': ['capítulo', 'capítulos']
};
// Tipo por defecto al elegir un área en el formulario
const TIPO_POR_AREA = { 'Estudio': 'acumulada', 'Lectura': 'acumulada', 'Ejercicio': 'semanal' };

const uid = () => Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);

/* ===================== Datos ===================== */
function seed() {
  return {
    version: DATA_VERSION,
    areas: AREAS_INICIALES.map(a => ({ ...a })),
    goals: [{
      id: uid(), name: 'Cálculo', area: 'Estudio', group: '', requires: null, mastered: null,
      type: 'acumulada', total: 10,
      topics: ['Álgebra', 'Límites', 'Derivadas', 'Aplicaciones', 'Integrales']
        .map(name => ({ id: uid(), name, mastered: null }))
    }],
    // Registro de marcas: { id, g: metaId, t: temaId|null, d: 'AAAA-MM-DD', ts }
    log: []
  };
}

const isValid = d => d && Array.isArray(d.areas) && Array.isArray(d.goals) && Array.isArray(d.log);

/** Actualiza datos antiguos (v1: áreas como texto) al formato actual sin perder marcas. */
function migrate(d) {
  const defaultPillar = Object.fromEntries(AREAS_INICIALES.map(a => [a.name, a.pillar]));
  d.areas = d.areas.map(a => typeof a === 'string' ? { name: a, pillar: defaultPillar[a] || 'conocimiento' } : a)
    .filter(a => a && a.name && PILLARS.some(p => p.id === a.pillar));
  if ((d.version || 1) < 2) {
    // Añade las áreas nuevas (Lectura, Amigos) junto a las de su pilar
    AREAS_INICIALES.forEach((a, i) => {
      if (d.areas.some(x => x.name === a.name)) return;
      // Se coloca justo después del área inicial anterior de su mismo pilar
      const prev = AREAS_INICIALES.slice(0, i).filter(x => x.pillar === a.pillar).map(x => x.name);
      const idx = d.areas.map(x => prev.includes(x.name)).lastIndexOf(true);
      const firstOfPillar = d.areas.findIndex(x => x.pillar === a.pillar);
      const at = idx >= 0 ? idx + 1 : firstOfPillar >= 0 ? firstOfPillar : d.areas.length;
      d.areas.splice(at, 0, { ...a });
    });
  }
  for (const g of d.goals) {
    g.group = g.group || '';
    g.requires = g.requires || null;
    g.mastered = g.mastered || null;
    g.topics = Array.isArray(g.topics) ? g.topics : [];
    if (!d.areas.some(a => a.name === g.area)) d.areas.push({ name: g.area, pillar: defaultPillar[g.area] || 'conocimiento' });
  }
  d.version = DATA_VERSION;
  return d;
}

function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const data = JSON.parse(raw);
      if (isValid(data)) return migrate(data);
    }
  } catch (e) { console.warn('No se pudo leer el guardado', e); }
  return seed();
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
  x.setDate(x.getDate() - (x.getDay() + 6) % 7);
  return dayKey(x);
}
const fmtDay = (k, opts = { day: 'numeric', month: 'short' }) => parseDay(k).toLocaleDateString('es', opts);

/* ===================== Áreas y pilares ===================== */
const pillarById = id => PILLARS.find(p => p.id === id) || PILLARS[0];
const areaOf = name => state.areas.find(a => a.name === name);
const pillarOfArea = name => pillarById(areaOf(name)?.pillar);
const orderedAreas = () => PILLARS.flatMap(p => state.areas.filter(a => a.pillar === p.id));
const areaIcon = name => AREA_ICON[name] || '✦';
const areaColor = name => AREA_COLORS[name] ||
  EXTRA_COLORS[Math.max(0, state.areas.findIndex(a => a.name === name)) % EXTRA_COLORS.length];
const unit = (area, n) => { const u = UNIDAD[area] || ['casilla', 'casillas']; return n === 1 ? u[0] : u[1]; };

/* ===================== Lógica de metas ===================== */
const goalById = id => state.goals.find(g => g.id === id);
const hasTopics = g => g.type === 'acumulada' && g.topics && g.topics.length > 0;
const prereqOf = g => (g.requires ? goalById(g.requires) : null);
const dependentsOf = g => state.goals.filter(x => x.requires === g.id);

/** Primer tema no dominado (null si no hay temas o todos dominados). */
const activeTopic = g => (hasTopics(g) ? g.topics.find(t => !t.mastered) || null : null);

/** Una meta está completa cuando está dominada (las semanales nunca se completan). */
function isComplete(g) {
  if (g.type === 'semanal') return false;
  if (hasTopics(g)) return g.topics.every(t => t.mastered);
  return !!g.mastered;
}
/** Se desbloquea cuando la meta que requiere está completa. */
function isUnlocked(g) {
  const p = prereqOf(g);
  return !p || isComplete(p);
}

/** Marcas que cuentan para el estado actual de la meta (o de un tema concreto). */
function entriesFor(g, topicId) {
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
  if (!isUnlocked(g) || isComplete(g)) return;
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

/** ¿Se puede deshacer la meta completa sin romper metas que ya dependen de ella? */
const dependentsUntouched = g => dependentsOf(g).every(d => !state.log.some(e => e.g === d.id) && !isComplete(d));

function canUnmasterTopic(g, idx) {
  const t = g.topics[idx];
  if (!t || !t.mastered) return false;
  if (idx !== g.topics.map(x => !!x.mastered).lastIndexOf(true)) return false;
  const next = g.topics[idx + 1];
  if (next && entriesFor(g, next.id).length) return false;
  return !isComplete(g) || dependentsUntouched(g);
}

function goalFraction(g) {
  if (g.type === 'semanal') return Math.min(entriesFor(g).length, g.total) / g.total;
  if (hasTopics(g)) {
    let done = 0;
    for (const t of g.topics) done += t.mastered ? g.total : Math.min(entriesFor(g, t.id).length, g.total);
    return done / (g.total * g.topics.length);
  }
  return g.mastered ? 1 : Math.min(entriesFor(g).length, g.total) / g.total;
}
const avg = arr => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0);
const goalsInArea = name => state.goals.filter(g => g.area === name);
const goalsInPillar = pid => state.goals.filter(g => pillarOfArea(g.area).id === pid);

/** Historial de semanas anteriores para metas semanales (más reciente primero). */
function weeklyHistory(g, max = 8) {
  const counts = {};
  for (const e of state.log) if (e.g === g.id) {
    const wk = weekKey(parseDay(e.d));
    counts[wk] = (counts[wk] || 0) + 1;
  }
  const cur = weekKey();
  return Object.keys(counts).filter(k => k !== cur).sort().reverse().slice(0, max).map(k => ({ week: k, n: counts[k] }));
}

/* ===================== Utilidades UI ===================== */
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pct = f => Math.round(f * 100);
const bar = (f, cls = '') => `<div class="bar ${cls}" role="progressbar" aria-valuenow="${pct(f)}" aria-valuemin="0" aria-valuemax="100"><i style="width:${pct(f)}%"></i></div>`;

let toastTimer;
function toast(msg) {
  const el = $('#toast');
  el.textContent = msg; el.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
}
const buzz = () => { if (navigator.vibrate) navigator.vibrate(8); };

function ring(f, s) {
  const r = s / 2 - 2.5, C = 2 * Math.PI * r;
  return `<svg class="ring" viewBox="0 0 ${s} ${s}" aria-hidden="true">
    <circle cx="${s / 2}" cy="${s / 2}" r="${r}" class="ring-track"/>
    <circle cx="${s / 2}" cy="${s / 2}" r="${r}" class="ring-val" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${(C * (1 - f)).toFixed(1)}"/>
  </svg>`;
}

function unlockToast(g) {
  const deps = dependentsOf(g).map(d => d.name);
  toast(deps.length ? `¡${g.name} completada! Desbloqueado: ${deps.join(', ')}` : `¡${g.name} completada!`);
}

/* ===================== Pantalla: Hoy ===================== */
function renderHoy() {
  const today = dayKey();
  $('#subtitle').textContent = new Date().toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' });
  if (!state.goals.length) {
    return `<div class="empty muted">No tienes metas todavía.<br><br><button class="btn primary" data-act="go-metas">Crear una meta</button></div>`;
  }
  const locked = state.goals.filter(g => !isUnlocked(g)).length;
  const done = state.goals.filter(isComplete).length;
  const html = orderedAreas().map(a => {
    const goals = goalsInArea(a.name).filter(g => isUnlocked(g) && !isComplete(g));
    if (!goals.length) return '';
    return `<div class="area-title" style="--c:${areaColor(a.name)}"><span class="dot"></span>${areaIcon(a.name)} ${esc(a.name)}</div>
      ${goals.map(g => cardHoy(g, today)).join('')}`;
  }).join('');
  const notes = [locked && `🔒 ${locked} bloqueada${locked > 1 ? 's' : ''}`, done && `★ ${done} completada${done > 1 ? 's' : ''}`].filter(Boolean);
  return (html || `<div class="empty muted">No hay metas activas ahora mismo.</div>`) +
    (notes.length ? `<p class="small muted center">${notes.join(' · ')} — <a href="#" data-act="go-progreso">ver árbol</a></p>` : '');
}

function cardHoy(g, today) {
  const topic = activeTopic(g);
  const entries = entriesFor(g);
  const n = entries.length;
  const todayCount = state.log.filter(e => e.g === g.id && e.d === today).length;
  const sorted = [...entries].sort((a, b) => a.ts - b.ts);

  let sub;
  if (g.type === 'semanal') sub = `Semana del ${fmtDay(weekKey())} · reinicia el lunes`;
  else if (topic) sub = `Tema: <b>${esc(topic.name)}</b> (${g.topics.indexOf(topic) + 1}/${g.topics.length})`;
  else sub = 'Acumulada';
  if (g.group) sub = `${esc(g.group)} · ${sub}`;

  let boxes = '';
  for (let i = 0; i < g.total; i++) {
    const on = i < n;
    const isToday = on && sorted[i] && sorted[i].d === today;
    boxes += `<button class="box ${on ? 'on' : ''} ${isToday ? 'today' : ''}" data-act="${on ? 'unmark' : 'mark'}" data-id="${g.id}"
      aria-label="${on ? 'Desmarcar' : 'Marcar'} ${esc(unit(g.area, 1))}">${on ? '✓' : ''}</button>`;
  }

  let action = '';
  if (topic && n >= g.total) {
    action = `<button class="btn mastery" data-act="master" data-id="${g.id}" data-topic="${topic.id}">Marcar «${esc(topic.name)}» como dominado</button>`;
  } else if (g.type === 'acumulada' && !hasTopics(g) && n >= g.total) {
    action = `<button class="btn mastery" data-act="master-goal" data-id="${g.id}">Marcar «${esc(g.name)}» como dominada</button>`;
  }

  return `
    <section class="card" style="--c:${areaColor(g.area)}">
      <div class="row between">
        <h3>${esc(g.name)}</h3>
        <span class="counter">${Math.min(n, g.total)}/${g.total}</span>
      </div>
      <div class="meta">${sub}<br>1 casilla = 1 ${esc(unit(g.area, 1))}${todayCount ? ` · hoy: ${todayCount}` : ''}</div>
      <div class="boxes">${boxes}</div>
      ${action}
    </section>`;
}

/* ===================== Pantalla: Progreso (árbol) ===================== */
let pillarSel = localStorage.getItem('metas.pilar') || 'conocimiento';
let treeIndex = new Map();     // key → nodo (para la hoja de detalle)

function buildTree(pid) {
  const P = pillarById(pid);
  const root = { key: 'p:' + pid, kind: 'pillar', pillar: P, children: [] };
  const goalNodes = new Map();
  const order = [];
  for (const area of state.areas.filter(a => a.pillar === pid)) {
    const aNode = { key: 'a:' + area.name, kind: 'area', area, children: [], goals: [] };
    root.children.push(aNode);
    const groups = {};
    const goals = goalsInArea(area.name);
    aNode.goals = goals;
    for (const g of goals) {
      let parent = aNode;
      if (g.group) {
        if (!groups[g.group]) {
          groups[g.group] = { key: `r:${area.name}:${g.group}`, kind: 'group', area, group: g.group, children: [], goals: [] };
          aNode.children.push(groups[g.group]);
        }
        parent = groups[g.group];
        parent.goals.push(g);
      }
      const gn = { key: 'g:' + g.id, kind: 'goal', goal: g, children: [], fallback: parent };
      goalNodes.set(g.id, gn); order.push(gn);
    }
    if (!goals.length) aNode.children.push({ key: 'add:' + area.name, kind: 'add', area, children: [] });
  }
  // Las metas con prerrequisito cuelgan de él (si está en este pilar), así se forman cadenas
  for (const gn of order) {
    const pre = gn.goal.requires && goalNodes.get(gn.goal.requires);
    (pre && pre !== gn ? pre : gn.fallback).children.push(gn);
  }
  return root;
}

function nodeInfo(n) {
  // Devuelve estado, progreso, icono, etiqueta y subtítulo de cada nodo
  if (n.kind === 'pillar') {
    const f = avg(goalsInPillar(n.pillar.id).map(goalFraction));
    return { state: 'open', f, icon: n.pillar.icon, label: n.pillar.name, sub: `${pct(f)}%` };
  }
  if (n.kind === 'area' || n.kind === 'group') {
    const goals = n.goals;
    const f = avg(goals.map(goalFraction));
    const st = !goals.length ? 'empty' : goals.every(isComplete) ? 'complete' : 'open';
    return n.kind === 'area'
      ? { state: st, f, icon: areaIcon(n.area.name), label: n.area.name, sub: goals.length ? `${pct(f)}%` : 'vacía' }
      : { state: st, f, icon: '◆', label: n.group, sub: `${goals.filter(isComplete).length}/${goals.length}` };
  }
  if (n.kind === 'add') return { state: 'empty', f: 0, icon: '+', label: 'Añadir', sub: '' };
  const g = n.goal;
  const f = goalFraction(g);
  if (!isUnlocked(g)) return { state: 'locked', f: 0, icon: '🔒', label: g.name, sub: 'bloqueada' };
  if (isComplete(g)) return { state: 'complete', f: 1, icon: '★', label: g.name, sub: 'dominada' };
  const t = activeTopic(g);
  const cnt = `${Math.min(entriesFor(g).length, g.total)}/${g.total}`;
  return { state: 'active', f, icon: cnt, text: true, label: g.name,
    sub: g.type === 'semanal' ? 'esta semana' : t ? t.name : `${pct(f)}%` };
}

const NODE_SIZE = { pillar: 70, area: 60, group: 44, goal: 56, add: 42 };
const COL = 88, ROW = 128, PADX = 6, TOP = 64;
const LABEL_H = 38;   // las ramas salen por debajo del nombre del nodo

// Animación pendiente: 'intro' al entrar en Progreso, 'branch' al cambiar de pilar
let progAnim = null;

/* ---------- Árbol de la vida (ilustración superior) ---------- */
const CANOPY = {
  conocimiento: { x: 78,  y: 104, branch: 'M176,170 C150,150 112,142 84,118' },
  cuerpo:       { x: 180, y: 64,  branch: 'M180,168 C181,135 179,112 180,90' },
  social:       { x: 282, y: 104, branch: 'M184,170 C210,150 248,142 276,118' }
};
// Hojas de cada copa: [dx, dy, radio, tono]
const LEAVES = [
  [0, 18, 24, 0], [-34, 8, 20, 0], [34, 8, 20, 0], [-22, -16, 22, 1], [22, -16, 22, 1],
  [-42, -10, 15, 2], [42, -10, 15, 2], [0, -30, 22, 2], [-14, -36, 13, 3], [16, -38, 12, 3], [-30, 24, 12, 1], [30, 24, 12, 1]
];
const LEAF_TONES = ['#1d4a2b', '#2f6b3a', 'var(--pc)', '#c9dd8a'];

function lifeTree(sel) {
  const canopies = PILLARS.map((p, i) => {
    const c = CANOPY[p.id];
    const f = avg(goalsInPillar(p.id).map(goalFraction));
    const r = 27, C = 2 * Math.PI * r;
    const leaves = LEAVES.map(([dx, dy, rr, t]) =>
      `<circle cx="${c.x + dx}" cy="${c.y + dy}" r="${rr}" fill="${LEAF_TONES[t]}" fill-opacity="${t === 2 ? .8 : t === 3 ? .75 : .95}"/>`).join('');
    return `<g class="canopy ${p.id === sel ? 'sel' : ''}" data-act="pillar" data-p="${p.id}" style="--pc:${p.color};--i:${i}" role="button" aria-label="${p.name}">
      <g class="leaves">${leaves}</g>
      <circle cx="${c.x}" cy="${c.y}" r="${r}" class="emblem-bg"/>
      <circle cx="${c.x}" cy="${c.y}" r="${r}" class="ring-track"/>
      <circle cx="${c.x}" cy="${c.y}" r="${r}" class="ring-val" transform="rotate(-90 ${c.x} ${c.y})"
        stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${(C * (1 - f)).toFixed(1)}"/>
      <text x="${c.x}" y="${c.y + 8}" class="emoji">${p.icon}</text>
      <text x="${c.x}" y="${c.y + 52}" class="cname">${p.name}</text>
      <text x="${c.x}" y="${c.y + 66}" class="cpct">${pct(f)}%</text>
    </g>`;
  }).join('');
  const branches = PILLARS.map(p => `
    <path d="${CANOPY[p.id].branch}" class="branch"/>
    <path d="${CANOPY[p.id].branch}" pathLength="1" class="sap ${p.id === sel ? 'sel' : ''}" style="--pc:${p.color}"/>`).join('');
  return `<svg class="life" viewBox="0 0 360 280" role="group" aria-label="Árbol de la vida">
    <defs>
      <linearGradient id="bark" x1="0" x2="1"><stop offset="0" stop-color="#3b2c20"/><stop offset=".5" stop-color="#6b5340"/><stop offset="1" stop-color="#3b2c20"/></linearGradient>
      <radialGradient id="glow"><stop offset="0" stop-color="#d6e6a3" stop-opacity=".35"/><stop offset="1" stop-color="#d6e6a3" stop-opacity="0"/></radialGradient>
    </defs>
    <ellipse cx="180" cy="150" rx="170" ry="130" fill="url(#glow)"/>
    <g class="roots">
      <ellipse cx="180" cy="266" rx="130" ry="9" fill="#1d4a2b" opacity=".7"/>
      <path d="M172,258 C160,266 140,268 112,272 M176,260 C170,270 160,274 150,278 M188,258 C200,266 222,268 250,272 M184,260 C190,270 202,274 212,278"/>
    </g>
    <path class="trunk" fill="url(#bark)" d="M164,266 C170,232 168,200 172,168 L188,168 C192,200 190,232 196,266 Z"/>
    <g class="branches">${branches}
      <path d="M118,140 C112,130 104,128 96,130" class="twig"/><path d="M242,140 C248,130 256,128 264,130" class="twig"/>
    </g>
    ${canopies}
  </svg>`;
}

/* ---------- Fondo de bosque de bambú ---------- */
function bambooBg() {
  // Tallos deterministas: [x %, ancho, opacidad]
  const stalks = [[4, 14, .35], [13, 9, .22], [22, 16, .3], [36, 8, .18], [61, 10, .2], [74, 15, .32], [86, 9, .22], [95, 13, .34]];
  const s = stalks.map(([x, w, o]) => {
    let nodes = '';
    for (let y = 60 + (x * 7) % 90; y < 2000; y += 150) nodes += `<rect x="${x * 10 - 2}" y="${y}" width="${w + 4}" height="4" rx="2" fill="#0a1d12"/>`;
    return `<g opacity="${o}"><rect x="${x * 10}" y="0" width="${w}" height="2000" fill="#2f6b3a"/>${nodes}</g>`;
  }).join('');
  return `<svg class="bamboo" viewBox="0 0 1000 2000" preserveAspectRatio="none" aria-hidden="true">${s}</svg>`;
}
const fallingLeaves = () => [8, 27, 46, 63, 81, 92].map((x, i) =>
  `<span class="fall-leaf" style="left:${x}%;--dur:${14 + i * 3}s;--delay:${-i * 4.3}s;--sway:${i % 2 ? 26 : -22}px"></span>`).join('');

/* ---------- Pantalla Progreso ---------- */
function renderProgreso() {
  $('#subtitle').textContent = 'Árbol de la vida';
  const P = pillarById(pillarSel);
  const anim = progAnim; progAnim = null;
  const base = anim === 'intro' ? 1.15 : .35;   // segundos antes de que crezca el árbol del pilar

  // Construcción y posicionado del árbol del pilar (raíz arriba, ramas hacia abajo)
  const root = buildTree(P.id);
  treeIndex = new Map();
  let leaf = 0, maxDepth = 0;
  (function lay(n, d) {
    treeIndex.set(n.key, n);
    n.depth = d; maxDepth = Math.max(maxDepth, d);
    if (!n.children.length) n.x = leaf++;
    else { n.children.forEach(c => lay(c, d + 1)); n.x = (n.children[0].x + n.children[n.children.length - 1].x) / 2; }
  })(root, 0);
  const W = Math.max(leaf, 1) * COL + PADX * 2;
  const H = TOP + maxDepth * ROW + 96;
  const cx = n => PADX + n.x * COL + COL / 2;
  const cy = n => TOP + n.depth * ROW;
  const STEP = .17;

  // Liana que baja desde la copa elegida hasta la raíz del pilar
  let edges = `<path d="M${cx(root)},0 C${cx(root) - 8},${TOP * .35} ${cx(root) + 8},${TOP * .6} ${cx(root)},${cy(root) - NODE_SIZE.pillar / 2}"
    pathLength="1" class="vine" style="--d:${base - .15}s"/>`;
  let nodes = '';
  for (const n of treeIndex.values()) {
    const info = nodeInfo(n);
    n.info = info;
    for (const c of n.children) {
      const ci = nodeInfo(c);
      const x1 = cx(n), y1 = cy(n) + NODE_SIZE[n.kind] / 2 + LABEL_H, x2 = cx(c), y2 = cy(c) - NODE_SIZE[c.kind] / 2;
      const ym = (y1 + y2) / 2;
      const d = `M${x1},${y1} C${x1},${ym} ${x2},${ym} ${x2},${y2}`;
      const delay = `--d:${(base + (c.depth - 1) * STEP + .05).toFixed(2)}s`;
      const cls = { locked: 'locked', complete: 'done', active: 'lit', open: 'lit', empty: 'dim' }[ci.state];
      edges += `<path d="${d}" pathLength="1" class="edge bark" style="${delay}"/>`;
      edges += cls === 'lit' || cls === 'done'
        ? `<path d="${d}" pathLength="1" class="edge ${cls}" style="${delay}"/>`
        : `<path d="${d}" class="edge ${cls}" style="${delay}"/>`;
      if (ci.state === 'active') edges += `<path d="${d}" class="edge flow" style="${delay}"/>`;
    }
    const s = NODE_SIZE[n.kind];
    nodes += `<button class="sk-node sk-${n.kind} is-${info.state}" style="left:${cx(n)}px;top:${cy(n)}px;--s:${s}px;--d:${(base + n.depth * STEP).toFixed(2)}s"
        data-act="node" data-key="${esc(n.key)}" aria-label="${esc(info.label)}">
      <span class="sk-orb">${n.kind === 'group' || n.kind === 'add' ? '' : ring(info.f, s)}<span class="sk-ico ${info.text ? 'txt' : ''}">${esc(info.icon)}</span></span>
      <span class="sk-label">${esc(info.label)}</span>
      ${info.sub ? `<span class="sk-sub">${esc(info.sub)}</span>` : ''}
    </button>`;
  }

  return `<div class="skill ${anim ? 'anim anim-' + anim : ''}" style="--pc:${P.color}">
    ${bambooBg()}
    <div class="rays" aria-hidden="true"></div>
    ${fallingLeaves()}
    ${lifeTree(P.id)}
    <p class="hint-life">Toca una copa para abrir su rama</p>
    <div class="tree-scroll" id="treeScroll">
      <div class="tree-canvas" style="width:${W}px;height:${H}px">
        <svg width="${W}" height="${H}" aria-hidden="true">${edges}</svg>
        ${nodes}
      </div>
    </div>
    <p class="legend">Toca un nodo para ver el detalle · <span class="lg lg-a"></span> activa · <span class="lg lg-c"></span> dominada · <span class="lg lg-l"></span> bloqueada</p>
  </div>`;
}

/* ===================== Hoja de detalle ===================== */
const sheet = $('#sheet');
let sheetKey = null;

// Nodo del árbol visible o, si la meta está en otro pilar, uno suelto
function getNode(key) {
  if (treeIndex.has(key)) return treeIndex.get(key);
  const g = key.startsWith('g:') && goalById(key.slice(2));
  return g ? { key, kind: 'goal', goal: g } : null;
}

function openSheet(key) {
  const n = getNode(key);
  if (!n) return;
  if (n.kind === 'add') { openForm(null, { area: n.area.name }); return; }
  sheetKey = key;
  renderSheet();
  if (!sheet.open) sheet.showModal();
}

function renderSheet() {
  const n = getNode(sheetKey);
  if (!n) { sheet.close(); return; }
  const P = n.kind === 'pillar' ? n.pillar : pillarById((n.area || areaOf(n.goal.area) || {}).pillar);
  sheet.style.setProperty('--pc', P.color);
  sheet.innerHTML = `<div class="sheet-body">
    <div class="grabber"></div>
    ${n.kind === 'goal' ? sheetGoal(n.goal) : sheetGroup(n)}
    <button class="btn block" data-act="close-sheet" style="margin-top:14px">Cerrar</button>
  </div>`;
}

function goalRow(g) {
  const info = nodeInfo({ kind: 'goal', goal: g });
  return `<button class="goal-row is-${info.state}" data-act="node" data-key="g:${g.id}">
    <span class="gr-ico">${info.state === 'locked' ? '🔒' : info.state === 'complete' ? '★' : '●'}</span>
    <span class="gr-name">${esc(g.name)}${g.group ? `<small> · ${esc(g.group)}</small>` : ''}</span>
    ${bar(goalFraction(g))}<span class="gr-pct">${pct(goalFraction(g))}%</span>
  </button>`;
}

function sheetGroup(n) {
  if (n.kind === 'pillar') {
    const areas = state.areas.filter(a => a.pillar === n.pillar.id);
    return `<h2>${n.pillar.icon} ${n.pillar.name}</h2>
      <p class="muted small">${pct(n.info.f)}% del pilar completado</p>
      ${areas.map(a => {
        const gs = goalsInArea(a.name);
        return `<button class="goal-row" data-act="node" data-key="a:${esc(a.name)}">
          <span class="gr-ico">${areaIcon(a.name)}</span><span class="gr-name">${esc(a.name)}<small> · ${gs.length} meta${gs.length === 1 ? '' : 's'}</small></span>
          ${bar(avg(gs.map(goalFraction)))}<span class="gr-pct">${pct(avg(gs.map(goalFraction)))}%</span></button>`;
      }).join('')}`;
  }
  const title = n.kind === 'area' ? `${areaIcon(n.area.name)} ${esc(n.area.name)}` : `◆ ${esc(n.group)} <small class="muted">· ${esc(n.area.name)}</small>`;
  return `<h2>${title}</h2>
    <p class="muted small">${n.goals.length ? `${pct(n.info.f)}% · ${n.goals.filter(isComplete).length}/${n.goals.length} dominadas` : 'Aún no hay metas aquí.'}</p>
    ${n.goals.map(goalRow).join('')}
    <button class="btn primary block" style="margin-top:12px" data-act="add-here" data-area="${esc(n.area.name)}" data-group="${esc(n.group || '')}">+ Añadir meta${n.kind === 'group' ? ' a esta rama' : ''}</button>`;
}

function sheetGoal(g) {
  const pre = prereqOf(g);
  const locked = !isUnlocked(g);
  const complete = isComplete(g);
  const deps = dependentsOf(g);
  const chips = [
    `${areaIcon(g.area)} ${esc(g.area)}`, g.group && `◆ ${esc(g.group)}`,
    g.type === 'semanal' ? 'Semanal' : 'Acumulada', `1 casilla = 1 ${esc(unit(g.area, 1))}`
  ].filter(Boolean).map(c => `<span class="chip">${c}</span>`).join('');

  let body = '';
  if (locked) body += `<p class="lockmsg">🔒 Se desbloquea al dominar <a href="#" data-act="node" data-key="g:${pre.id}">${esc(pre.name)}</a>.</p>`;
  else if (complete) body += `<p class="donemsg">★ Dominada</p>`;

  if (hasTopics(g)) {
    body += `<h4>Temas</h4><ul class="topic-list">${g.topics.map((t, i) => {
      const n = t.mastered ? g.total : Math.min(entriesFor(g, t.id).length, g.total);
      const active = t === activeTopic(g) && !locked;
      const st = t.mastered ? 'complete' : active ? 'active' : 'locked';
      let extra = '';
      if (t.mastered) extra = `<span class="tag">✓ ${fmtDay(t.mastered)}</span>` +
        (canUnmasterTopic(g, i) ? ` <button class="btn ghost sm" data-act="unmaster" data-id="${g.id}" data-topic="${t.id}">Quitar dominado</button>` : '');
      else if (active && n >= g.total) extra = `<button class="btn mastery sm" data-act="master" data-id="${g.id}" data-topic="${t.id}">Marcar como dominado</button>`;
      return `<li class="is-${st}">
        <div class="node-head"><span class="tl-dot"></span><span class="node-name">${esc(t.name)}</span>${bar(n / g.total)}<span class="node-num">${n}/${g.total}</span></div>
        ${extra ? `<div class="tl-extra">${extra}</div>` : ''}
      </li>`;
    }).join('')}</ul>`;
  } else if (g.type === 'semanal') {
    const n = entriesFor(g).length;
    const h = weeklyHistory(g);
    body += `<h4>Esta semana</h4><div class="node-head">${bar(Math.min(n, g.total) / g.total, 'lg')}<span class="node-num">${n}/${g.total}</span></div>
      <h4>Historial</h4>${h.length ? `<div class="history">${h.map(w => `
        <span class="muted">Sem. ${fmtDay(w.week)}</span>${bar(Math.min(w.n, g.total) / g.total)}
        <span class="muted">${w.n}/${g.total}${w.n >= g.total ? ' ✓' : ''}</span>`).join('')}</div>`
      : `<p class="small muted">El historial aparecerá a partir del próximo lunes.</p>`}`;
  } else {
    const n = g.mastered ? g.total : Math.min(entriesFor(g).length, g.total);
    body += `<h4>Progreso</h4><div class="node-head">${bar(n / g.total, 'lg')}<span class="node-num">${n}/${g.total}</span></div>`;
    if (!complete && !locked && n >= g.total) body += `<button class="btn mastery" data-act="master-goal" data-id="${g.id}">Marcar como dominada</button>`;
    if (complete && dependentsUntouched(g)) body += `<button class="btn ghost sm" style="margin-top:8px" data-act="unmaster-goal" data-id="${g.id}">Quitar dominada</button>`;
  }

  if (pre && !locked) body += `<p class="small muted" style="margin-top:12px">Viene de: <a href="#" data-act="node" data-key="g:${pre.id}">${esc(pre.name)}</a></p>`;
  if (deps.length) body += `<h4>Desbloquea</h4><div class="row wrap">${deps.map(d =>
    `<a href="#" class="chip link" data-act="node" data-key="g:${d.id}">${isUnlocked(d) ? '' : '🔒 '}${esc(d.name)}</a>`).join('')}</div>`;

  return `<h2>${esc(g.name)}</h2><div class="row wrap">${chips}</div>${body}
    <div class="row" style="margin-top:14px"><button class="btn" style="flex:1" data-act="edit" data-id="${g.id}">Editar meta</button></div>`;
}

/* ===================== Pantalla: Metas ===================== */
function renderMetas() {
  $('#subtitle').textContent = 'Crear, editar y borrar';
  const list = PILLARS.map(P => {
    const areas = state.areas.filter(a => a.pillar === P.id && goalsInArea(a.name).length);
    if (!areas.length) return '';
    return `<h3 class="pillar-title" style="--pc:${P.color}">${P.icon} ${P.name}</h3>` + areas.map(a => `
      <div class="area-title" style="--c:${areaColor(a.name)}"><span class="dot"></span>${areaIcon(a.name)} ${esc(a.name)}</div>
      ${goalsInArea(a.name).map(g => {
        const pre = prereqOf(g);
        const desc = [g.type === 'semanal' ? 'Semanal' : 'Acumulada',
          `${g.total} ${esc(unit(g.area, g.total))}${hasTopics(g) ? ` por tema · ${g.topics.length} temas` : ''}`,
          g.group && `rama ${esc(g.group)}`, pre && `requiere ${esc(pre.name)}`].filter(Boolean).join(' · ');
        return `<section class="card">
          <div class="row between">
            <div style="min-width:0"><h3>${esc(g.name)}</h3><div class="small muted">${desc}</div></div>
            <div class="row" style="flex:none">
              <button class="btn sm" data-act="edit" data-id="${g.id}">Editar</button>
              <button class="btn danger sm" data-act="delete" data-id="${g.id}">Borrar</button>
            </div>
          </div>
        </section>`;
      }).join('')}`).join('');
  }).join('');

  const areasHtml = PILLARS.map(P => `
    <div class="small muted" style="margin:8px 0 4px">${P.icon} ${P.name}</div>
    <div class="row wrap">${state.areas.filter(a => a.pillar === P.id).map(a => `
      <span class="tag area-tag"><span class="dot" style="--c:${areaColor(a.name)}"></span>${esc(a.name)}
        ${AREAS_INICIALES.some(x => x.name === a.name) || goalsInArea(a.name).length ? '' :
          `<button class="btn danger sm" style="padding:0 2px" data-act="del-area" data-area="${esc(a.name)}" aria-label="Borrar área">×</button>`}
      </span>`).join('')}</div>`).join('');

  return `
    <button class="btn primary block" data-act="new" style="margin-top:8px">+ Nueva meta</button>
    ${list || '<p class="empty muted">No hay metas.</p>'}
    <div class="area-title"><span class="dot" style="--c:var(--muted)"></span>Áreas</div>
    <section class="card">
      ${areasHtml}
      <form id="areaForm" class="row" style="margin-top:12px">
        <input name="areaName" placeholder="Nueva área" maxlength="30" style="flex:1;min-width:0" autocomplete="off">
        <select name="areaPillar">${PILLARS.map(p => `<option value="${p.id}">${p.name}</option>`).join('')}</select>
        <button class="btn sm" type="submit">Añadir</button>
      </form>
    </section>
    <div class="area-title"><span class="dot" style="--c:var(--muted)"></span>Copia de seguridad</div>
    <section class="card">
      <p class="small muted" style="margin-top:0">Tus datos solo viven en este iPhone. Exporta una copia de vez en cuando.</p>
      <div class="row">
        <button class="btn" data-act="export" style="flex:1">Exportar copia</button>
        <button class="btn" data-act="import" style="flex:1">Importar copia</button>
      </div>
    </section>
    <p class="small muted center">${state.log.length} casillas marcadas en total</p>`;
}

/* ===================== Formulario de meta ===================== */
let editingId = null;
const form = $('#goalForm');
const dlg = $('#dlg');

function fillAreaSelect(selected) {
  form.area.innerHTML = PILLARS.map(P => `<optgroup label="${P.name}">${state.areas.filter(a => a.pillar === P.id)
    .map(a => `<option ${a.name === selected ? 'selected' : ''}>${esc(a.name)}</option>`).join('')}</optgroup>`).join('');
}

function fillGroupList() {
  const groups = [...new Set(goalsInArea(form.area.value).map(g => g.group).filter(Boolean))];
  $('#groupList').innerHTML = groups.map(g => `<option value="${esc(g)}">`).join('');
}

/** Opciones de prerrequisito: metas acumuladas que no creen un ciclo. */
function fillRequiresSelect(selectedId) {
  const banned = new Set();
  if (editingId) {
    banned.add(editingId);
    const stack = [editingId];
    while (stack.length) {
      const x = stack.pop();
      for (const g of state.goals) if (g.requires === x && !banned.has(g.id)) { banned.add(g.id); stack.push(g.id); }
    }
  }
  const opts = state.goals.filter(g => g.type === 'acumulada' && !banned.has(g.id));
  form.requires.innerHTML = `<option value="">— Ninguna (disponible desde ya) —</option>` +
    opts.map(g => `<option value="${g.id}" ${g.id === selectedId ? 'selected' : ''}>${esc(g.name)} (${esc(g.area)})</option>`).join('');
}

function refreshFormHints() {
  const acc = form.type.value === 'acumulada';
  $('#topicsWrap').style.display = acc ? '' : 'none';
  const withTopics = acc && form.topics.value.trim().length > 0;
  $('#totalLabel').textContent = form.type.value === 'semanal' ? 'Casillas por semana'
    : withTopics ? 'Casillas por tema' : 'Total de casillas';
  $('#unitHint').textContent = `1 casilla = 1 ${unit(form.area.value, 1)}.` +
    (form.type.value === 'semanal' ? ' Se reinicia cada lunes y se guarda el historial.' : ' Se acumula; al llenarla la marcas como dominada.');
}

function openForm(g = null, preset = {}) {
  editingId = g ? g.id : null;
  if (sheet.open) sheet.close();
  $('#dlgTitle').textContent = g ? 'Editar meta' : 'Nueva meta';
  fillAreaSelect(g ? g.area : preset.area || orderedAreas()[0].name);
  form.name.value = g ? g.name : '';
  form.group.value = g ? g.group : preset.group || '';
  form.type.value = g ? g.type : (TIPO_POR_AREA[form.area.value] || 'acumulada');
  form.total.value = g ? g.total : (form.type.value === 'semanal' ? 4 : 10);
  form.topics.value = g && g.topics ? g.topics.map(t => t.name).join('\n') : '';
  fillGroupList();
  fillRequiresSelect(g ? g.requires : preset.requires || null);
  refreshFormHints();
  dlg.showModal();
}

form.area.addEventListener('change', () => {
  if (!editingId && TIPO_POR_AREA[form.area.value]) {
    form.type.value = TIPO_POR_AREA[form.area.value];
    form.total.value = form.type.value === 'semanal' ? 4 : 10;
  }
  fillGroupList();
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
  if (!name) return;
  const total = Math.max(1, Math.min(200, parseInt(form.total.value, 10) || 1));
  const type = form.type.value;
  const group = form.group.value.trim();
  const requires = form.requires.value || null;
  const names = type === 'acumulada'
    ? [...new Set(form.topics.value.split('\n').map(s => s.trim()).filter(Boolean))] : [];

  const existing = editingId ? goalById(editingId) : null;
  // Conserva id y estado "dominado" de los temas que mantienen su nombre
  const oldTopics = existing?.topics || [];
  const topics = names.map(n => oldTopics.find(t => t.name === n) || { id: uid(), name: n, mastered: null });
  const fields = { name, area: form.area.value, group, requires, type, total, topics };

  if (existing) {
    Object.assign(existing, fields);
    // Una meta semanal no se puede completar: lo que dependía de ella queda libre
    if (type === 'semanal') dependentsOf(existing).forEach(d => { d.requires = null; });
    toast('Meta actualizada');
  } else {
    state.goals.push({ id: uid(), mastered: null, ...fields });
    toast(requires ? 'Meta creada (bloqueada hasta dominar la anterior)' : 'Meta creada');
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
    state = migrate(data); save(); render(); toast('Copia importada');
  } catch (err) {
    alert('No se pudo importar: ' + err.message);
  }
});

/* ===================== Navegación y acciones ===================== */
let tab = 'hoy';
const TITLES = { hoy: 'Hoy', progreso: 'Progreso', metas: 'Metas' };
const RENDER = { hoy: renderHoy, progreso: renderProgreso, metas: renderMetas };

function render() {
  $('#title').textContent = TITLES[tab];
  $('#view').innerHTML = RENDER[tab]();
  document.querySelectorAll('.tabbar button').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
  if (tab === 'progreso') {
    const sc = $('#treeScroll');
    if (sc) sc.scrollLeft = (sc.scrollWidth - sc.clientWidth) / 2;
  }
  if (sheet.open) renderSheet();
}

function goTab(t) {
  if (t === 'progreso' && tab !== 'progreso') progAnim = 'intro';
  tab = t; render(); window.scrollTo(0, 0);
}

document.querySelector('.tabbar').addEventListener('click', e => {
  const b = e.target.closest('button[data-tab]');
  if (b) goTab(b.dataset.tab);
});

function handleAction(e) {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  if (el.tagName === 'A') e.preventDefault();
  const g = el.dataset.id ? goalById(el.dataset.id) : null;
  switch (el.dataset.act) {
    case 'mark': mark(g); buzz(); break;
    case 'unmark': unmark(g); buzz(); toast('Casilla desmarcada'); break;
    case 'master': {
      const t = g.topics.find(x => x.id === el.dataset.topic);
      t.mastered = dayKey(); save();
      const next = activeTopic(g);
      if (next) toast(`¡${t.name} dominado! Desbloqueado: ${next.name}`); else unlockToast(g);
      break;
    }
    case 'unmaster': {
      const t = g.topics.find(x => x.id === el.dataset.topic);
      t.mastered = null; save(); toast('El tema vuelve a estar activo'); break;
    }
    case 'master-goal': g.mastered = dayKey(); save(); unlockToast(g); break;
    case 'unmaster-goal': g.mastered = null; save(); toast('La meta vuelve a estar activa'); break;
    case 'pillar':
      if (pillarSel !== el.dataset.p) progAnim = 'branch';
      pillarSel = el.dataset.p; localStorage.setItem('metas.pilar', pillarSel); buzz(); break;
    case 'node': openSheet(el.dataset.key); return;
    case 'close-sheet': sheet.close(); return;
    case 'add-here': openForm(null, { area: el.dataset.area, group: el.dataset.group }); return;
    case 'go-metas': goTab('metas'); return;
    case 'go-progreso': goTab('progreso'); return;
    case 'new': openForm(); return;
    case 'edit': openForm(g); return;
    case 'delete': {
      if (!confirm(`¿Borrar «${g.name}» y todas sus casillas marcadas?`)) return;
      // Lo que dependía de esta meta pasa a depender de su prerrequisito
      dependentsOf(g).forEach(d => { d.requires = g.requires; });
      state.goals = state.goals.filter(x => x.id !== g.id);
      state.log = state.log.filter(x => x.g !== g.id);
      save(); toast('Meta borrada'); break;
    }
    case 'del-area': state.areas = state.areas.filter(a => a.name !== el.dataset.area); save(); break;
    case 'export': exportData(); return;
    case 'import': $('#importFile').click(); return;
    default: return;
  }
  render();
}

$('#view').addEventListener('click', handleAction);
sheet.addEventListener('click', e => {
  if (e.target === sheet) { sheet.close(); return; }   // toque fuera de la hoja
  handleAction(e);
});

$('#view').addEventListener('submit', e => {
  if (e.target.id !== 'areaForm') return;
  e.preventDefault();
  const name = e.target.areaName.value.trim();
  if (!name) return;
  if (state.areas.some(a => a.name.toLowerCase() === name.toLowerCase())) { toast('Esa área ya existe'); return; }
  state.areas.push({ name, pillar: e.target.areaPillar.value });
  save(); render(); toast('Área añadida');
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
