// Datos de Rutinas: estado guardado, migración desde la versión anterior, generador, entrenamiento y progreso.
// Sin DOM: se prueba en Node (tests/datos.test.js).
const KEY2 = "higea-rutina-v2", KEY1 = "ctd-rutina-v1";

// ---------- generador (el mismo de la versión anterior) ----------
const AVAIL = { casa: ["none", "chair"], casa_m: ["none", "chair", "db"], gym: ["none", "chair", "db", "bar", "bench", "pull", "cable", "machine", "dip", "cardio"] };
const PREF = { casa: { none: 2, chair: 2 }, casa_m: { db: 3, kb: 2, band: 2, none: 2, chair: 2 }, gym: { bar: 4, bench: 4, pull: 4, cable: 4, machine: 4, dip: 3, cardio: 4, db: 3, trx: 2, kb: 2, plate: 1, band: 1, none: 1, chair: 1 } };
// one session per muscle group: [name, slots by priority]
const SES = {
  sup: ["Tren superior", ["chest_press", "row", "sh_press", "vpull", "chest_incline", "tri", "bi", "sh_lat"]],
  inf: ["Tren inferior y abdomen", ["squat", "hinge", "lunge", "quad_iso", "ham", "calves", "core", "core"]],
  full: ["Cuerpo completo y cardio", ["squat", "chest_press", "row", "hinge", "cardio", "sh_press", "core", "bi"]],
  pt: ["Pecho y tríceps", ["chest_press", "chest_incline", "chest_fly", "tri", "tri", "chest_press", "core", "tri"]],
  eb: ["Espalda y bíceps", ["vpull", "row", "row", "rear", "bi", "bi", "core", "vpull"]],
  pg: ["Pierna y glúteo", ["squat", "quad_machine", "hinge", "lunge", "quad_iso", "ham", "glute", "calves"]],
  hac: ["Hombro, abdomen y cardio", ["sh_press", "sh_lat", "rear", "core", "core", "cardio", "sh_press", "core"]],
  cuad: ["Pierna (cuádriceps)", ["squat", "quad_machine", "lunge", "quad_iso", "calves", "core", "squat", "core"]],
  gf: ["Glúteo, femoral y cardio", ["hinge", "glute", "ham", "lunge", "cardio", "core", "glute", "calves"]],
  pecho: ["Pecho", ["chest_press", "chest_incline", "chest_fly", "chest_press", "core", "chest_incline", "core", "chest_fly"]],
  esp: ["Espalda", ["vpull", "row", "row", "rear", "hinge", "vpull", "core", "rear"]],
  ha: ["Hombro y abdomen", ["sh_press", "sh_lat", "rear", "sh_press", "core", "core", "sh_lat", "core"]],
  bra: ["Brazos", ["bi", "tri", "bi", "tri", "bi", "tri", "core", "core"]]
};
const SPLITS = { 2: ["sup", "inf"], 3: ["sup", "inf", "full"], 4: ["pt", "eb", "pg", "hac"], 5: ["pt", "eb", "cuad", "ha", "gf"], 6: ["pecho", "esp", "cuad", "ha", "bra", "gf"] };
const FALL = { chest_incline: ["chest_press"], chest_fly: ["chest_incline", "chest_press"], quad_machine: ["squat", "lunge"], quad_iso: ["lunge", "squat"], ham: ["hinge", "glute"], glute: ["hinge"], hinge: ["glute"], rear: ["row"], vpull: ["row"], bi: ["row"], tri: ["chest_press"], sh_lat: ["sh_press", "rear"], calves: ["core"], cardio: ["core"], sh_press: ["chest_incline", "chest_press"], row: ["rear"] };
const ISO = new Set(["chest_fly", "quad_iso", "ham", "tri", "bi", "sh_lat", "rear", "calves"]);
const WEEK = { 2: [1, 4], 3: [1, 3, 5], 4: [1, 2, 4, 5], 5: [1, 2, 3, 4, 5], 6: [1, 2, 3, 4, 5, 6] };
const DAYN = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
const COUNT = { 30: 4, 45: 5, 60: 6, 90: 8 };
function rx(ex, o, slot, k) {
  const lv = +o.level;
  if (ex.eq === "cardio") return { sets: 1, reps: (o.goal === "perder" ? 20 : 12) + " min", rest: 0 };
  if (ex.u === "time") { const s = o.goal === "perder" ? 40 : lv === 1 ? 25 : lv === 2 ? 35 : 45; return { sets: 3, reps: s + " s", rest: o.goal === "perder" ? 30 : 45 }; }
  const iso = ISO.has(slot);
  if (o.goal === "fuerza") return k < 2 && !iso && ex.eq !== "none" && ex.eq !== "chair" ? { sets: lv === 1 ? 4 : 5, reps: "5", rest: 150 } : { sets: 3, reps: iso ? "10-12" : "6-8", rest: iso ? 75 : 120 };
  if (o.goal === "perder") return { sets: 3, reps: iso ? "15" : "12-15", rest: 45 };
  if (o.goal === "forma") return { sets: lv === 1 ? 2 : 3, reps: iso ? "12-15" : "10-12", rest: 60 };
  return { sets: lv === 1 ? 3 : 4, reps: iso ? "10-15" : lv === 3 ? "6-10" : "8-12", rest: iso ? 60 : 90 };
}
// exercises can change every week, every 2 weeks or every calendar month
const EPOCH = new Date(2026, 0, 5); // a Monday
function rotInfo(rot, hoy) {
  const now = new Date(hoy); now.setHours(0, 0, 0, 0);
  if (rot === "0") return { p: 0, next: null };
  if (rot === "4") return { p: now.getFullYear() * 12 + now.getMonth(), next: new Date(now.getFullYear(), now.getMonth() + 1, 1) };
  const k = +rot, wk = Math.floor(Math.round((now - EPOCH) / 864e5) / 7), p = Math.floor(wk / k);
  return { p: p + 1, next: new Date(EPOCH.getFullYear(), EPOCH.getMonth(), EPOCH.getDate() + (p + 1) * k * 7) };
}
function makePlan(o, hoy = new Date()) {
  const n = COUNT[o.time], av = AVAIL[o.place], pref = PREF[o.place], rp = rotInfo(o.rot || "0", hoy).p;
  return SPLITS[o.days].map((key, di) => {
    const [name, slots] = SES[key], used = new Set(), items = [], seen = {};
    for (const slot of [...slots, "core", "cardio", "core"]) {
      if (items.length >= n) break;
      seen[slot] = (seen[slot] || 0) + 1;
      const ok = e => av.includes(e.eq) && e.lv <= +o.level && !used.has(e.id);
      let cands = EX.filter(e => e.p.includes(slot) && ok(e));
      for (const f of FALL[slot] || []) { if (cands.length) break; cands = EX.filter(e => e.p.includes(f) && ok(e)); }
      if (!cands.length) continue;
      cands.sort((a, b) => (pref[b.eq] || 0) - (pref[a.eq] || 0) || b.lv - a.lv);
      const best = pref[cands[0].eq] || 0, top = cands.filter(c => (pref[c.eq] || 0) === best);
      let ex = top[(di + seen[slot] - 1) % top.length];
      if (rp) { const pool = cands.filter(c => (pref[c.eq] || 0) >= best - 1); let hs = 0; for (const ch of slot) hs = (hs * 31 + ch.charCodeAt(0)) | 0; ex = pool[((Math.imul(rp, 2654435761) ^ Math.imul(di + 1, 40503) ^ Math.imul(seen[slot], 69069) ^ hs) >>> 0) % pool.length]; }
      used.add(ex.id);
      items.push({ id: ex.id, slot, ...rx(ex, o, slot, items.length) });
    }
    return { name, items, finisher: o.goal === "perder" && !items.some(it => byId[it.id].g === "cardio") };
  });
}

