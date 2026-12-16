// Plan para preparar un Hyrox: datos de la carrera, plan semana a semana y tiempos.
// Esta web no tiene relación con la organización de Hyrox. Pesos según hyrox.com (diciembre de 2026).

const HX_CORRER = 1000, HX_TRAMOS = 8;
const P = (oh, om, ph, pm) => ({ open: { h: oh, m: om }, pro: { h: ph, m: pm } });
const HX_EST = [
  { id: "skierg", n: "SkiErg", ex: "hx_skierg", medida: "m", dist: 1000, pesos: null },
  { id: "empuje", n: "Empuje de trineo", ex: "hx_empuje", medida: "m", dist: 50, pesos: P("152 kg con el trineo", "102 kg con el trineo", "202 kg con el trineo", "152 kg con el trineo") },
  { id: "arrastre", n: "Arrastre de trineo", ex: "hx_arrastre", medida: "m", dist: 50, pesos: P("103 kg con el trineo", "78 kg con el trineo", "153 kg con el trineo", "103 kg con el trineo") },
  { id: "burpee", n: "Burpees con salto largo", ex: "hx_burpee", medida: "m", dist: 80, pesos: null },
  { id: "remo", n: "Remo", ex: "hx_remo", medida: "m", dist: 1000, pesos: null },
  { id: "granjero", n: "Paseo del granjero", ex: "hx_granjero", medida: "m", dist: 200, pesos: P("2 × 24 kg", "2 × 16 kg", "2 × 32 kg", "2 × 24 kg") },
  { id: "zancadas", n: "Zancadas con saco", ex: "hx_zancadas", medida: "m", dist: 100, pesos: P("saco de 20 kg", "saco de 10 kg", "saco de 30 kg", "saco de 20 kg") },
  { id: "wallball", n: "Wall balls", ex: "hx_wallball", medida: "reps", dist: 100, pesos: P("balón de 6 kg a 3 m", "balón de 4 kg a 2,7 m", "balón de 9 kg a 3 m", "balón de 6 kg a 2,7 m") },
];

// «4:35», «1:02:10», «95» (segundos), «4.35» o «4,35» (minutos y segundos) → segundos; lo demás → null
function segDe(t) {
  if (t == null) return null;
  const s = String(t).trim().replace(/[.,]/, ":");
  if (/^\d+$/.test(s)) return +s > 0 ? +s : null;
  if (!/^\d+(:\d\d){1,2}$/.test(s)) return null;
  const p = s.split(":").map(Number);
  if (p.slice(1).some(x => x > 59)) return null;
  return p.reduce((a, x) => a * 60 + x, 0) || null;
}
function fmtTiempo(s) {
  s = Math.max(0, Math.round(s));
  const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, ss = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
}

