'use strict';

/* ===================== Configuración ===================== */
const STORAGE_KEY = 'metas.v1';
const DATA_VERSION = 3;

// Los tres pilares del árbol
const PILLARS = [
  // Paleta inspirada en el bosque de bambú de Arashiyama
  { id: 'conocimiento', name: 'Conocimiento', icon: '🧠', color: '#6cc4a1' },  // jade
  { id: 'cuerpo',       name: 'Cuerpo',       icon: '💪', color: '#a9cf5b' },  // bambú
  { id: 'social',       name: 'Social',       icon: '🫂', color: '#e3d77e' }   // hoja al sol
];
const AREAS_INICIALES = [
  { name: 'Aprendizaje',  pillar: 'conocimiento', groups: ['Universidad'] },
  { name: 'Lectura',      pillar: 'conocimiento' },
  { name: 'Ejercicio',    pillar: 'cuerpo' },
  { name: 'Alimentación', pillar: 'cuerpo' },
  { name: 'Familia',      pillar: 'social' },
  { name: 'Amigos',       pillar: 'social' },
  { name: 'Novia',        pillar: 'social' }
];
const AREA_ICON = {
  'Aprendizaje': '💡', 'Lectura': '📚', 'Ejercicio': '🏋️', 'Alimentación': '🥗',
  'Familia': '🏠', 'Amigos': '🤝', 'Novia': '❤️'
};
// Qué vale una casilla según el área
const UNIDAD = {
  'Aprendizaje': ['bloque de 50 min', 'bloques de 50 min'],
  'Ejercicio': ['sesión', 'sesiones'],
  'Lectura': ['capítulo', 'capítulos']
};
// Tipo por defecto al elegir un área en el formulario
const TIPO_POR_AREA = { 'Aprendizaje': 'acumulada', 'Lectura': 'acumulada', 'Ejercicio': 'semanal' };

// Metas que se crean en Ejercicio: [nombre, sesiones por semana]
const EJERCICIO_INICIAL = [['Correr', 3], ['Gimnasio', 4]];
const newWeeklyGoal = ([name, total]) => ({
  id: uid(), name, area: 'Ejercicio', group: '', requires: null, mastered: null, type: 'semanal', total, topics: []
});

const uid = () => Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);

/* ===================== Datos ===================== */
function seed() {
  return {
    version: DATA_VERSION,
    areas: AREAS_INICIALES.map(a => ({ ...a, groups: [...(a.groups || [])] })),
    goals: EJERCICIO_INICIAL.map(newWeeklyGoal),
    // Registro de marcas: { id, g: metaId, t: temaId|null, d: 'AAAA-MM-DD', ts }
    log: [],
    // Sueños: { id, name, pillar, date, note, steps: [{ id, text, done }], achieved, created }
    dreams: []
  };
}

const isValid = d => d && Array.isArray(d.areas) && Array.isArray(d.goals) && Array.isArray(d.log);