const DIAS_NOMBRE = DAYN;
const fechaISO = d => { const x = new Date(d); return x.getFullYear() + "-" + String(x.getMonth() + 1).padStart(2, "0") + "-" + String(x.getDate()).padStart(2, "0"); };
let seqId = 0;
const nuevoId = () => "d" + Date.now().toString(36) + (seqId++).toString(36);

function estadoVacio() { return { v: 2, perfil: null, dias: [], sesion: null, historial: [], prefs: { sonido: true, vibrar: true, calentamiento: true }, plan: { tipo: "fuerza" }, guardadas: {} }; }
const esHyrox = E => !!(E && E.plan && E.plan.tipo === "hyrox");
function tipo(ex) { return ex.u === "dist" ? "distancia" : ex.k === "hyrox" && ex.u === "reps" ? "repsT" : ex.eq === "cardio" ? "cardio" : ex.u === "time" ? "tiempo" : ["none", "chair", "pull", "dip"].includes(ex.eq) ? "libre" : "peso"; }
// item de la versión anterior ({id, slot?, sets, reps, rest}) al formato nuevo
const itemDeV1 = it => ({ id: it.id, slot: it.slot || (byId[it.id] ? byId[it.id].p[0] : ""), series: +it.sets || 1, reps: String(it.reps), descanso: +it.rest || 0 });