// ---------- el plan, semana a semana (se calcula siempre a partir de E.plan) ----------
const RITMO_BASE = { 4: 255, 5: 300, 6: 360, 7: 420 };
const SEM = 7 * 864e5;
const diaDe = s => (s instanceof Date ? s : fechaDe(s));
// número de la semana (de lunes a lunes) en la que cae «hasta», contando desde la de «desde» como 1
const semanasHasta = (desde, hasta) => Math.max(1, Math.round((lunesDe(diaDe(hasta)) - lunesDe(diaDe(desde))) / SEM) + 1);
function fasesDe(total) {
  if (total < 4) return Array(total).fill("puesta");
  const puesta = total < 8 ? 1 : 2, resto = total - puesta, esp = Math.ceil(resto / 2);
  return [...Array(resto - esp).fill("base"), ...Array(esp).fill("especifica"), ...Array(puesta).fill("puesta")];
}
const esDescarga = (n, fases) => n % 4 === 0 && fases[n - 1] !== "puesta";
const TIPOS_DIA = ["series", "comprometida", "estaciones", "rodaje", "estaciones2"];
const tiposDia = hx => TIPOS_DIA.slice(0, Math.min(5, Math.max(2, hx)));
function semanaSimulacro(total) {
  if (total < 8) return { medio: null, completo: null };
  const completo = total - 3, f = fasesDe(total), cand = [];
  f.forEach((x, i) => { if (x === "especifica" && i + 1 <= completo - 2) cand.push(i + 1); });
  return { medio: cand.length ? cand[Math.floor(cand.length / 2)] : null, completo };
}
const MITAD_A = ["skierg", "empuje", "arrastre", "burpee"], MITAD_B = ["remo", "granjero", "zancadas", "wallball"];
const estDe = id => HX_EST.find(e => e.id === id);
// qué hacer si falta el material: ejercicio, objetivo y aviso
const SIN = {
  empuje: { id: "zancada_m", reps: "20", nota: "Sin trineo: 20 pasos de zancadas con mancuernas en su lugar" },
  arrastre: { id: "remo_polea", reps: "12", nota: "Sin trineo: remo en polea baja pesado en su lugar" },
  skierg: { id: "jalon", reps: "15", nota: "Sin SkiErg: jalón rápido en polea en su lugar" },
};
function pesoTxt(plan, est) {
  if (!est.pesos) return "";
  const c = est.pesos[plan.cat === "pro" ? "pro" : "open"];
  return plan.sexo === "h" || plan.sexo === "m" ? c[plan.sexo] : `hombres ${c.h} · mujeres ${c.m}`;
}
// una estación como item de sesión; frac: parte de la distancia de carrera
function itemEst(plan, id, fase, series, frac, descanso, reps) {
  const est = estDe(id), falta = (plan.material === "ninguno" && SIN[id]) || (plan.material === "uno" && (id === "empuje" || id === "arrastre") && SIN[id]);
  if (falta) return { id: falta.id, series, reps: falta.reps, descanso, nota: falta.nota };
  const cant = reps || (est.medida === "reps" ? Math.round(est.dist * frac) : Math.max(10, Math.round(est.dist * frac / 5) * 5));
  const peso = pesoTxt(plan, est), nota = !peso ? "" : fase === "base" ? `Más ligero que en carrera (${peso})` : `Peso de carrera: ${peso}`;
  return est.medida === "reps" ? { id: est.ex, series, reps: cant + " repeticiones", r: cant, descanso, nota } : { id: est.ex, series, reps: cant + " m", m: cant, descanso, nota };
}
const correr = (series, m, descanso, nota) => ({ id: "hx_correr", series, reps: m + " m", m, descanso, nota });
const ETIQUETA = { series: "Carrera", comprometida: "Combinada", estaciones: "Estaciones", estaciones2: "Estaciones", rodaje: "Rodaje", simulacro: "Simulacro" };
function sesionHyrox(plan, n, k, ritmoS) {
  const total = semanasHasta(plan.creado, plan.fecha), fases = fasesDe(total), fase = fases[Math.min(n, total) - 1], sim = semanaSimulacro(total);
  const ultima = n === total, mult = (esDescarga(n, fases) && n !== sim.completo && n !== sim.medio ? 0.7 : 1) * (ultima && total > 1 ? 0.6 : 1);
  const S = x => Math.max(1, Math.round(x * mult)), r = ritmoS || RITMO_BASE[plan.ritmo] || 300;
  let tipoDia = tiposDia(plan.hxDias)[k] || "series";
  const ses = items => ({ id: `hx-${n}-${k}`, nombre: NOMBRE[tipoDia], tipoDia, etiqueta: ETIQUETA[tipoDia], fase, items });
  const NOMBRE = { series: "Series de carrera", comprometida: "Carrera combinada", estaciones: "Estaciones", estaciones2: "Estaciones", rodaje: "Rodaje suave", simulacro: n === sim.completo ? "Simulacro completo" : "Medio simulacro" };
  if (tipoDia === "series") {
    const nS = S({ base: 4, especifica: 6, puesta: 3 }[fase]), obj = fase === "base" ? r + 10 : r;
    const s = ses([correr(nS, 1000, fase === "base" ? 90 : 75, `Ritmo: ${fmtTiempo(obj)} / km`)]);
    s.resumen = `${nS} × 1 km a ${fmtTiempo(obj)}`; return s;
  }
  if (tipoDia === "comprometida" && (n === sim.completo || n === sim.medio)) {
    tipoDia = "simulacro";
    const cuantas = n === sim.completo ? 8 : 4, items = [];
    for (let i = 0; i < cuantas; i++) items.push(correr(1, 1000, 0, "Sin parar: cronometra cada parte"), itemEst(plan, HX_EST[i].id, "especifica", 1, 1, 0));
    const s = ses(items); s.resumen = `${cuantas} × (1 km + estación), como en carrera`; return s;
  }
  if (tipoDia === "comprometida") {
    const rondas = S({ base: 3, especifica: 4, puesta: 2 }[fase]), items = [];
    for (let i = 0; i < rondas; i++) {
      const est = HX_EST[(n - 1 + i) % 8];
      items.push(correr(1, 1000, 0, "Directo a la estación, sin descanso"), itemEst(plan, est.id, fase, 1, fase === "base" ? 0.5 : 1, 90));
    }
    const s = ses(items); s.resumen = `${rondas} rondas: 1 km + estación`; return s;
  }
  if (tipoDia === "estaciones" || tipoDia === "estaciones2") {
    const mitad = (n % 2 === 1) === (tipoDia === "estaciones") ? MITAD_A : MITAD_B, nS = S({ base: 3, especifica: 4, puesta: 2 }[fase]);
    const s = ses(mitad.map(id => itemEst(plan, id, fase, nS, 0.25, 60, id === "wallball" ? 20 : 0)));
    s.resumen = mitad.map(id => estDe(id).n).join(", "); return s;
  }
  const min = Math.max(15, Math.round({ base: 30, especifica: 45, puesta: 25 }[fase] * mult));
  const s = ses([{ id: "hx_correr", series: 1, reps: min + " min", min, descanso: 0, nota: `Suave: ritmo ${fmtTiempo(r + 60)} / km` }]);
  s.resumen = `${min} min suaves`; return s;
}
function planHyrox(plan, hoy, ritmoS) {
  const total = semanasHasta(plan.creado, plan.fecha), fases = fasesDe(total), sim = semanaSimulacro(total);
  const actual = Math.min(total, semanasHasta(plan.creado, hoy)), faltan = Math.max(0, Math.round((lunesDe(diaDe(plan.fecha)) - lunesDe(hoy)) / SEM));
  const semanas = fases.map((fase, i) => {
    const n = i + 1;
    return { n, fase, descarga: esDescarga(n, fases) && n !== sim.completo && n !== sim.medio, sesiones: tiposDia(plan.hxDias).map((_, k) => sesionHyrox(plan, n, k, ritmoS)) };
  });
  return { total, actual, fases, semanas, faltan, pasada: fechaISO(hoy) > plan.fecha };
}
// reparte los días de la semana: Hyrox y fuerza alternados, sin dos de fuerza seguidos si se puede
function repartir(hx, fz) {
  const total = Math.min(6, hx + fz), dias = WEEK[total] || [1], esF = new Set();
  // fuerza repartida a lo largo de la semana para que no caigan juntos
  for (let j = 0; j < fz; j++) esF.add(Math.min(total - 1, Math.round((j + 0.5) * total / fz - 0.5)));
  const c = { hyrox: 0, fuerza: 0 };
  return dias.map((wd, i) => { const tipo = esF.has(i) ? "fuerza" : "hyrox"; return { wd, tipo, k: c[tipo]++ }; });
}
// segundos por km: media de las 3 últimas series de carrera apuntadas (de 400 m a 2 km), o lo que dijo al crear el plan
function ritmoActual(E) {
  const v = [];
  for (const h of E.historial || []) for (const e of h.ejercicios || []) if (e.id === "hx_correr") for (const s of e.series || []) {
    if (v.length >= 3) break;
    const secs = typeof s.secs === "number" ? s.secs : null, m = typeof s.m === "number" ? s.m : null;
    if (secs > 0 && m >= 400 && m <= 2000) { const k = secs * 1000 / m; if (k >= 150 && k <= 900) v.push(k); }
  }
  return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : RITMO_BASE[E.plan && E.plan.ritmo] || 300;
}