/** Actualiza datos antiguos (v1: áreas como texto) al formato actual sin perder marcas. */
function migrate(d) {
  const defaultPillar = Object.fromEntries(AREAS_INICIALES.map(a => [a.name, a.pillar]));
  const version = d.version || 1;
  d.areas = d.areas.map(a => typeof a === 'string' ? { name: a, pillar: defaultPillar[a] || 'conocimiento' } : a)
    .filter(a => a && a.name && PILLARS.some(p => p.id === a.pillar));
  if (version < 3) {
    // v3: Estudio pasa a llamarse Aprendizaje
    const est = d.areas.find(a => a.name === 'Estudio');
    if (est && !d.areas.some(a => a.name === 'Aprendizaje')) {
      est.name = 'Aprendizaje';
      d.goals.forEach(g => { if (g.area === 'Estudio') g.area = 'Aprendizaje'; });
    }
  }
  if (version < 3) {
    // Añade las áreas que falten (Aprendizaje, Lectura, Amigos...) junto a las de su pilar
    AREAS_INICIALES.forEach((a, i) => {
      if (d.areas.some(x => x.name === a.name)) return;
      // Se coloca justo después del área inicial anterior de su mismo pilar
      const prev = AREAS_INICIALES.slice(0, i).filter(x => x.pillar === a.pillar).map(x => x.name);
      const idx = d.areas.map(x => prev.includes(x.name)).lastIndexOf(true);
      const firstOfPillar = d.areas.findIndex(x => x.pillar === a.pillar);
      const at = idx >= 0 ? idx + 1 : firstOfPillar >= 0 ? firstOfPillar : d.areas.length;
      d.areas.splice(at, 0, { ...a, groups: [...(a.groups || [])] });
    });
  }
  for (const a of d.areas) a.groups = Array.isArray(a.groups) ? a.groups : [];
  if (version < 3) {
    // v3: rama Universidad, se quita Cálculo y se añaden Correr y Gimnasio
    const apr = d.areas.find(a => a.name === 'Aprendizaje');
    if (apr && !apr.groups.includes('Universidad')) apr.groups.unshift('Universidad');
    for (const c of d.goals.filter(g => g.area === 'Aprendizaje' && g.name.trim().toLowerCase() === 'cálculo')) {
      d.goals.forEach(g => { if (g.requires === c.id) g.requires = c.requires || null; });
      d.goals = d.goals.filter(g => g.id !== c.id);
      d.log = d.log.filter(e => e.g !== c.id);
    }
    for (const item of EJERCICIO_INICIAL) {
      if (!d.goals.some(g => g.name.trim().toLowerCase() === item[0].toLowerCase())) d.goals.push(newWeeklyGoal(item));
    }
  }
  for (const g of d.goals) {
    g.group = g.group || '';
    g.requires = g.requires || null;
    g.mastered = g.mastered || null;
    g.topics = Array.isArray(g.topics) ? g.topics : [];
    if (!d.areas.some(a => a.name === g.area)) d.areas.push({ name: g.area, pillar: defaultPillar[g.area] || 'conocimiento', groups: [] });
  }
  d.dreams = Array.isArray(d.dreams) ? d.dreams : [];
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

/* ===================== Tema ===================== */
function setTheme(t) {
  localStorage.setItem('metas.tema', t);
  document.documentElement.dataset.theme = t;
  // La barra de estado del iPhone toma el color de fondo del tema
  requestAnimationFrame(() => {
    const bg = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
    document.querySelector('meta[name="theme-color"]').setAttribute('content', bg);
  });
}
setTheme(localStorage.getItem('metas.tema') || 'auto');
matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', () => setTheme(localStorage.getItem('metas.tema') || 'auto'));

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
// Fuera del árbol, cada área usa el color de su pilar en la paleta del tema
const areaColor = name => `var(--c-${areaOf(name)?.pillar || 'conocimiento'})`;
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
/** Ramas del área: las guardadas y las que usan sus metas, sin repetir. */
const groupsOfArea = name => [...new Set([...(areaOf(name)?.groups || []), ...goalsInArea(name).map(g => g.group).filter(Boolean)])];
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

/* ===================== Nivel: 1 punto por cada cosa completada en el árbol ===================== */
// Puntos para alcanzar el nivel n: n² + 1  →  nivel 1 = 2, nivel 2 = 5, nivel 3 = 10, nivel 4 = 17…
const levelThreshold = n => (n <= 0 ? 0 : n * n + 1);

/** ¿Estaba hecho en la fecha upTo? (las marcas guardan 'AAAA-MM-DD'; sin upTo cuenta el estado actual). */
const doneBy = (v, upTo) => !!v && (!upTo || typeof v !== 'string' || v <= upTo);

/** Puntos ganados hasta hoy, o hasta la fecha upTo para reconstruir el historial. */
function pointsBreakdown(upTo) {
  let temas = 0, metas = 0, semanas = 0;
  const weekCount = {};                       // semanas cumplidas de metas semanales
  for (const e of state.log) {
    if (upTo && e.d > upTo) continue;
    const k = e.g + '|' + weekKey(parseDay(e.d));
    weekCount[k] = (weekCount[k] || 0) + 1;
  }
  for (const g of state.goals) {
    if (g.type === 'semanal') {
      for (const [k, n] of Object.entries(weekCount)) if (k.startsWith(g.id + '|') && n >= g.total) semanas++;
      continue;
    }
    if (hasTopics(g)) {
      const done = g.topics.filter(t => doneBy(t.mastered, upTo)).length;
      temas += done;
      if (done === g.topics.length) metas++;
    } else if (doneBy(g.mastered, upTo)) metas++;
  }
  const suenos = state.dreams.filter(d => doneBy(d.achieved, upTo)).length;
  return { temas, metas, semanas, suenos, total: temas + metas + semanas + suenos };
}

function levelInfo(pts = pointsBreakdown().total) {
  const level = pts < 2 ? 0 : Math.floor(Math.sqrt(pts - 1));
  const cur = levelThreshold(level), next = levelThreshold(level + 1);
  return { pts, level, cur, next, f: (pts - cur) / (next - cur), left: next - pts };
}

function levelCard(cls = '') {
  const L = levelInfo();
  return `<button class="level ${cls}" data-act="level-info" aria-label="Nivel ${L.level}, ${L.pts} puntos">
    <span class="lv-badge"><small>Nivel</small><b>${L.level}</b></span>
    <span class="lv-body">
      <span class="lv-top"><b>${L.level ? `Nivel ${L.level}` : 'Brote'}${cls.includes('forest') ? ` <em class="lv-fire">🔥 ${streaks().cur}</em>` : ''}</b><span>${L.pts} / ${L.next} pts</span></span>
      <span class="lv-bar"><i style="width:${(L.f * 100).toFixed(1)}%"></i></span>
      <span class="lv-sub">${L.left === 1 ? 'Falta 1 punto' : `Faltan ${L.left} puntos`} para el nivel ${L.level + 1}</span>
    </span>
  </button>`;
}

/* ----- Racha diaria ----- */
const STREAK_MILESTONES = [3, 7, 14, 21, 30, 50, 75, 100, 150, 200, 365];
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

function streakCard() {
  const st = streaks(), today = dayKey();
  const marked = new Set(state.log.map(e => e.d));
  const doneToday = marked.has(today);
  const wk = weekKey();
  const strip = DOW.map((l, i) => {
    const d = addDays(wk, i);
    const cls = [marked.has(d) && 'on', d === today && 'today', d > today && 'future'].filter(Boolean).join(' ');
    return `<span class="sd ${cls}" title="${esc(longDay(d))}"><i>${marked.has(d) ? '🔥' : ''}</i><small>${l}</small></span>`;
  }).join('');
  const next = STREAK_MILESTONES.find(m => m > st.cur);
  const msg = !st.cur ? 'Marca una casilla hoy para encender tu racha.'
    : doneToday ? `¡Hoy ya cuenta!${next ? ` Próxima meta: ${plural(next, 'día')}.` : ''}`
    : 'Marca algo hoy para no perder tu racha.';
  return `<section class="streak ${doneToday ? 'lit' : st.cur ? 'risk' : ''}">
    <div class="st-head">
      <span class="st-flame" aria-hidden="true">🔥</span>
      <span class="st-num"><b>${st.cur}</b><small>${st.cur === 1 ? 'día seguido' : 'días seguidos'}</small></span>
      <span class="st-best"><small>Mejor</small><b>${st.best}</b></span>
    </div>
    <div class="st-week">${strip}</div>
    <p class="st-msg">${msg}</p>
  </section>`;
}

/* ----- Recordatorio de copia de seguridad ----- */
const daysSince = k => Math.round((parseDay(dayKey()) - parseDay(k)) / 864e5);
function backupBanner() {
  if (state.log.length < 10) return '';
  const last = localStorage.getItem('metas.lastExport');
  const snooze = localStorage.getItem('metas.backupSnooze');
  if (snooze && daysSince(snooze) < 7) return '';
  if (last && daysSince(last) < 14) return '';
  return `<div class="backup-banner">
    <span>💾 ${last ? `Tu última copia fue hace ${plural(daysSince(last), 'día')}.` : 'Aún no has guardado una copia de tu progreso.'}</span>
    <button class="btn sm primary" data-act="export">Guardar copia</button>
    <button class="btn sm" data-act="backup-later" aria-label="Recordar más tarde">Luego</button>
  </div>`;
}

function sheetLevel() {
  const L = levelInfo(), B = pointsBreakdown();
  const rows = [['📘', 'Temas dominados', B.temas], ['★', 'Metas acumuladas dominadas', B.metas],
    ['📅', 'Semanas cumplidas', B.semanas], ['✦', 'Sueños logrados', B.suenos]];
  const ladder = Array.from({ length: 5 }, (_, i) => L.level + i - 1).filter(n => n >= 1);
  return `<h2>Nivel ${L.level}</h2>
    <p class="muted small" style="margin:0 0 10px">${L.pts} punto${L.pts === 1 ? '' : 's'} · ${L.left === 1 ? 'falta 1' : `faltan ${L.left}`} para el nivel ${L.level + 1}</p>
    <div class="node-head">${bar(L.f, 'lg')}<span class="node-num">${pct(L.f)}%</span></div>
    <h4>Cómo ganas puntos</h4>
    ${rows.map(([i, t, n]) => `<div class="goal-row" style="cursor:default"><span class="gr-ico">${i}</span><span class="gr-name">${t}</span><b>+${n}</b></div>`).join('')}
    <p class="small muted">Cada cosa que completas en el árbol suma 1 punto. Si desmarcas algo, el punto se descuenta.</p>
    <h4>Niveles</h4>
    <div class="row wrap">${ladder.map(n => `<span class="chip ${n === L.level ? 'cur' : ''}">Nivel ${n}: ${levelThreshold(n)} pts</span>`).join('')}</div>`;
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
  return backupBanner() + levelCard() + streakCard() + (html || `<div class="empty muted">No hay metas activas ahora mismo.</div>`) +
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
    const goals = goalsInArea(area.name);
    aNode.goals = goals;
    // Ramas: las guardadas en el área (aunque estén vacías) y las que usan sus metas
    const groups = {};
    for (const name of groupsOfArea(area.name)) {
      groups[name] = { key: `r:${area.name}:${name}`, kind: 'group', area, group: name, children: [], goals: [] };
      aNode.children.push(groups[name]);
    }
    for (const g of goals) {
      let parent = aNode;
      if (g.group) { parent = groups[g.group]; parent.goals.push(g); }
      const gn = { key: 'g:' + g.id, kind: 'goal', goal: g, children: [], fallback: parent };
      goalNodes.set(g.id, gn); order.push(gn);
    }
    for (const gr of Object.values(groups)) {
      if (!gr.goals.length) gr.children.push({ key: `add:${area.name}:${gr.group}`, kind: 'add', area, group: gr.group, children: [] });
    }
    if (!aNode.children.length && !goals.length) aNode.children.push({ key: 'add:' + area.name, kind: 'add', area, children: [] });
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
      : { state: st, f, icon: '◆', label: n.group, sub: goals.length ? `${goals.filter(isComplete).length}/${goals.length}` : 'vacía' };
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
// Generador pseudoaleatorio con semilla: el árbol se dibuja siempre igual
function rng(seed) {
  return () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const f1 = n => n.toFixed(1);

/** Rama orgánica: forma rellena que sigue una curva Bézier y se afina de w0 a w1. */
function limb(p, w0, w1, n = 20) {
  const L = [], R = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, u = 1 - t;
    const x = u*u*u*p[0][0] + 3*u*u*t*p[1][0] + 3*u*t*t*p[2][0] + t*t*t*p[3][0];
    const y = u*u*u*p[0][1] + 3*u*u*t*p[1][1] + 3*u*t*t*p[2][1] + t*t*t*p[3][1];
    const dx = 3*u*u*(p[1][0]-p[0][0]) + 6*u*t*(p[2][0]-p[1][0]) + 3*t*t*(p[3][0]-p[2][0]);
    const dy = 3*u*u*(p[1][1]-p[0][1]) + 6*u*t*(p[2][1]-p[1][1]) + 3*t*t*(p[3][1]-p[2][1]);
    const len = Math.hypot(dx, dy) || 1;
    const w = (w0 + (w1 - w0) * Math.pow(t, .8)) / 2;
    L.push([x - dy / len * w, y + dx / len * w]); R.push([x + dy / len * w, y - dx / len * w]);
  }
  const pts = [...L, ...R.reverse()];
  return 'M' + pts.map(q => f1(q[0]) + ',' + f1(q[1])).join(' L') + 'Z';
}
const curve = p => `M${p[0]} C${p[1]} ${p[2]} ${p[3]}`;

// Geometría del árbol (viewBox 360 × 300)
const TRUNK = [[180, 292], [171, 248], [190, 212], [180, 176]];
const ROOTS = [
  [[176, 284], [160, 290], [138, 292], [112, 298]], [[184, 284], [202, 290], [226, 292], [252, 298]],
  [[178, 286], [170, 294], [158, 298], [148, 300]], [[183, 286], [192, 294], [204, 298], [216, 300]]
];
const CANOPY = {
  conocimiento: { x: 76,  y: 112, rx: 60, ry: 44, seed: 11,
    limb: [[177, 186], [156, 166], [116, 158], [84, 128]],
    twigs: [[[128, 160], [112, 150], [92, 150], [62, 140]], [[104, 144], [100, 128], [92, 112], [86, 98]]] },
  cuerpo:       { x: 180, y: 70,  rx: 66, ry: 50, seed: 23,
    limb: [[180, 182], [175, 146], [186, 118], [180, 86]],
    twigs: [[[181, 128], [196, 114], [206, 98], [218, 80]], [[179, 112], [166, 100], [156, 86], [146, 70]]] },
  social:       { x: 284, y: 112, rx: 60, ry: 44, seed: 37,
    limb: [[183, 186], [204, 166], [244, 158], [276, 128]],
    twigs: [[[232, 160], [248, 150], [268, 150], [298, 140]], [[256, 144], [260, 128], [268, 112], [274, 98]]] }
};
const LEAF_GREENS = ['#123222', '#1a4029', '#245433', '#2f6b3a', '#3f7f40', '#5a9a48', '#7fb257', '#a9cf5b'];

/** Follaje: muchas hojas pequeñas; una parte se enciende según el progreso. */
function foliage(c, f) {
  const r = rng(c.seed);
  const leaves = [];
  for (let i = 0; i < 150; i++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r()) * .92;
    // Contorno irregular: la copa es más ancha arriba y tiene lóbulos
    const lobe = 1 + .12 * Math.sin(a * 3 + c.seed) + .08 * Math.sin(a * 5);
    const x = c.x + Math.cos(a) * c.rx * d * lobe;
    const y = c.y + Math.sin(a) * c.ry * d * lobe * (Math.sin(a) > 0 ? .8 : 1);
    const depth = r();
    leaves.push({ x, y, rot: (a * 180 / Math.PI) + 90 + (r() - .5) * 70, sc: .85 + r() * .75, depth, rank: r(), tw: r() });
  }
  leaves.sort((p, q) => p.depth - q.depth);       // del fondo hacia delante
  return leaves.map(l => {
    const lit = l.rank < f;
    const shade = LEAF_GREENS[Math.min(7, Math.floor(l.depth * 6 + (lit ? 2 : 0)))];
    return `<use href="#leaf" class="${lit ? 'lit' : ''}" style="${lit ? `--tw:${f1(l.tw * 5)}s` : ''}"
      transform="translate(${f1(l.x)} ${f1(l.y)}) rotate(${f1(l.rot)}) scale(${l.sc.toFixed(2)})"
      fill="${lit ? 'var(--pc)' : shade}" fill-opacity="${lit ? .9 : (.55 + l.depth * .45).toFixed(2)}"/>`;
  }).join('');
}

/** Frutos dorados: uno por cada sueño logrado del pilar (hasta 14 visibles). */
const nDreams = pid => state.dreams.filter(d => d.achieved && d.pillar === pid).length;
function fruits(c, pid) {
  const n = Math.min(14, nDreams(pid));
  if (!n) return '';
  const r = rng(c.seed * 7 + 3);
  let out = '';
  for (let i = 0; i < n; i++) {
    const a = r() * Math.PI * 2, d = .25 + Math.sqrt(r()) * .55;
    const x = c.x + Math.cos(a) * c.rx * d, y = c.y + Math.sin(a) * c.ry * d * .9;
    out += `<g class="fruit" style="--fd:${f1(i * .12)}s"><circle cx="${f1(x)}" cy="${f1(y)}" r="4.6" fill="url(#fruit)"/>
      <circle cx="${f1(x - 1.4)}" cy="${f1(y - 1.5)}" r="1.3" fill="#fff8dc" opacity=".85"/></g>`;
  }
  return out;
}

function lifeTree(sel) {
  const limbs = PILLARS.map(p => {
    const c = CANOPY[p.id];
    return `<path d="${limb(c.limb, 13, 3)}" class="wood"/>
      ${c.twigs.map(t => `<path d="${limb(t, 4, .6, 12)}" class="wood"/>`).join('')}
      <path d="${curve(c.limb)}" pathLength="1" class="sap ${p.id === sel ? 'sel' : ''}" style="--pc:${p.color}"/>`;
  }).join('');

  const canopies = PILLARS.map((p, i) => {
    const c = CANOPY[p.id];
    const f = avg(goalsInPillar(p.id).map(goalFraction));
    const ly = c.y + c.ry * .85 + 16;
    return `<g class="canopy ${p.id === sel ? 'sel' : ''}" data-act="pillar" data-p="${p.id}" style="--pc:${p.color};--i:${i}" role="button" aria-label="${p.name} ${pct(f)}%">
      <ellipse cx="${c.x}" cy="${c.y + 4}" rx="${c.rx * .95}" ry="${c.ry * .85}" class="shade" filter="url(#soft)"/>
      <g class="leaves">${foliage(c, f)}${fruits(c, p.id)}</g>
      <ellipse cx="${c.x}" cy="${c.y}" rx="20" ry="18" class="halo" filter="url(#soft)"/>
      <text x="${c.x}" y="${c.y + 8}" class="emoji">${p.icon}</text>
      <text x="${c.x}" y="${ly}" class="cname">${p.name}</text>
      <text x="${c.x}" y="${ly + 14}" class="cpct">${pct(f)}%${nDreams(p.id) ? ` · ${nDreams(p.id)} ✦` : ''}</text>
    </g>`;
  }).join('');

  return `<svg class="life" viewBox="0 0 360 304" role="group" aria-label="Árbol de la vida">
    <defs>
      <linearGradient id="bark" x1="0" x2="1">
        <stop offset="0" stop-color="#2e2219"/><stop offset=".45" stop-color="#6b5340"/><stop offset=".7" stop-color="#57432f"/><stop offset="1" stop-color="#2a1f16"/>
      </linearGradient>
      <radialGradient id="mist"><stop offset="0" stop-color="#d6e6a3" stop-opacity=".28"/><stop offset="1" stop-color="#d6e6a3" stop-opacity="0"/></radialGradient>
      <linearGradient id="moss" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3f7f40"/><stop offset="1" stop-color="#123222" stop-opacity="0"/></linearGradient>
      <filter id="soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="7"/></filter>
      <path id="leaf" d="M0,0 C4.5,-3 4.5,-9 0,-13 C-4.5,-9 -4.5,-3 0,0Z"/>
      <radialGradient id="fruit" cx=".35" cy=".35"><stop offset="0" stop-color="#ffe9a3"/><stop offset=".6" stop-color="#f0c75e"/><stop offset="1" stop-color="#b9861f"/></radialGradient>
    </defs>
    <ellipse cx="180" cy="140" rx="175" ry="135" fill="url(#mist)"/>
    <path class="ground" fill="url(#moss)" d="M6,300 C60,280 120,282 180,284 C240,282 300,280 354,300 Z"/>
    <g class="roots">${ROOTS.map(rt => `<path d="${limb(rt, 9, .8, 14)}" class="wood"/>`).join('')}</g>
    <path class="trunk" fill="url(#bark)" d="${limb(TRUNK, 30, 15, 24)}"/>
    <path class="bark-line" d="M176,282 C171,250 186,220 178,190"/><path class="bark-line" d="M186,276 C182,250 192,226 184,200"/>
    <g class="limbs">${limbs}</g>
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
    ${levelCard('forest')}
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
  if (n.kind === 'add') { openForm(null, { area: n.area.name, group: n.group || '' }); return; }
  sheetKey = key;
  renderSheet();
  if (!sheet.open) sheet.showModal();
}

function renderSheet() {
  if (sheetKey === 'level') {
    sheet.style.setProperty('--pc', 'var(--accent)');
    sheet.innerHTML = `<div class="sheet-body"><div class="grabber"></div>${sheetLevel()}
      <button class="btn block" data-act="close-sheet" style="margin-top:14px">Cerrar</button></div>`;
    return;
  }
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
    ${n.kind === 'area' && groupsOfArea(n.area.name).length ? `<p class="small muted" style="margin:0 0 4px">Ramas: ${groupsOfArea(n.area.name).map(esc).join(', ')}</p>` : ''}
    ${n.goals.map(goalRow).join('')}
    <button class="btn primary block" style="margin-top:12px" data-act="add-here" data-area="${esc(n.area.name)}" data-group="${esc(n.group || '')}">+ Añadir meta${n.kind === 'group' ? ' a esta rama' : ''}</button>
    ${n.kind === 'area' ? `<button class="btn block" style="margin-top:8px" data-act="new-group" data-area="${esc(n.area.name)}">+ Nueva rama</button>` : ''}
    ${n.kind === 'group' && !n.goals.length ? `<button class="btn danger block" style="margin-top:8px" data-act="del-group" data-area="${esc(n.area.name)}" data-group="${esc(n.group)}">Eliminar rama</button>` : ''}`;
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
  $('#subtitle').textContent = metasSeg === 'suenos' ? 'Cosas que quiero lograr' : 'Hábitos: crear, editar y borrar';
  const seg = `<div class="seg">
      <button class="${metasSeg === 'habitos' ? 'sel' : ''}" data-act="metas-seg" data-seg="habitos">Hábitos</button>
      <button class="${metasSeg === 'suenos' ? 'sel' : ''}" data-act="metas-seg" data-seg="suenos">Sueños ✦</button>
    </div>`;
  if (metasSeg === 'suenos') return seg + renderDreams();

  const list = PILLARS.map(P => {
    const areas = state.areas.filter(a => a.pillar === P.id && goalsInArea(a.name).length);
    if (!areas.length) return '';
    return `<h3 class="pillar-title" style="--pc:var(--c-${P.id})">${P.icon} ${P.name}</h3>` + areas.map(a => `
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

  return `${seg}
    <button class="btn primary block" data-act="new">+ Nuevo hábito</button>
    ${list || '<p class="empty muted">No hay metas.</p>'}`;
}

/* ===================== Pantalla: Ajustes ===================== */
function renderAjustes() {
  $('#subtitle').textContent = 'Apariencia, áreas y copia de seguridad';
  const areasHtml = PILLARS.map(P => `
    <div class="small muted" style="margin:8px 0 4px">${P.icon} ${P.name}</div>
    <div class="row wrap">${state.areas.filter(a => a.pillar === P.id).map(a => `
      <span class="tag area-tag"><span class="dot" style="--c:${areaColor(a.name)}"></span>${esc(a.name)}${groupsOfArea(a.name).length ? `<small class="muted">· ${groupsOfArea(a.name).map(esc).join(', ')}</small>` : ''}
        ${AREAS_INICIALES.some(x => x.name === a.name) || goalsInArea(a.name).length ? '' :
          `<button class="btn danger sm" style="padding:0 2px" data-act="del-area" data-area="${esc(a.name)}" aria-label="Borrar área">×</button>`}
      </span>`).join('')}</div>`).join('');
  const achieved = state.dreams.filter(d => d.achieved).length;

  return `
    <div class="area-title"><span class="dot" style="--c:var(--muted)"></span>Apariencia</div>
    <section class="card">
      <div class="seg" style="margin:0">${[['auto', 'Automático'], ['claro', 'Claro'], ['oscuro', 'Oscuro'], ['blanco', 'Hueso']].map(([k, l]) =>
        `<button class="${(localStorage.getItem('metas.tema') || 'auto') === k ? 'sel' : ''}" data-act="theme" data-theme="${k}">${l}</button>`).join('')}</div>
      <p class="small muted" style="margin:8px 0 0">Automático sigue el modo claro u oscuro del iPhone. Hueso es un tema neutro de tono cálido. El árbol de Progreso conserva sus colores de bosque.</p>
    </section>
    <div class="area-title"><span class="dot" style="--c:var(--muted)"></span>Áreas</div>
    <section class="card">
      ${areasHtml}
      <form id="areaForm" class="row" style="margin-top:12px">
        <input name="areaName" placeholder="Nueva área" maxlength="30" style="flex:1;min-width:0" autocomplete="off">
        <select name="areaPillar">${PILLARS.map(p => `<option value="${p.id}">${p.name}</option>`).join('')}</select>
        <button class="btn sm" type="submit">Añadir</button>
      </form>
      <p class="small muted" style="margin:8px 0 0">Las ramas (Universidad, Cursos…) se crean tocando el área en el árbol de Progreso.</p>
    </section>
    <div class="area-title"><span class="dot" style="--c:var(--muted)"></span>Copia de seguridad</div>
    <section class="card">
      <p class="small" style="margin-top:0">✓ Tu progreso se guarda solo en este iPhone cada vez que marcas algo.</p>
      <p class="small muted">${(k => k ? `Última copia exportada: ${k === dayKey() ? 'hoy' : `hace ${plural(daysSince(k), 'día')}`}.` : 'Aún no has exportado ninguna copia.')(localStorage.getItem('metas.lastExport'))}
        Exporta una cada pocas semanas (o antes de borrar la app o cambiar de iPhone) y guárdala en Archivos o iCloud.</p>
      <div class="row">
        <button class="btn" data-act="export" style="flex:1">Exportar copia</button>
        <button class="btn" data-act="import" style="flex:1">Importar copia</button>
      </div>
    </section>
    <p class="small muted center">${state.log.length} casillas marcadas · ${state.goals.length} hábitos · ${achieved}/${state.dreams.length} sueños logrados</p>`;
}

/* ===================== Sueños: cosas que quiero lograr ===================== */
let metasSeg = localStorage.getItem('metas.seg') || 'habitos';
let dreamFilter = 'pendientes';
let editingDream = null;
const dreamById = id => state.dreams.find(d => d.id === id);
const fmtMonth = k => { const s = parseDay(k).toLocaleDateString('es', { month: 'short', year: 'numeric' }); return s.replace('.', ''); };

function dreamDue(d) {
  if (!d.date) return '';
  const days = Math.round((parseDay(d.date) - parseDay(dayKey())) / 86400000);
  if (d.achieved) return `Meta: ${fmtDay(d.date, { day: 'numeric', month: 'short', year: 'numeric' })}`;
  if (days < 0) return `Fecha pasada (${fmtDay(d.date, { day: 'numeric', month: 'short', year: 'numeric' })})`;
  if (days === 0) return 'Es hoy';
  if (days < 60) return `Faltan ${days} día${days === 1 ? '' : 's'}`;
  return `Para ${fmtMonth(d.date)} · faltan ${Math.round(days / 30)} meses`;
}

function dreamCard(d) {
  const P = pillarById(d.pillar);
  const done = d.steps.filter(s => s.done).length;
  const f = d.achieved ? 1 : d.steps.length ? done / d.steps.length : 0;
  return `<section class="card dream ${d.achieved ? 'achieved' : ''}" style="--c:var(--c-${P.id})">
    <div class="row between" style="align-items:flex-start">
      <div style="min-width:0">
        <div class="dream-pillar">${P.icon} ${P.name}</div>
        <h3>${d.achieved ? '★ ' : ''}${esc(d.name)}</h3>
      </div>
      <div class="row" style="flex:none">
        <button class="btn sm" data-act="dream-edit" data-dream="${d.id}">Editar</button>
      </div>
    </div>
    ${d.note ? `<p class="dream-note">“${esc(d.note)}”</p>` : ''}
    <div class="small muted">${[d.achieved ? `Logrado el ${fmtDay(d.achieved, { day: 'numeric', month: 'long', year: 'numeric' })}` : '', dreamDue(d)].filter(Boolean).join(' · ')}</div>
    ${d.steps.length ? `
      <div class="node-head" style="margin:10px 0 4px">${bar(f)}<span class="node-num">${done}/${d.steps.length}</span></div>
      <ul class="steps">${d.steps.map(s => `
        <li><button class="step ${s.done ? 'on' : ''}" data-act="dream-step" data-dream="${d.id}" data-step="${s.id}" ${d.achieved ? 'disabled' : ''}>
          <span class="step-box">${s.done ? '✓' : ''}</span><span>${esc(s.text)}</span></button></li>`).join('')}
      </ul>` : ''}
    ${d.achieved
      ? `<button class="btn ghost sm" style="margin-top:8px" data-act="dream-unachieve" data-dream="${d.id}">Volver a «por lograr»</button>`
      : `<button class="btn achieve" data-act="dream-achieve" data-dream="${d.id}">¡Lo logré! ✦</button>`}
  </section>`;
}

function renderDreams() {
  const pending = state.dreams.filter(d => !d.achieved);
  const achieved = state.dreams.filter(d => d.achieved).sort((a, b) => b.achieved.localeCompare(a.achieved));
  // Por lograr: primero los que tienen fecha más cercana
  pending.sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999'));
  const list = dreamFilter === 'logrados' ? achieved : pending;
  return `
    <button class="btn primary block" data-act="dream-new">+ Nuevo sueño</button>
    <div class="chips-filter">
      <button class="${dreamFilter === 'pendientes' ? 'sel' : ''}" data-act="dream-filter" data-f="pendientes">Por lograr · ${pending.length}</button>
      <button class="${dreamFilter === 'logrados' ? 'sel' : ''}" data-act="dream-filter" data-f="logrados">Logrados · ${achieved.length}</button>
    </div>
    ${list.length ? list.map(dreamCard).join('') : `<div class="empty muted">${dreamFilter === 'logrados'
      ? 'Aún no hay sueños logrados.<br>Cada uno que cumplas será un fruto dorado en tu árbol.'
      : 'Escribe algo que te gustaría lograr: un viaje, terminar la carrera, correr una maratón…<br>Divídelo en pasos y ve tachándolos.'}</div>`}`;
}

/* ----- Formulario de sueño ----- */
const dform = $('#dreamForm');
const ddlg = $('#dreamDlg');
function openDreamForm(d = null) {
  editingDream = d ? d.id : null;
  $('#dreamTitle').textContent = d ? 'Editar sueño' : 'Nuevo sueño';
  dform.name.value = d ? d.name : '';
  dform.pillar.innerHTML = PILLARS.map(p => `<option value="${p.id}" ${d && d.pillar === p.id ? 'selected' : ''}>${p.icon} ${p.name}</option>`).join('');
  dform.date.value = d && d.date ? d.date : '';
  dform.note.value = d ? d.note : '';
  dform.steps.value = d ? d.steps.map(s => s.text).join('\n') : '';
  $('#dreamDelete').style.display = d ? '' : 'none';
  ddlg.showModal();
}
$('#dreamCancel').addEventListener('click', () => ddlg.close());
$('#dreamDelete').addEventListener('click', () => {
  const d = dreamById(editingDream);
  if (!d || !confirm(`¿Borrar el sueño «${d.name}»?`)) return;
  state.dreams = state.dreams.filter(x => x.id !== d.id);
  save(); ddlg.close(); render(); toast('Sueño borrado');
});
dform.addEventListener('submit', e => {
  e.preventDefault();
  const name = dform.name.value.trim();
  if (!name) return;
  const old = editingDream ? dreamById(editingDream) : null;
  const texts = [...new Set(dform.steps.value.split('\n').map(s => s.trim()).filter(Boolean))];
  // Conserva los pasos ya tachados si mantienen el texto
  const steps = texts.map(t => old?.steps.find(s => s.text === t) || { id: uid(), text: t, done: false });
  const fields = { name, pillar: dform.pillar.value, date: dform.date.value || null, note: dform.note.value.trim(), steps };
  if (old) { Object.assign(old, fields); toast('Sueño actualizado'); }
  else { state.dreams.push({ id: uid(), created: dayKey(), achieved: null, ...fields }); toast('Sueño guardado ✦'); dreamFilter = 'pendientes'; }
  save(); ddlg.close(); render();
});

function celebrate() {
  const box = document.createElement('div');
  box.className = 'confetti';
  box.innerHTML = Array.from({ length: 28 }, (_, i) =>
    `<i style="left:${(i * 37) % 100}%;--d:${(i % 7) * .08}s;--x:${((i * 53) % 120) - 60}px;--r:${(i * 97) % 360}deg;background:${['#f0c75e', 'var(--c-conocimiento)', 'var(--c-cuerpo)', 'var(--c-social)'][i % 4]}"></i>`).join('');
  document.body.appendChild(box);
  setTimeout(() => box.remove(), 2200);
}

/* ===================== Pantalla: Estadísticas y seguimiento de hábitos ===================== */
let statsMode = localStorage.getItem('metas.statsMode') || 'semana';   // 'semana' | 'mes'
let statsOffset = 0;                                                     // 0 = periodo actual, -1 = anterior...
const DOW = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
const PILLAR_VAR = id => `var(--c-${id})`;
const addDays = (k, n) => { const d = parseDay(k); d.setDate(d.getDate() + n); return dayKey(d); };
const sum = arr => arr.reduce((a, b) => a + b, 0);

function periodDays(mode, off) {
  const today = new Date();
  if (mode === 'semana') {
    const start = addDays(weekKey(today), off * 7);
    return Array.from({ length: 7 }, (_, i) => addDays(start, i));
  }
  const first = new Date(today.getFullYear(), today.getMonth() + off, 1);
  const n = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  return Array.from({ length: n }, (_, i) => dayKey(new Date(first.getFullYear(), first.getMonth(), i + 1)));
}
function periodLabel(mode, days) {
  if (mode === 'mes') {
    const s = parseDay(days[0]).toLocaleDateString('es', { month: 'long', year: 'numeric' });
    return s[0].toUpperCase() + s.slice(1);
  }
  return `${fmtDay(days[0])} – ${fmtDay(days[6])}`;
}

/** Casillas por día y por pilar. */
function dayCounts(days) {
  const m = Object.fromEntries(days.map(d => [d, { conocimiento: 0, cuerpo: 0, social: 0, total: 0 }]));
  for (const e of state.log) {
    if (!m[e.d]) continue;
    const g = goalById(e.g);
    if (!g) continue;
    m[e.d][pillarOfArea(g.area).id]++; m[e.d].total++;
  }
  return m;
}
const marksOn = (g, d) => state.log.filter(e => e.g === g.id && e.d === d).length;
const marksInWeek = (g, w) => state.log.filter(e => e.g === g.id && weekKey(parseDay(e.d)) === w).length;

/** Racha: días seguidos con al menos una casilla (hoy sin marcar no rompe la racha). */
function streaks() {
  const days = new Set(state.log.map(e => e.d));
  let cur = 0, k = dayKey();
  if (!days.has(k)) k = addDays(k, -1);
  while (days.has(k)) { cur++; k = addDays(k, -1); }
  let best = 0, run = 0, prev = null;
  for (const d of [...days].sort()) { run = prev && addDays(prev, 1) === d ? run + 1 : 1; best = Math.max(best, run); prev = d; }
  return { cur, best };
}

/** % de metas semanales cumplidas en las semanas del periodo que ya empezaron. */
function weeklyCompliance(days) {
  const weeks = [...new Set(days.map(d => weekKey(parseDay(d))))].filter(w => w <= dayKey());
  let ok = 0, tot = 0;
  for (const g of state.goals.filter(x => x.type === 'semanal')) {
    for (const w of weeks) { tot++; if (marksInWeek(g, w) >= g.total) ok++; }
  }
  return tot ? { ok, tot, f: ok / tot } : null;
}

/* ----- Marcar desde el seguidor (también días pasados) ----- */
function canMarkOn(g, d) {
  if (d > dayKey() || !isUnlocked(g) || isComplete(g)) return false;
  if (g.type === 'semanal') return marksInWeek(g, weekKey(parseDay(d))) < g.total;
  return entriesFor(g).length < g.total;
}
function toggleCell(g, d) {
  const here = state.log.filter(e => e.g === g.id && e.d === d);
  if (here.length) {
    if (isComplete(g)) { toast('Esta meta ya está dominada'); return; }
    const removable = here.filter(e => !e.t || !g.topics.find(t => t.id === e.t)?.mastered);
    if (!removable.length) { toast('Esa casilla pertenece a un tema ya dominado'); return; }
    const last = removable.reduce((a, b) => (b.ts > a.ts ? b : a));
    state.log = state.log.filter(e => e.id !== last.id);
  } else {
    if (d > dayKey()) return;
    if (!canMarkOn(g, d)) {
      toast(!isUnlocked(g) ? 'Meta bloqueada' : g.type === 'semanal' ? 'Ya cumpliste esa semana' : 'La barra ya está llena');
      return;
    }
    state.log.push({ id: uid(), g: g.id, t: hasTopics(g) ? activeTopic(g).id : null, d, ts: Date.now() });
  }
  save(); buzz();
}

/* ----- Gráficos (SVG a mano, sin librerías) ----- */
const chartWidth = () => Math.max(260, Math.min(window.innerWidth, 640) - 28 - 30);
function niceMax(n) {
  const steps = [2, 4, 6, 8, 10, 12, 16, 20, 24, 30, 40, 50, 60, 80, 100];
  return steps.find(s => s >= n) || Math.ceil(n / 50) * 50;
}
/** Barra con las esquinas superiores redondeadas (el extremo del dato). */
function topRounded(x, y, w, h, r) {
  r = Math.min(r, w / 2, h);
  return `M${f1(x)},${f1(y + h)} V${f1(y + r)} Q${f1(x)},${f1(y)} ${f1(x + r)},${f1(y)} H${f1(x + w - r)} Q${f1(x + w)},${f1(y)} ${f1(x + w)},${f1(y + r)} V${f1(y + h)}Z`;
}
const longDay = d => { const s = parseDay(d).toLocaleDateString('es', { weekday: 'short', day: 'numeric', month: 'short' }); return s[0].toUpperCase() + s.slice(1); };

function chartDaily(days, counts) {
  const W = chartWidth(), H = 180, L = 28, B = 24, T = 10;
  const yMax = niceMax(Math.max(1, ...days.map(d => counts[d].total)));
  const pw = W - L - 2, ph = H - T - B;
  const step = pw / days.length, bw = Math.max(5, Math.min(24, step * .64));
  const today = dayKey();
  const y = v => T + ph - v / yMax * ph;
  let g = '';
  for (const v of [0, yMax / 2, yMax]) {
    g += `<line x1="${L}" x2="${W}" y1="${f1(y(v))}" y2="${f1(y(v))}" class="grid ${v === 0 ? 'base' : ''}"/>`;
    if (Number.isInteger(v)) g += `<text x="${L - 6}" y="${f1(y(v) + 4)}" class="ax" text-anchor="end">${v}</text>`;
  }
  days.forEach((d, i) => {
    const cx = L + step * (i + .5), c = counts[d];
    let base = y(0);
    const segs = PILLARS.map(p => ({ id: p.id, v: c[p.id] })).filter(s => s.v > 0);
    segs.forEach((s, j) => {
      const h = s.v / yMax * ph;
      const top = j === segs.length - 1;
      const hh = Math.max(1, h - (j > 0 ? 2 : 0));    // 2px de separación entre segmentos
      g += top
        ? `<path d="${topRounded(cx - bw / 2, base - hh - (j > 0 ? 2 : 0), bw, hh, 4)}" style="fill:${PILLAR_VAR(s.id)}"/>`
        : `<rect x="${f1(cx - bw / 2)}" y="${f1(base - hh - (j > 0 ? 2 : 0))}" width="${f1(bw)}" height="${f1(hh)}" style="fill:${PILLAR_VAR(s.id)}"/>`;
      base -= h;
    });
    const showLabel = days.length <= 7 || [1, 5, 10, 15, 20, 25].includes(i + 1) || i === days.length - 1;
    if (showLabel) g += `<text x="${f1(cx)}" y="${H - 6}" class="ax ${d === today ? 'today' : ''}" text-anchor="middle">${days.length <= 7 ? DOW[i] : i + 1}</text>`;
    const tip = `${longDay(d)} · ${c.total} casilla${c.total === 1 ? '' : 's'}|` + PILLARS.map(p => `${p.name}: ${c[p.id]}`).join('|');
    g += `<rect x="${f1(L + step * i)}" y="${T}" width="${f1(step)}" height="${ph + B}" class="hit" data-tip="${esc(tip)}"/>`;
  });
  return `<svg class="chart" width="${W}" height="${H}" role="img" aria-label="Casillas por día">${g}</svg>`;
}

function chartTrend(mode, off) {
  // Tendencia de casillas: 8 semanas o 6 meses hasta el periodo elegido (una sola serie)
  const monthly = mode === 'mes';
  const n = monthly ? 6 : 8;
  const today = new Date();
  const buckets = Array.from({ length: n }, (_, i) => {
    const k = i - (n - 1) + off;
    if (!monthly) { const w = addDays(weekKey(), k * 7); return { key: w, from: w, to: addDays(w, 6) }; }
    const first = new Date(today.getFullYear(), today.getMonth() + k, 1);
    const last = new Date(first.getFullYear(), first.getMonth() + 1, 0);
    return { key: dayKey(first), from: dayKey(first), to: dayKey(last) };
  });
  const totals = buckets.map(bk => state.log.filter(e => goalById(e.g) && e.d >= bk.from && e.d <= bk.to).length);
  const W = chartWidth(), H = 150, L = 28, B = 24, T = 16;
  const yMax = niceMax(Math.max(1, ...totals));
  const pw = W - L - 2, ph = H - T - B, step = pw / n, bw = Math.min(28, step * .6);
  const y = v => T + ph - v / yMax * ph;
  const maxI = totals.indexOf(Math.max(...totals));
  const monthName = (k, len) => parseDay(k).toLocaleDateString('es', { month: len }).replace('.', '');
  let g = '';
  for (const v of [0, yMax]) {
    g += `<line x1="${L}" x2="${W}" y1="${f1(y(v))}" y2="${f1(y(v))}" class="grid ${v === 0 ? 'base' : ''}"/>`;
    g += `<text x="${L - 6}" y="${f1(y(v) + 4)}" class="ax" text-anchor="end">${v}</text>`;
  }
  totals.forEach((t, i) => {
    const cx = L + step * (i + .5), last = i === n - 1;
    if (t > 0) g += `<path d="${topRounded(cx - bw / 2, y(t), bw, y(0) - y(t), 4)}" class="${last ? 'cur' : 'past'}"/>`;
    // Etiquetas selectivas: solo el periodo elegido y el mejor
    if ((last || i === maxI) && t > 0) g += `<text x="${f1(cx)}" y="${f1(y(t) - 5)}" class="val" text-anchor="middle">${t}</text>`;
    const label = monthly ? monthName(buckets[i].key, 'short')
      : (last && off === 0 ? 'Esta' : fmtDay(buckets[i].key, { day: 'numeric' }));
    g += `<text x="${f1(cx)}" y="${H - 6}" class="ax ${last ? 'today' : ''}" text-anchor="middle">${label}</text>`;
    const title = monthly ? (s => s[0].toUpperCase() + s.slice(1))(parseDay(buckets[i].key).toLocaleDateString('es', { month: 'long', year: 'numeric' }))
      : `Semana del ${fmtDay(buckets[i].key)}`;
    g += `<rect x="${f1(L + step * i)}" y="${T}" width="${f1(step)}" height="${ph + B}" class="hit"
      data-tip="${esc(`${title}|${t} casilla${t === 1 ? '' : 's'}`)}"/>`;
  });
  return `<svg class="chart trend" width="${W}" height="${H}" role="img" aria-label="Casillas por ${monthly ? 'mes' : 'semana'}">${g}</svg>`;
}

/** Puntos acumulados día a día desde el primer registro (se reconstruye con las fechas guardadas). */
function evolutionSeries() {
  const today = dayKey();
  const dates = [...state.log.map(e => e.d), ...state.dreams.map(d => d.achieved),
    ...state.goals.flatMap(g => [g.mastered, ...(g.topics || []).map(t => t.mastered)])]
    .filter(v => typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v));
  let start = dates.length ? dates.reduce((a, b) => (a < b ? a : b)) : today;
  if (start > addDays(today, -13)) start = addDays(today, -13);
  const out = [];
  for (let d = start; d <= today; d = addDays(d, 1)) out.push({ d, pts: pointsBreakdown(d).total });
  return out;
}

function chartEvolution() {
  const S = evolutionSeries(), n = S.length;
  const last = S[n - 1].pts, L0 = levelInfo(last);
  const W = chartWidth(), H = 170, L = 28, R = 40, B = 24, T = 14;
  const yMax = niceMax(Math.max(2, last, L0.next));
  const pw = W - L - R, ph = H - T - B, step = pw / Math.max(1, n - 1);
  const x = i => L + i * step, y = v => T + ph - v / yMax * ph;
  let g = `<line x1="${L}" x2="${L + pw}" y1="${f1(y(0))}" y2="${f1(y(0))}" class="grid base"/>
    <text x="${L - 6}" y="${f1(y(0) + 4)}" class="ax" text-anchor="end">0</text>`;
  // Umbrales de nivel como referencia
  for (let lv = 1; levelThreshold(lv) <= yMax; lv++) {
    const yy = f1(y(levelThreshold(lv))), reached = last >= levelThreshold(lv);
    g += `<line x1="${L}" x2="${L + pw}" y1="${yy}" y2="${yy}" class="lvline ${reached ? 'ok' : ''}"/>
      <text x="${L + pw + 6}" y="${f1(+yy + 4)}" class="ax ${reached ? '' : 'next'}">Nv ${lv}</text>`;
  }
  // Escalón: los puntos cambian de golpe, no gradualmente
  let d = `M${f1(x(0))},${f1(y(S[0].pts))}`;
  for (let i = 1; i < n; i++) d += `H${f1(x(i))}V${f1(y(S[i].pts))}`;
  g += `<path d="${d}V${f1(y(0))}H${f1(x(0))}Z" class="evo-area"/><path d="${d}" class="evo-line"/>`;
  g += `<circle cx="${f1(x(n - 1))}" cy="${f1(y(last))}" r="4" class="evo-dot"/>
    <text x="${f1(x(n - 1) - 6)}" y="${f1(y(last) - 8)}" class="val" text-anchor="end">${last} pts</text>`;
  const fmt = k => fmtDay(k, { day: 'numeric', month: 'short' }).replace('.', '');
  g += `<text x="${L}" y="${H - 6}" class="ax">${fmt(S[0].d)}</text>
    <text x="${L + pw}" y="${H - 6}" class="ax today" text-anchor="end">Hoy</text>`;
  S.forEach((p, i) => {
    g += `<rect x="${f1(x(i) - step / 2)}" y="${T}" width="${f1(Math.max(step, 1))}" height="${ph}" class="hit"
      data-tip="${esc(`${longDay(p.d)}|${plural(p.pts, 'punto')} · nivel ${levelInfo(p.pts).level}`)}"/>`;
  });
  return `<svg class="chart evo" width="${W}" height="${H}" role="img" aria-label="Puntos acumulados: ${last}, nivel ${L0.level}">${g}</svg>`;
}

function pillarBars(days, counts) {
  const tot = Object.fromEntries(PILLARS.map(p => [p.id, sum(days.map(d => counts[d][p.id]))]));
  const max = Math.max(1, ...Object.values(tot));
  return `<div class="hbars">${PILLARS.map(p => `
    <div class="hb-row" data-tip="${esc(`${p.name}|${tot[p.id]} casillas en el periodo`)}">
      <span class="hb-name">${p.icon} ${p.name}</span>
      <span class="hb-track"><i style="width:${(tot[p.id] / max * 100).toFixed(1)}%;background:${PILLAR_VAR(p.id)}"></i></span>
      <span class="hb-val">${tot[p.id]}</span>
    </div>`).join('')}</div>`;
}

function habitTracker(days) {
  const today = dayKey();
  const goals = PILLARS.flatMap(P => state.areas.filter(a => a.pillar === P.id).flatMap(a => goalsInArea(a.name)))
    .filter(g => isUnlocked(g) && (!isComplete(g) || days.some(d => marksOn(g, d))));
  if (!goals.length) return `<p class="muted small">No hay metas activas para seguir.</p>`;
  const month = days.length > 7;
  const head = `<div class="ht-row ht-head"><span class="ht-name"></span>${days.map((d, i) =>
    `<span class="ht-day ${d === today ? 'today' : ''}">${month ? i + 1 : DOW[i]}</span>`).join('')}<span class="ht-tot">Total</span></div>`;
  const rows = goals.map(g => {
    const pid = pillarOfArea(g.area).id;
    const n = sum(days.map(d => marksOn(g, d)));
    const target = g.type === 'semanal' && !month ? `/${g.total}` : '';
    const done = g.type === 'semanal' && !month && n >= g.total;
    return `<div class="ht-row" style="--c:${PILLAR_VAR(pid)}">
      <span class="ht-name" title="${esc(g.name)}"><span class="dot"></span><span class="ht-txt">${esc(g.name)}</span></span>
      ${days.map(d => {
        const k = marksOn(g, d);
        const future = d > today;
        return `<button class="ht-cell ${k ? 'on' : ''} ${d === today ? 'today' : ''}" ${future ? 'disabled' : ''}
          data-act="cell" data-id="${g.id}" data-day="${d}" aria-label="${esc(g.name)}, ${longDay(d)}: ${k}">${k > 1 ? k : k ? '✓' : ''}</button>`;
      }).join('')}
      <span class="ht-tot ${done ? 'done' : ''}">${n}${target}${done ? ' ✓' : ''}</span>
    </div>`;
  }).join('');
  return `<div class="ht-scroll ${month ? 'month' : ''}"><div class="ht">${head}${rows}</div></div>`;
}

function renderStats() {
  $('#subtitle').textContent = 'Estadísticas y seguimiento de hábitos';
  const days = periodDays(statsMode, statsOffset);
  const counts = dayCounts(days);
  const prevDays = periodDays(statsMode, statsOffset - 1);
  const prevCounts = dayCounts(prevDays);
  const total = sum(days.map(d => counts[d].total));
  const prevTotal = sum(prevDays.map(d => prevCounts[d].total));
  const today = dayKey();
  const elapsed = days.filter(d => d <= today).length;
  const active = days.filter(d => d <= today && counts[d].total > 0).length;
  const st = streaks();
  const comp = weeklyCompliance(days);
  const delta = total - prevTotal;
  const unitP = statsMode === 'semana' ? 'semana' : 'mes';

  const kpi = (label, value, note) => `<div class="kpi"><span class="kpi-label">${label}</span><span class="kpi-value">${value}</span><span class="kpi-note">${note}</span></div>`;
  const table = `<details class="tview"><summary>Ver como tabla</summary><table>
    <thead><tr><th>Día</th>${PILLARS.map(p => `<th>${p.name}</th>`).join('')}<th>Total</th></tr></thead>
    <tbody>${days.filter(d => d <= today).map(d => `<tr><td>${longDay(d)}</td>${PILLARS.map(p => `<td>${counts[d][p.id]}</td>`).join('')}<td><b>${counts[d].total}</b></td></tr>`).join('')}</tbody>
  </table></details>`;

  return `
    <div class="seg" role="tablist">
      <button class="${statsMode === 'semana' ? 'sel' : ''}" data-act="stats-mode" data-mode="semana">Semanal</button>
      <button class="${statsMode === 'mes' ? 'sel' : ''}" data-act="stats-mode" data-mode="mes">Mensual</button>
    </div>
    <div class="period-nav">
      <button class="btn sm" data-act="stats-nav" data-dir="-1" aria-label="Periodo anterior">‹</button>
      <b>${periodLabel(statsMode, days)}</b>
      <button class="btn sm" data-act="stats-nav" data-dir="1" aria-label="Periodo siguiente" ${statsOffset >= 0 ? 'disabled' : ''}>›</button>
    </div>

    <div class="kpis">
      ${kpi('Casillas', total, prevTotal || total ? `${delta > 0 ? '▲' : delta < 0 ? '▼' : '='} ${Math.abs(delta)} vs ${unitP} anterior` : (statsMode === 'semana' ? 'en esta semana' : 'en este mes'))}
      ${kpi('Días activos', `${active}<small>/${elapsed}</small>`, elapsed ? `${pct(active / elapsed)}% de los días` : 'aún no empieza')}
      ${kpi('Racha', `${st.cur}<small> día${st.cur === 1 ? '' : 's'}</small>`, `mejor: ${st.best} día${st.best === 1 ? '' : 's'}`)}
      ${kpi('Metas semanales', comp ? `${pct(comp.f)}%` : '—', comp ? `${comp.ok} de ${comp.tot} cumplidas` : 'sin metas semanales')}
    </div>

    <section class="card">
      <h3>Seguimiento de hábitos</h3>
      <p class="small muted" style="margin:2px 0 10px">Toca una casilla para marcar o desmarcar ese día.</p>
      ${habitTracker(days)}
    </section>

    <section class="card">
      <div class="row between"><h3>Casillas por día</h3></div>
      <div class="legend-row">${PILLARS.map(p => `<span><i style="background:${PILLAR_VAR(p.id)}"></i>${p.name}</span>`).join('')}</div>
      ${chartDaily(days, counts)}
      ${table}
    </section>

    <section class="card">
      <h3>Por pilar</h3>
      <p class="small muted" style="margin:2px 0 10px">Casillas en el periodo</p>
      ${pillarBars(days, counts)}
    </section>

    <section class="card">
      <h3>${statsMode === 'mes' ? 'Últimos 6 meses' : 'Últimas 8 semanas'}</h3>
      <p class="small muted" style="margin:2px 0 6px">Casillas marcadas por ${statsMode === 'mes' ? 'mes' : 'semana'}${statsOffset ? ', hasta el periodo elegido' : ''}</p>
      ${chartTrend(statsMode, statsOffset)}
    </section>

    <section class="card">
      <h3>Tu evolución</h3>
      <p class="small muted" style="margin:2px 0 6px">Puntos acumulados desde tu primer registro. Las líneas punteadas marcan cada nivel.</p>
      ${chartEvolution()}
    </section>`;
}

/* ----- Tooltip (toque o puntero) ----- */
const tipEl = () => $('#tip');
function showTip(el, x, y) {
  const [title, ...lines] = el.dataset.tip.split('|');
  const t = tipEl();
  t.innerHTML = `<b>${esc(title)}</b>${lines.map(l => `<span>${esc(l)}</span>`).join('')}`;
  t.classList.add('show');
  const r = t.getBoundingClientRect();
  t.style.left = Math.max(8, Math.min(window.innerWidth - r.width - 8, x - r.width / 2)) + 'px';
  t.style.top = Math.max(8, y - r.height - 14) + 'px';
}
const hideTip = () => tipEl().classList.remove('show');
$('#view').addEventListener('pointerover', e => {
  if (e.pointerType !== 'mouse') return;
  const el = e.target.closest('[data-tip]');
  if (el) showTip(el, e.clientX, e.clientY); else hideTip();
});
$('#view').addEventListener('click', e => {
  const el = e.target.closest('[data-tip]');
  if (el) showTip(el, e.clientX, e.clientY); else hideTip();
}, true);
window.addEventListener('scroll', hideTip, { passive: true });

/* ===================== Formulario de meta ===================== */
let editingId = null;
const form = $('#goalForm');
const dlg = $('#dlg');

function fillAreaSelect(selected) {
  form.area.innerHTML = PILLARS.map(P => `<optgroup label="${P.name}">${state.areas.filter(a => a.pillar === P.id)
    .map(a => `<option ${a.name === selected ? 'selected' : ''}>${esc(a.name)}</option>`).join('')}</optgroup>`).join('');
}

function fillGroupList() {
  const groups = groupsOfArea(form.area.value);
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
  const areaObj = areaOf(fields.area);
  if (group && areaObj && !areaObj.groups.includes(group)) areaObj.groups.push(group);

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
    try { await navigator.share({ files: [file], title: 'Copia de Metas' }); markExported(); return; }
    catch (err) { if (err.name === 'AbortError') return; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file); a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  markExported();
}
function markExported() {
  localStorage.setItem('metas.lastExport', dayKey());
  toast('💾 Copia guardada');
  render();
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
const TITLES = { hoy: 'Hoy', progreso: 'Progreso', stats: 'Estadísticas', metas: 'Metas', ajustes: 'Ajustes' };
const RENDER = { hoy: renderHoy, progreso: renderProgreso, stats: renderStats, metas: renderMetas, ajustes: renderAjustes };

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
  const levelBefore = levelInfo().level, streakBefore = streaks().cur;
  switch (el.dataset.act) {
    case 'level-info': sheetKey = 'level'; renderSheet(); if (!sheet.open) sheet.showModal(); return;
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
    case 'go-metas': metasSeg = 'habitos'; goTab('metas'); return;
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
    case 'new-group': {
      const area = areaOf(el.dataset.area);
      const name = (prompt(`Nombre de la nueva rama en ${area.name}\n(ej.: Cursos, Idiomas)`) || '').trim();
      if (!name) return;
      if (groupsOfArea(area.name).some(x => x.toLowerCase() === name.toLowerCase())) { toast('Esa rama ya existe'); return; }
      area.groups.push(name); save(); toast(`Rama «${name}» creada`);
      sheetKey = `r:${area.name}:${name}`;
      break;
    }
    case 'del-group': {
      const area = areaOf(el.dataset.area);
      area.groups = area.groups.filter(x => x !== el.dataset.group); save();
      sheetKey = 'a:' + area.name; toast('Rama eliminada');
      break;
    }
    case 'stats-mode':
      statsMode = el.dataset.mode; statsOffset = 0; localStorage.setItem('metas.statsMode', statsMode); break;
    case 'stats-nav': statsOffset = Math.min(0, statsOffset + Number(el.dataset.dir)); break;
    case 'cell': toggleCell(g, el.dataset.day); break;
    case 'theme': setTheme(el.dataset.theme); break;
    case 'metas-seg': metasSeg = el.dataset.seg; localStorage.setItem('metas.seg', metasSeg); break;
    case 'dream-new': openDreamForm(); return;
    case 'dream-edit': openDreamForm(dreamById(el.dataset.dream)); return;
    case 'dream-filter': dreamFilter = el.dataset.f; break;
    case 'dream-step': {
      const st = dreamById(el.dataset.dream).steps.find(x => x.id === el.dataset.step);
      st.done = !st.done; save(); buzz(); break;
    }
    case 'dream-achieve': {
      const d = dreamById(el.dataset.dream);
      const left = d.steps.filter(x => !x.done).length;
      if (left && !confirm(`Aún quedan ${left} paso${left === 1 ? '' : 's'} sin tachar. ¿Marcarlo como logrado igualmente?`)) return;
      d.achieved = dayKey(); save(); celebrate(); buzz();
      toast(`¡Lo lograste! «${d.name}» ya es un fruto en tu árbol`);
      break;
    }
    case 'dream-unachieve': dreamById(el.dataset.dream).achieved = null; save(); toast('Vuelve a «por lograr»'); break;
    case 'del-area': state.areas = state.areas.filter(a => a.name !== el.dataset.area); save(); break;
    case 'export': exportData(); return;
    case 'backup-later': localStorage.setItem('metas.backupSnooze', dayKey()); break;
    case 'import': $('#importFile').click(); return;
    default: return;
  }
  const levelAfter = levelInfo().level, streakAfter = streaks().cur;
  const milestone = STREAK_MILESTONES.filter(m => m > streakBefore && m <= streakAfter).pop();
  if (levelAfter > levelBefore || milestone) celebrate();
  if (levelAfter > levelBefore) setTimeout(() => toast(`⬆ ¡Subiste al nivel ${levelAfter}!`), 300);
  if (milestone) setTimeout(() => toast(`🔥 ¡Racha de ${milestone} días!`), levelAfter > levelBefore ? 2600 : 300);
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
  state.areas.push({ name, pillar: e.target.areaPillar.value, groups: [] });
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