// lo que la persona veía hoy en la versión anterior: plan generado (con rotación y cambios) o su rutina propia
function planV1(R, hoy) {
  if (R.opts.mode === "custom") return (R.custom && R.custom.days || []).map(d => ({ name: d.name, wd: d.wd, items: d.items.filter(it => byId[it.id]) }));
  const swaps = R.swaps || {};
  return makePlan(R.opts, hoy).map((d, di) => {
    const ids = new Set(d.items.map(it => it.id));
    d.items = d.items.map((it, j) => {
      const s = swaps[di + ":" + it.id];
      if (!s || !byId[s] || ids.has(s)) return it;
      ids.add(s); return { ...rx(byId[s], R.opts, it.slot, j), id: s, slot: it.slot, orig: it.id };
    });
    d.wd = WEEK[R.opts.days][di];
    return d;
  });
}
function perfilDeV1(o) {
  if (!o || !AVAIL[o.place]) return null;
  return { lugar: o.place, objetivo: o.goal || "ganar", dias: +o.days || 3, tiempo: +o.time || 45, nivel: +o.level || 1 };
}
function migrarV1(R, hoy) {
  const E = estadoVacio();
  if (!R || typeof R !== "object") return E;
  E.perfil = perfilDeV1(R.opts);
  if (R.opts && (R.opts.mode === "custom" ? R.custom && R.custom.days && R.custom.days.length : E.perfil)) {
    const o = Object.assign({ mode: "auto", rot: "0" }, R.opts);
    E.dias = planV1(Object.assign({}, R, { opts: o }), hoy).map(d => ({ id: nuevoId(), nombre: d.name, wd: d.wd, items: d.items.map(itemDeV1) }));
  }
  for (const l of Array.isArray(R.log) ? R.log : []) {
    const ej = (l.items || []).filter(x => byId[x.id] && (x.done || x.reps || x.kg)).map(x => {
      // la versión anterior guardaba los segundos (o los minutos de cardio) en reps
      const t = tipo(byId[x.id]), r = +x.reps || null;
      return { id: x.id, series: [t === "tiempo" ? { kg: null, reps: null, secs: r, hecha: !!x.done } : t === "cardio" ? { kg: null, reps: null, secs: r && r * 60, hecha: !!x.done } : { kg: +x.kg || null, reps: r, secs: null, hecha: !!x.done }] };
    });
    if (ej.length) E.historial.push({ fecha: l.date, nombre: l.day || "", inicio: null, fin: null, ejercicios: ej });
  }
  return E;
}
function cargarEstado(storage, hoy = new Date()) {
  let E = null;
  try { E = JSON.parse(storage.getItem(KEY2)); } catch (e) { E = null; }
  if (E && E.v === 2) { const V = estadoVacio(); return Object.assign(V, E, { prefs: Object.assign(V.prefs, E.prefs) }); }
  let R = null;
  try { R = JSON.parse(storage.getItem(KEY1)); } catch (e) { R = null; }
  return R ? migrarV1(R, hoy) : estadoVacio();
}
function guardar(storage, E) {
  try { storage.setItem(KEY2, JSON.stringify(E)); } catch (e) {}
  // la dieta lee los días de entreno de la clave antigua
  let v1 = {};
  try { v1 = JSON.parse(storage.getItem(KEY1)) || {}; } catch (e) { v1 = {}; }
  if (esHyrox(E)) {
    // días de Hyrox y de fuerza, por orden de la semana
    const sem = [...(E.plan.semana || [])].sort((a, b) => a.wd - b.wd), vistos = new Set();
    v1.weekdays = []; v1.names = [];
    for (const x of sem) { if (vistos.has(x.wd)) continue; vistos.add(x.wd); const d = E.dias.find(d => d.wd === x.wd); v1.weekdays.push(x.wd); v1.names.push(x.tipo === "fuerza" ? (d ? d.nombre : "Fuerza") : "Hyrox"); }
  } else { v1.weekdays = E.dias.map(d => d.wd); v1.names = E.dias.map(d => d.nombre); }
  try { storage.setItem(KEY1, JSON.stringify(v1)); } catch (e) {}
}