// ---------- cambiar de plan y qué toca ----------
function ponerHyrox(E, params, hoy) {
  const era = esHyrox(E);
  if (!era) E.guardadas = Object.assign({}, E.guardadas, { fuerza: JSON.parse(JSON.stringify({ dias: E.dias, perfil: E.perfil })) });
  const fz = Math.max(0, Math.min(3, +params.fzDias || 0)), hx = Math.max(2, Math.min(5, +params.hxDias || 2));
  const semana = repartir(hx, Math.min(fz, 6 - hx)), huecos = semana.filter(x => x.tipo === "fuerza");
  if (!(era && E.dias.length === huecos.length)) {
    if (!huecos.length) { E.dias = []; E.perfil = null; }
    else {
      const perfil = { lugar: "gym", objetivo: "fuerza", dias: huecos.length === 1 ? 3 : huecos.length, tiempo: 60, nivel: +params.nivel || 1 };
      const gen = generar(perfil);
      E.dias = huecos.length === 1 ? [gen[2]] : gen;
      E.perfil = Object.assign(perfil, { dias: huecos.length });
    }
  }
  E.dias.forEach((d, i) => { d.wd = huecos[i].wd; });
  E.plan = Object.assign({}, params, { tipo: "hyrox", hxDias: hx, fzDias: huecos.length, creado: era && E.plan.creado ? E.plan.creado : fechaISO(hoy), semana, final: era ? E.plan.final || null : null });
  return E.plan;
}
function ponerFuerza(E) {
  const g = E.guardadas && E.guardadas.fuerza;
  E.plan = { tipo: "fuerza" };
  E.dias = g ? g.dias : []; E.perfil = g ? g.perfil : null;
  if (E.guardadas) delete E.guardadas.fuerza;
}
// null (descanso) | { tipo: "fuerza", idx } | { tipo: "hyrox", sesion, n }
function queToca(E, fecha) {
  if (!esHyrox(E)) { const idx = diaDeHoy(E, fecha); return idx >= 0 ? { tipo: "fuerza", idx } : null; }
  const P = E.plan, x = (P.semana || []).find(s => s.wd === new Date(fecha).getDay());
  if (!x || fechaISO(fecha) > P.fecha) return null;
  if (x.tipo === "fuerza") { const idx = E.dias.findIndex(d => d.wd === x.wd); return idx >= 0 ? { tipo: "fuerza", idx } : null; }
  const n = Math.min(semanasHasta(P.creado, P.fecha), semanasHasta(P.creado, fecha));
  return { tipo: "hyrox", n, sesion: sesionHyrox(P, n, x.k, ritmoActual(E)) };
}
function proximoToca(E, hoy) {
  for (let k = 1; k <= 7; k++) {
    const f = new Date(hoy); f.setHours(0, 0, 0, 0); f.setDate(f.getDate() + k);
    const toca = queToca(E, f); if (toca) return { toca, fecha: f };
  }
  return null;
}