// ---------- generador nuevo: sin rotación; la rutina se guarda tal cual ----------
const opcionesV1 = p => ({ place: p.lugar, goal: p.objetivo, days: String(p.dias), time: String(p.tiempo), level: String(p.nivel), rot: "0" });
function generar(perfil) {
  return makePlan(opcionesV1(perfil)).map((d, di) => ({ id: nuevoId(), nombre: d.name, wd: WEEK[perfil.dias][di], items: d.items.map(itemDeV1) }));
}
// ejercicios que hacen el mismo trabajo, con el material que hay y del nivel de la persona
function alternativas(id, perfil, excluir = new Set()) {
  const ex = byId[id]; if (!ex) return [];
  const av = perfil ? AVAIL[perfil.lugar] : null, lv = perfil ? perfil.nivel : 3, pref = perfil ? PREF[perfil.lugar] : PREF.gym;
  return EX.filter(e => e.id !== id && !excluir.has(e.id) && tipoEj(e) === tipoEj(ex) && e.p.some(p => ex.p.includes(p)) && (!av || av.includes(e.eq)) && e.lv <= lv)
    .sort((a, b) => (pref[b.eq] || 0) - (pref[a.eq] || 0) || b.lv - a.lv).map(e => e.id);
}
function renovar(dias, perfil, semilla = Date.now()) {
  return dias.map((d, di) => {
    const usados = new Set(d.items.map(it => it.id));
    const items = d.items.map((it, j) => {
      const pref = perfil ? PREF[perfil.lugar] : PREF.gym, base = pref[byId[it.id] ? byId[it.id].eq : ""] || 0;
      // mismo patrón y material igual de bueno para ese sitio (en el gimnasio no se cambia una barra por un ejercicio sin material)
      const mismo = alternativas(it.id, perfil, usados).filter(id => (!it.slot || byId[id].p.includes(it.slot)) && (pref[byId[id].eq] || 0) >= base);
      if (!mismo.length) return it;
      const nuevo = mismo[Math.abs((semilla | 0) + di * 7 + j * 13) % mismo.length];
      usados.add(nuevo);
      return Object.assign({}, it, { id: nuevo });
    });
    return Object.assign({}, d, { items });
  });
}
function rangoReps(item) {
  const r = String(item.reps).trim();
  let m = r.match(/^(\d+)\s*min$/); if (m) return { mins: +m[1] };
  m = r.match(/^(\d+)\s*s$/); if (m) return { secs: +m[1] };
  m = r.match(/^(\d+)\s*-\s*(\d+)$/); if (m) return { min: +m[1], max: +m[2] };
  m = r.match(/^(\d+)$/); if (m) return { min: +m[1], max: +m[1] };
  return { min: 10, max: 12 };
}

// ---------- entrenamiento: todo se calcula con la hora que se pasa, nunca con contadores ----------
function num(t) {
  if (t === null || t === undefined) return null;
  const s = String(t).trim().replace(",", ".");
  if (!/^-?\d+(\.\d+)?$|^-?\.\d+$/.test(s)) return null;
  const n = parseFloat(s);
  return isFinite(n) ? n : null;
}
const serieVacia = () => ({ kg: null, reps: null, secs: null, m: null, hecha: false });
function ultimaVez(historial, id) {
  for (const h of historial || []) for (const e of h.ejercicios || []) if (e.id === id && e.series && e.series.length) return e.series.map(s => ({ kg: s.kg ?? null, reps: s.reps ?? null, secs: s.secs ?? null, m: s.m ?? null, hecha: false }));
  return null;
}
function iniciar(E, diaIdx, ahora) { return iniciarDia(E, E.dias[diaIdx], ahora); }
// empieza cualquier día { id, nombre, items }; extra se copia en la sesión (por ejemplo { tipo: "hyrox" })
function iniciarDia(E, d, ahora, extra) {
  const ej = d.items.filter(it => byId[it.id]).map(it => {
    const prev = ultimaVez(E.historial, it.id), n = Math.max(1, +it.series || 1);
    const series = prev ? Array.from({ length: n }, (_, i) => Object.assign({}, prev[Math.min(i, prev.length - 1)])) : Array.from({ length: n }, serieVacia);
    // en Hyrox el objetivo es la distancia o las repeticiones; el tiempo se apunta cada vez
    for (const s of series) { if (it.m || it.r || it.min) s.secs = null; if (it.min) s.m = null; if (it.m) s.m = it.m; if (it.r) s.reps = it.r; }
    return { id: it.id, item: Object.assign({}, it), series };
  });
  E.sesion = Object.assign({ diaId: d.id, nombre: d.nombre, inicio: ahora, idx: 0, ej, descanso: null }, extra || {});
  return E.sesion;
}
function marcar(S, e, s, ahora) {
  const se = S.ej[e] && S.ej[e].series[s]; if (!se) return;
  se.hecha = !se.hecha;
  if (se.hecha) S.descanso = +S.ej[e].item.descanso > 0 ? { fin: ahora + S.ej[e].item.descanso * 1000 } : null;
}
const restante = (S, ahora) => !S || !S.descanso ? 0 : Math.max(0, Math.ceil((S.descanso.fin - ahora) / 1000));
function sumarDescanso(S, segs, ahora) { const base = S.descanso ? Math.max(S.descanso.fin, ahora) : ahora; S.descanso = { fin: base + segs * 1000 }; }
function saltarDescanso(S) { S.descanso = null; }
// mejor marca de un ejercicio en una lista de series hechas, según su tipo
function mejorDe(id, series) {
  const t = tipo(byId[id]), k = t === "peso" ? "kg" : t === "libre" ? "reps" : "secs";
  let m = null;
  for (const s of series) if (s.hecha && s[k] != null && (m === null || s[k] > m)) m = s[k];
  return { tipo: t === "peso" ? "peso" : t === "libre" ? "reps" : "secs", valor: m };
}
function terminar(E, ahora) {
  const S = E.sesion;
  const ejercicios = S.ej.map(e => ({ id: e.id, series: e.series.filter(s => s.hecha).map(s => ({ kg: s.kg, reps: s.reps, secs: s.secs, m: s.m ?? null, hecha: true })) })).filter(e => e.series.length);
  const records = [];
  let series = 0, kg = 0;
  for (const e of ejercicios) {
    series += e.series.length;
    if (byId[e.id] && tipo(byId[e.id]) === "peso") for (const s of e.series) kg += (s.kg || 0) * (s.reps || 0);
    if (!byId[e.id] || tipoEj(byId[e.id]) === "hyrox") continue;
    const ahoraM = mejorDe(e.id, e.series);
    let antes = null;
    for (const h of E.historial) for (const x of h.ejercicios || []) if (x.id === e.id) { const v = mejorDe(e.id, x.series).valor; if (v !== null && (antes === null || v > antes)) antes = v; }
    if (ahoraM.valor !== null && antes !== null && ahoraM.valor > antes) records.push({ id: e.id, tipo: ahoraM.tipo, valor: ahoraM.valor });
  }
  const entrada = { fecha: fechaISO(S.inicio), nombre: S.nombre, diaId: S.diaId, inicio: S.inicio, fin: ahora, ejercicios };
  if (S.tipo) entrada.tipo = S.tipo;
  E.historial.unshift(entrada);
  if (E.historial.length > 400) E.historial.length = 400;
  E.sesion = null;
  return { entrada, resumen: { minutos: Math.round((ahora - S.inicio) / 60000), series, kg, records } };
}