// ---------- tiempos y tiempo estimado ----------
const segOk = s => s && s.hecha && typeof s.secs === "number" && s.secs > 0 && Number.isFinite(s.secs);
// mejor tiempo de cada estación hecha entera (distancia o repeticiones de carrera)
function mejoresEstaciones(historial) {
  return HX_EST.map(est => {
    let m = null;
    for (const h of historial || []) for (const e of h.ejercicios || []) if (e.id === est.ex) for (const s of e.series || []) {
      const hecho = est.medida === "reps" ? s.reps >= est.dist : s.m >= est.dist;
      if (segOk(s) && hecho && (m === null || s.secs < m)) m = s.secs;
    }
    return { est, secs: m };
  });
}
// ritmo medio por km en las series de carrera de cada sesión, de la más antigua a la más reciente
function ritmosSeries(historial) {
  const out = [];
  for (const h of historial || []) {
    const v = [];
    for (const e of h.ejercicios || []) if (e.id === "hx_correr") for (const s of e.series || []) if (segOk(s) && s.m >= 400 && s.m <= 2000) { const k = s.secs * 1000 / s.m; if (k >= 150 && k <= 900) v.push(k); }
    if (v.length) out.push({ fecha: h.fecha, secs: Math.round(v.reduce((a, b) => a + b, 0) / v.length) });
  }
  return out.reverse();
}
// segundos de referencia por estación según la experiencia (estimación, no datos oficiales)
const HX_REF = {
  1: { skierg: 300, empuje: 240, arrastre: 300, burpee: 330, remo: 300, granjero: 150, zancadas: 330, wallball: 420 },
  2: { skierg: 270, empuje: 180, arrastre: 220, burpee: 270, remo: 270, granjero: 120, zancadas: 270, wallball: 330 },
  3: { skierg: 240, empuje: 130, arrastre: 160, burpee: 210, remo: 240, granjero: 100, zancadas: 210, wallball: 270 },
};
function tiempoEstimado(E) {
  const ref = HX_REF[E.plan && E.plan.nivel] || HX_REF[2];
  for (const h of E.historial || []) {
    const medio = h.nombre === "Medio simulacro";
    if (h.tipo !== "hyrox" || !(medio || h.nombre === "Simulacro completo")) continue;
    // solo vale un simulacro acabado: cada tramo y cada estación con su tiempo;
    // una estación hecha con su alternativa (sin trineo o sin SkiErg) cuenta con el tiempo de referencia
    let t = 0, partes = 0;
    for (const e of h.ejercicios || []) {
      const sin = Object.keys(SIN).find(k => SIN[k].id === e.id);
      if (sin) { if ((e.series || []).some(s => s && s.hecha)) { t += ref[sin]; partes++; } continue; }
      for (const s of e.series || []) if (segOk(s)) { t += s.secs; partes++; }
    }
    if (partes >= (medio ? 8 : 16)) return { secs: Math.round(t * (medio ? 2 : 1)), fuente: "simulacro", fecha: h.fecha, medio };
  }
  return { secs: Math.round(HX_TRAMOS * ritmoActual(E) * 1.08 + Object.values(ref).reduce((a, b) => a + b, 0) + HX_TRAMOS * 30), fuente: "inicial" };
}