// ---------- progreso ----------
const e1rm = (kg, reps) => kg > 0 && reps >= 1 && reps <= 15 ? kg * (1 + reps / 30) : null;
const kgTxt = n => String(Math.round(n * 100) / 100).replace(".", ",");
// la mejor serie hecha de cada sesión (por e1RM; sin peso, por repeticiones), de más antigua a más reciente
function serieDe(historial, id) {
  const out = [];
  for (const h of historial || []) for (const e of h.ejercicios || []) {
    if (e.id !== id) continue;
    let best = null;
    for (const s of e.series || []) {
      if (!s.hecha) continue;
      const v = e1rm(s.kg, s.reps), cand = { fecha: h.fecha, kg: s.kg, reps: s.reps, e1rm: v };
      if (!best || (v ?? -1) > (best.e1rm ?? -1) || ((v ?? -1) === (best.e1rm ?? -1) && (s.reps || 0) > (best.reps || 0))) best = cand;
    }
    if (best) out.push(best);
  }
  return out.sort((a, b) => a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : 0);
}
function record(historial, id) {
  if (!byId[id]) return null;
  let r = null;
  for (const h of historial || []) for (const e of h.ejercicios || []) if (e.id === id) for (const s of e.series || [])
    if (s.hecha && s.kg > 0 && (!r || s.kg > r.kg || (s.kg === r.kg && (s.reps || 0) > (r.reps || 0)))) r = { kg: s.kg, reps: s.reps, fecha: h.fecha };
  return r;
}
function sugerencia(E, id) {
  const ex = byId[id]; if (!ex) return null;
  const t = tipo(ex); if (t === "cardio" || t === "distancia" || t === "repsT") return null;
  let ult = null;
  for (const h of E.historial || []) { ult = (h.ejercicios || []).find(e => e.id === id); if (ult) break; }
  if (!ult || !ult.series || !ult.series.length) return null;
  let item = null;
  for (const d of E.dias || []) { item = d.items.find(i => i.id === id); if (item) break; }
  if (!item) item = Object.assign({ id }, (({ sets, reps, rest }) => ({ series: sets, reps: String(reps), descanso: rest }))(rx(ex, { goal: E.perfil ? E.perfil.objetivo : "ganar", level: String(E.perfil ? E.perfil.nivel : 2) }, ex.p[0], 0)));
  const R = rangoReps(item), S = ult.series;
  if (!S.every(s => s.hecha)) return null;
  if (t === "tiempo") {
    const obj = R.secs || 30; if (!S.every(s => (s.secs || 0) >= obj)) return null;
    const v = Math.min(...S.map(s => s.secs)) + 5; return { texto: `Sube a ${v} s`, secs: v };
  }
  const max = R.max || 12;
  if (!S.every(s => (s.reps || 0) >= max)) return null;
  if (t === "libre") { const v = Math.min(...S.map(s => s.reps)) + 1; return { texto: `Sube a ${v} repeticiones`, reps: v }; }
  const kg = Math.max(...S.map(s => s.kg || 0)); if (!(kg > 0)) return null;
  const v = kg + (ex.eq === "db" || ex.eq === "kb" ? 1 : 2.5);
  return { texto: `Sube a ${kgTxt(v)} kg`, kg: v };
}
const fechaDe = iso => { const [y, m, d] = String(iso).split("-").map(Number); return new Date(y, m - 1, d); };
// las sesiones de movilidad se apuntan aparte: no cuentan como entrenamiento ni para la racha
const esEntreno = h => h.tipo !== "movilidad";
const delMes = (historial, hoy) => { const p = fechaISO(hoy).slice(0, 7); return (historial || []).filter(h => String(h.fecha).slice(0, 7) === p); };
const entrenosMes = (historial, hoy) => delMes(historial, hoy).filter(esEntreno).length;
const movilidadMes = (historial, hoy) => delMes(historial, hoy).filter(h => !esEntreno(h)).length;
function registrarMovilidad(E, ses, inicio, fin) {
  E.historial.unshift({ fecha: fechaISO(inicio), nombre: ses.n, tipo: "movilidad", movId: ses.id, inicio, fin, ejercicios: [] });
}
const lunesDe = d => { const x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };
// entrenamientos por semana que pide el plan
const metaSemanal = E => Math.max(1, esHyrox(E) ? (+E.plan.hxDias || 0) + (+E.plan.fzDias || 0) : E.dias.length);
function rachaSemanas(E, hoy) {
  const meta = metaSemanal(E), cuenta = new Map();
  for (const h of (E.historial || []).filter(esEntreno)) { const k = fechaISO(lunesDe(fechaDe(h.fecha))); cuenta.set(k, (cuenta.get(k) || 0) + 1); }
  let lun = lunesDe(hoy), n = 0;
  if ((cuenta.get(fechaISO(lun)) || 0) >= meta) n++;
  for (;;) { lun = new Date(lun); lun.setDate(lun.getDate() - 7); if ((cuenta.get(fechaISO(lun)) || 0) >= meta) n++; else break; }
  return n;
}
const diaDeHoy = (E, hoy) => E.dias.findIndex(d => d.wd === new Date(hoy).getDay());
function proximo(E, hoy) {
  if (!E.dias.length) return null;
  for (let k = 1; k <= 7; k++) {
    const f = new Date(hoy); f.setHours(0, 0, 0, 0); f.setDate(f.getDate() + k);
    const idx = E.dias.findIndex(d => d.wd === f.getDay());
    if (idx >= 0) return { idx, fecha: f };
  }
  return null;
}

// al escribir un valor en una serie, pasa a las siguientes sin hacer que estaban vacías o tenían el valor de antes
function copiarASiguientes(series, i, campo, anterior) {
  let cambio = false;
  for (const x of series.slice(i + 1)) if (!x.hecha && (x[campo] == null || x[campo] === anterior)) { if (x[campo] !== series[i][campo]) { x[campo] = series[i][campo]; cambio = true; } }
  return cambio;
}
