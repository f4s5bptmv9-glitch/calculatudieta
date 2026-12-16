const test = require("node:test"), assert = require("node:assert");
const { cargar } = require("./cargar.js");
const G = cargar("ejercicios.js", "datos.js", "movilidad.js", "hyrox.js");
const plano = x => JSON.parse(JSON.stringify(x));

test("ocho estaciones en orden", () => {
  assert.deepStrictEqual(plano(G.HX_EST.map(e => e.ex)), ["hx_skierg", "hx_empuje", "hx_arrastre", "hx_burpee", "hx_remo", "hx_granjero", "hx_zancadas", "hx_wallball"]);
  assert.deepStrictEqual(plano(G.HX_EST.map(e => e.dist)), [1000, 50, 50, 80, 1000, 200, 100, 100]);
  assert.strictEqual(G.HX_EST[7].medida, "reps");
  assert.strictEqual(G.HX_CORRER, 1000); assert.strictEqual(G.HX_TRAMOS, 8);
});

test("pesos completos", () => {
  for (const e of G.HX_EST) if (e.pesos) for (const c of ["open", "pro"]) for (const s of ["h", "m"]) assert.ok(typeof e.pesos[c][s] === "string" && e.pesos[c][s].length, e.id + c + s);
  assert.ok(G.HX_EST[1].pesos.open.h.includes("152"));
  assert.ok(G.HX_EST[1].pesos.pro.h.includes("202"));
});

test("segDe entiende tiempos", () => {
  const casos = { "4:35": 275, "1:02:10": 3730, "95": 95, "4.35": 275, "4,35": 275, " 4:35 ": 275, "0:59": 59 };
  for (const [t, s] of Object.entries(casos)) assert.strictEqual(G.segDe(t), s, t);
  for (const t of ["", "abc", "4:5", "4:75", "-3", null, undefined, "1:2:3:4"]) assert.strictEqual(G.segDe(t), null, String(t));
});

test("fmtTiempo", () => {
  assert.strictEqual(G.fmtTiempo(275), "4:35");
  assert.strictEqual(G.fmtTiempo(3730), "1:02:10");
  assert.strictEqual(G.fmtTiempo(5), "0:05");
});

// ---------- plan semana a semana ----------
const PLAN = (o = {}) => Object.assign({ tipo: "hyrox", fecha: "2027-03-06", cat: "open", sexo: "h", hxDias: 3, fzDias: 2, material: "ambos", ritmo: 5, nivel: 2, creado: "2026-12-14" }, o);
const cuenta = (arr, x) => arr.filter(y => y === x).length;

test("semanas hasta la carrera", () => {
  assert.strictEqual(G.semanasHasta("2026-12-14", "2027-03-06"), 12);
  assert.strictEqual(G.semanasHasta("2026-12-16", "2026-12-19"), 1);
  assert.strictEqual(G.semanasHasta("2026-12-16", "2026-12-01"), 1);
});

test("fases", () => {
  const f12 = plano(G.fasesDe(12));
  assert.deepStrictEqual([cuenta(f12, "base"), cuenta(f12, "especifica"), cuenta(f12, "puesta")], [5, 5, 2]);
  assert.deepStrictEqual(f12.slice(0, 5), Array(5).fill("base")); assert.deepStrictEqual(f12.slice(10), ["puesta", "puesta"]);
  const f6 = plano(G.fasesDe(6));
  assert.deepStrictEqual([cuenta(f6, "base"), cuenta(f6, "especifica"), cuenta(f6, "puesta")], [2, 3, 1]);
  assert.deepStrictEqual(plano(G.fasesDe(3)), ["puesta", "puesta", "puesta"]);
});

test("descargas", () => {
  const f = G.fasesDe(12);
  assert.ok(G.esDescarga(4, f)); assert.ok(G.esDescarga(8, f)); assert.ok(!G.esDescarga(12, f)); assert.ok(!G.esDescarga(5, f));
});

test("tipos de día", () => {
  assert.deepStrictEqual(plano(G.tiposDia(2)), ["series", "comprometida"]);
  assert.deepStrictEqual(plano(G.tiposDia(3)), ["series", "comprometida", "estaciones"]);
  assert.deepStrictEqual(plano(G.tiposDia(4)), ["series", "comprometida", "estaciones", "rodaje"]);
  assert.deepStrictEqual(plano(G.tiposDia(5)), ["series", "comprometida", "estaciones", "rodaje", "estaciones2"]);
});

test("simulacros", () => {
  const s12 = G.semanaSimulacro(12), f = G.fasesDe(12);
  assert.strictEqual(s12.completo, 9);
  assert.strictEqual(f[s12.medio - 1], "especifica"); assert.ok(s12.medio < s12.completo - 1);
  assert.deepStrictEqual(plano(G.semanaSimulacro(6)), { medio: null, completo: null });
});

test("sesión de series", () => {
  const base = G.sesionHyrox(PLAN(), 1, 0, 300), esp = G.sesionHyrox(PLAN(), 7, 0, 300);
  assert.strictEqual(base.tipoDia, "series"); assert.strictEqual(base.items[0].id, "hx_correr");
  assert.strictEqual(base.items[0].series, 4); assert.strictEqual(esp.items[0].series, 6);
  assert.strictEqual(base.items[0].m, 1000);
  assert.ok(base.items[0].nota.includes("5:10")); assert.ok(esp.items[0].nota.includes("5:00"));
  assert.strictEqual(G.sesionHyrox(PLAN(), 4, 0, 300).items[0].series, 3); // descarga: 4 × 0,7
  assert.strictEqual(base.id, "hx-1-0");
});

test("comprometida en semana de simulacro completo", () => {
  const s = G.sesionHyrox(PLAN(), 9, 1, 300);
  assert.strictEqual(s.tipoDia, "simulacro");
  assert.strictEqual(s.items.length, 16);
  assert.deepStrictEqual(plano(s.items.filter((_, i) => i % 2 === 1).map(x => x.id)), plano(G.HX_EST.map(e => e.ex)));
  assert.ok(s.items.filter((_, i) => i % 2 === 0).every(x => x.id === "hx_correr" && x.m === 1000));
  assert.strictEqual(s.items[1].m, 1000); assert.strictEqual(s.items[15].reps, "100 repeticiones");
  const medio = G.sesionHyrox(PLAN(), G.semanaSimulacro(12).medio, 1, 300);
  assert.strictEqual(medio.items.length, 8);
});

test("sin material", () => {
  for (let n = 1; n <= 12; n++) for (let k = 0; k < 3; k++) {
    const ids = G.sesionHyrox(PLAN({ material: "ninguno" }), n, k, 300).items.map(x => x.id);
    for (const no of ["hx_empuje", "hx_arrastre", "hx_skierg"]) assert.ok(!ids.includes(no), n + "/" + k + " " + no);
    const uno = G.sesionHyrox(PLAN({ material: "uno" }), n, k, 300).items.map(x => x.id);
    for (const no of ["hx_empuje", "hx_arrastre"]) assert.ok(!uno.includes(no), n + "/" + k + " " + no);
  }
  const s = G.sesionHyrox(PLAN({ material: "ninguno" }), 9, 1, 300);
  assert.ok(s.items[3].nota.startsWith("Sin trineo"));
});

test("pesos según categoría", () => {
  const nota = o => G.sesionHyrox(PLAN(o), 9, 1, 300).items[3].nota; // empuje de trineo en el simulacro
  assert.ok(nota({}).includes("152")); assert.ok(nota({ cat: "pro", sexo: "m" }).includes("152"));
  assert.ok(nota({ cat: "pro", sexo: "h" }).includes("202")); assert.ok(nota({ sexo: "m" }).includes("102"));
  const ambos = nota({ sexo: "" }); assert.ok(ambos.includes("152") && ambos.includes("102"));
  assert.ok(nota({ cat: "relevos", sexo: "m" }).includes("102"));
});

test("repartir", () => {
  const r = G.repartir(3, 2);
  assert.deepStrictEqual(plano(r.map(x => x.tipo)), ["hyrox", "fuerza", "hyrox", "fuerza", "hyrox"]);
  assert.strictEqual(new Set(r.map(x => x.wd)).size, 5);
  assert.deepStrictEqual(plano(r.map(x => x.k)), [0, 0, 1, 1, 2]);
  assert.deepStrictEqual(plano(G.repartir(2, 0).map(x => x.wd)), [1, 4]);
  const r6 = G.repartir(5, 1); assert.strictEqual(r6.length, 6); assert.strictEqual(r6.filter(x => x.tipo === "fuerza").length, 1);
});

test("plan con fecha pasada o cercana", () => {
  const P = G.planHyrox(PLAN({ creado: "2026-12-14", fecha: "2026-12-15" }), new Date(2026, 11, 16));
  assert.strictEqual(P.pasada, true); assert.strictEqual(P.total, 1); assert.strictEqual(P.actual, 1);
  const Q = G.planHyrox(PLAN({ creado: "2026-12-14", fecha: "2026-12-26" }), new Date(2026, 11, 16));
  assert.strictEqual(Q.pasada, false); assert.ok(Q.fases.every(f => f === "puesta")); assert.strictEqual(Q.faltan, 1);
  const R = G.planHyrox(PLAN(), new Date(2027, 0, 20));
  assert.strictEqual(R.total, 12); assert.strictEqual(R.actual, 6); assert.strictEqual(R.semanas.length, 12);
  assert.strictEqual(R.semanas[0].sesiones.length, 3); assert.strictEqual(R.semanas[3].descarga, true);
});

test("ritmo actual", () => {
  const E = { plan: PLAN(), historial: [] };
  assert.strictEqual(G.ritmoActual(E), 300);
  const ser = (secs, m = 1000) => ({ secs, m, hecha: true });
  E.historial = [
    { tipo: "hyrox", ejercicios: [{ id: "hx_correr", series: [ser(280), ser(null), ser("basura")] }] },
    { tipo: "hyrox", ejercicios: [{ id: "hx_correr", series: [ser(290), ser(145, 500)] }] },
    { tipo: "hyrox", ejercicios: [{ id: "hx_correr", series: [ser(400)] }] },
  ];
  assert.strictEqual(G.ritmoActual(E), 287); // las tres últimas válidas: 280, 290 y 500 m en 145 s (290)
});

// ---------- estado: fuerza o Hyrox ----------
const { almacen } = require("./cargar.js");
const PARAMS = (o = {}) => Object.assign({ tipo: "hyrox", fecha: "2027-03-06", cat: "open", sexo: "h", hxDias: 3, fzDias: 2, material: "ambos", ritmo: 5, nivel: 2 }, o);
const HOY4 = new Date(2026, 11, 16, 10); // miércoles
function conFuerza() {
  const E = G.estadoVacio();
  E.perfil = { lugar: "casa", objetivo: "forma", dias: 3, tiempo: 45, nivel: 1 };
  E.dias = G.generar(E.perfil);
  E.historial = [{ fecha: "2026-12-10", nombre: "X", inicio: 1, fin: 2, ejercicios: [] }];
  return E;
}

test("fuerza a hyrox y vuelta", () => {
  const E = conFuerza(), antes = plano({ dias: E.dias, perfil: E.perfil, historial: E.historial });
  G.ponerHyrox(E, PARAMS(), HOY4);
  assert.strictEqual(E.plan.tipo, "hyrox"); assert.strictEqual(E.plan.creado, "2026-12-16");
  assert.strictEqual(E.dias.length, 2);
  G.ponerFuerza(E);
  assert.deepStrictEqual(plano(E.plan), { tipo: "fuerza" });
  assert.deepStrictEqual(plano({ dias: E.dias, perfil: E.perfil, historial: E.historial }), antes);
  const V = G.estadoVacio(); G.ponerHyrox(V, PARAMS(), HOY4); G.ponerFuerza(V);
  assert.strictEqual(V.dias.length, 0); assert.strictEqual(V.perfil, null);
});

test("hyrox con 1, 2 y 3 días de fuerza", () => {
  for (const fz of [0, 1, 2, 3]) {
    const E = G.estadoVacio(); G.ponerHyrox(E, PARAMS({ fzDias: fz }), HOY4);
    assert.strictEqual(E.dias.length, fz, "fz " + fz);
    const huecos = E.plan.semana.filter(x => x.tipo === "fuerza");
    assert.deepStrictEqual(plano(E.dias.map(d => d.wd)), plano(huecos.map(x => x.wd)));
  }
  const E = G.estadoVacio(); G.ponerHyrox(E, PARAMS({ fzDias: 1 }), HOY4);
  assert.strictEqual(E.dias[0].nombre, "Cuerpo completo y cardio");
});

test("cambiar datos conserva los días de fuerza", () => {
  const E = G.estadoVacio(); G.ponerHyrox(E, PARAMS(), HOY4);
  E.dias[0].items[0].series = 9;
  const mios = plano(E.dias.map(d => d.items));
  G.ponerHyrox(E, PARAMS({ fecha: "2027-04-10", hxDias: 2 }), HOY4);
  assert.deepStrictEqual(plano(E.dias.map(d => d.items)), mios);
  assert.deepStrictEqual(plano(E.dias.map(d => d.wd)), plano(E.plan.semana.filter(x => x.tipo === "fuerza").map(x => x.wd)));
  assert.strictEqual(E.plan.creado, "2026-12-16");
  G.ponerHyrox(E, PARAMS({ fzDias: 1 }), HOY4);
  assert.strictEqual(E.dias.length, 1);
});

test("estado viejo sin plan es fuerza", () => {
  const S = almacen(); S.setItem("higea-rutina-v2", JSON.stringify({ v: 2, perfil: null, dias: [], sesion: null, historial: [], prefs: {} }));
  const E = G.cargarEstado(S);
  assert.deepStrictEqual(plano(E.plan), { tipo: "fuerza" }); assert.deepStrictEqual(plano(E.guardadas), {});
});

test("qué toca hoy en hyrox", () => {
  const E = G.estadoVacio(); G.ponerHyrox(E, PARAMS(), HOY4); // L H · M F · X H · J F · V H
  const lun = G.queToca(E, new Date(2026, 11, 14)), mar = G.queToca(E, new Date(2026, 11, 15)), dom = G.queToca(E, new Date(2026, 11, 20));
  assert.strictEqual(lun.tipo, "hyrox"); assert.strictEqual(lun.sesion.id, "hx-1-0");
  assert.strictEqual(mar.tipo, "fuerza"); assert.strictEqual(mar.idx, 0);
  assert.strictEqual(dom, null);
  const p = G.proximoToca(E, new Date(2026, 11, 20));
  assert.strictEqual(p.toca.tipo, "hyrox"); assert.strictEqual(p.toca.sesion.id, "hx-2-0"); assert.strictEqual(p.fecha.getDate(), 21);
  const F = conFuerza(); assert.deepStrictEqual(plano(G.queToca(F, new Date(2026, 11, 14))), { tipo: "fuerza", idx: 0 });
});

test("racha con meta hyrox", () => {
  const E = G.estadoVacio(); G.ponerHyrox(E, PARAMS(), HOY4);
  assert.strictEqual(G.metaSemanal(E), 5);
  E.historial = ["2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17"].map(f => ({ fecha: f, tipo: "hyrox", ejercicios: [] }));
  assert.strictEqual(G.rachaSemanas(E, HOY4), 0);
  E.historial.push({ fecha: "2026-12-18", tipo: "fuerza", ejercicios: [] });
  assert.strictEqual(G.rachaSemanas(E, HOY4), 1);
});

test("puente con la dieta en hyrox", () => {
  const E = G.estadoVacio(); G.ponerHyrox(E, PARAMS(), HOY4);
  const S = almacen(); G.guardar(S, E);
  const v1 = JSON.parse(S.getItem("ctd-rutina-v1"));
  assert.deepStrictEqual(v1.weekdays, [1, 2, 3, 4, 5]);
  assert.strictEqual(v1.names[0], "Hyrox"); assert.strictEqual(v1.names[1], E.dias[0].nombre);
});

test("sesión hyrox se apunta con tipo", () => {
  const E = G.estadoVacio(); G.ponerHyrox(E, PARAMS(), HOY4);
  const ses = G.sesionHyrox(E.plan, 1, 0, 300);
  const S = G.iniciarDia(E, ses, 1000, { tipo: "hyrox" });
  assert.strictEqual(S.tipo, "hyrox"); assert.strictEqual(S.diaId, "hx-1-0");
  assert.strictEqual(S.ej[0].series.length, 4); assert.strictEqual(S.ej[0].series[0].m, 1000);
  Object.assign(S.ej[0].series[0], { secs: 290, hecha: true });
  const r = G.terminar(E, 600000);
  assert.strictEqual(r.entrada.tipo, "hyrox"); assert.strictEqual(r.entrada.ejercicios[0].series[0].m, 1000);
  assert.strictEqual(r.entrada.ejercicios[0].series[0].secs, 290);
});

// ---------- tiempos ----------
const S_ = (secs, extra = {}) => Object.assign({ secs, m: null, reps: null, hecha: true }, extra);
test("mejores estaciones solo a distancia completa", () => {
  const H = [
    { tipo: "hyrox", fecha: "2026-12-20", ejercicios: [{ id: "hx_skierg", series: [S_(250, { m: 1000 }), S_(60, { m: 250 })] }, { id: "hx_wallball", series: [S_(300, { reps: 100 }), S_(50, { reps: 20 })] }] },
    { tipo: "hyrox", fecha: "2026-12-10", ejercicios: [{ id: "hx_skierg", series: [S_(270, { m: 1000 }), S_(240, { m: 1000, hecha: false })] }] },
  ];
  const M = G.mejoresEstaciones(H);
  assert.strictEqual(M.length, 8); assert.strictEqual(M[0].est.id, "skierg");
  assert.strictEqual(M[0].secs, 250); assert.strictEqual(M[7].secs, 300); assert.strictEqual(M[1].secs, null);
});

test("ritmos por sesión", () => {
  const H = [
    { tipo: "hyrox", fecha: "2026-12-20", ejercicios: [{ id: "hx_correr", series: [S_(280, { m: 1000 }), S_(300, { m: 1000 })] }] },
    { tipo: "movilidad", fecha: "2026-12-19", ejercicios: [] },
    { tipo: "hyrox", fecha: "2026-12-10", ejercicios: [{ id: "hx_correr", series: [S_(160, { m: 500 })] }] },
  ];
  assert.deepStrictEqual(plano(G.ritmosSeries(H)), [{ fecha: "2026-12-10", secs: 320 }, { fecha: "2026-12-20", secs: 290 }]);
});

test("estimación inicial sin simulacros", () => {
  const E = { plan: PLAN({ ritmo: 5, nivel: 2 }), historial: [] };
  const t = G.tiempoEstimado(E);
  assert.strictEqual(t.fuente, "inicial"); assert.ok(t.secs > 3600 && t.secs < 9000, String(t.secs));
  assert.ok(G.tiempoEstimado({ plan: PLAN({ ritmo: 7, nivel: 1 }), historial: [] }).secs > t.secs);
});

test("estimación del último simulacro", () => {
  const E = { plan: PLAN(), historial: [
    { tipo: "hyrox", nombre: "Medio simulacro", fecha: "2027-01-20", ejercicios: [{ id: "hx_correr", series: Array.from({ length: 8 }, () => S_(250)) }] },
    { tipo: "hyrox", nombre: "Simulacro completo", fecha: "2027-01-10", ejercicios: [{ id: "hx_correr", series: Array.from({ length: 15 }, () => S_(280)) }, { id: "hx_skierg", series: [S_(280), S_(99, { hecha: false })] }] },
  ] };
  assert.deepStrictEqual(plano(G.tiempoEstimado(E)), { secs: 4000, fuente: "simulacro", fecha: "2027-01-20", medio: true });
  E.historial.shift();
  assert.deepStrictEqual(plano(G.tiempoEstimado(E)), { secs: 4480, fuente: "simulacro", fecha: "2027-01-10", medio: false });
});

test("datos rotos no dan NaN", () => {
  const H = [{ tipo: "hyrox", nombre: "Simulacro completo", fecha: "2027-01-10" }, { tipo: "hyrox", fecha: "x", ejercicios: [{ id: "hx_correr", series: [S_(null, { m: null }), S_("4:30", { m: 1000 }), {}] }, { id: "hx_skierg" }] }];
  const E = { plan: PLAN(), historial: H };
  for (const v of [G.tiempoEstimado(E).secs, ...G.mejoresEstaciones(H).map(x => x.secs ?? 0), ...G.ritmosSeries(H).map(x => x.secs), G.ritmoActual(E)]) assert.ok(Number.isFinite(v), String(v));
  assert.strictEqual(G.tiempoEstimado(E).fuente, "inicial");
});

// ---------- arreglos de la revisión final ----------
test("simulacro a medias no da la estimación", () => {
  const E = { plan: PLAN(), historial: [{ tipo: "hyrox", nombre: "Simulacro completo", fecha: "2027-01-10", ejercicios: [{ id: "hx_correr", series: [S_(280, { m: 1000 })] }] }] };
  assert.strictEqual(G.tiempoEstimado(E).fuente, "inicial");
});

test("simulacro con alternativas cuenta su tiempo de referencia", () => {
  const ej = [];
  for (let i = 0; i < 8; i++) {
    ej.push({ id: "hx_correr", series: [S_(300, { m: 1000 })] });
    const est = G.HX_EST[i], sin = { skierg: "jalon", empuje: "zancada_m", arrastre: "remo_polea" }[est.id];
    ej.push(sin ? { id: sin, series: [{ kg: 20, reps: 12, secs: null, hecha: true }] } : { id: est.ex, series: [S_(200, { m: est.dist, reps: est.dist })] });
  }
  const E = { plan: PLAN({ nivel: 2 }), historial: [{ tipo: "hyrox", nombre: "Simulacro completo", fecha: "2027-01-10", ejercicios: ej }] };
  const R = G.HX_REF[2];
  assert.deepStrictEqual(plano(G.tiempoEstimado(E)), { secs: 8 * 300 + 5 * 200 + R.skierg + R.empuje + R.arrastre, fuente: "simulacro", fecha: "2027-01-10", medio: false });
});

test("el rodaje no entra en el ritmo de las series", () => {
  const E = G.estadoVacio(); G.ponerHyrox(E, PARAMS({ hxDias: 4 }), HOY4);
  E.historial = [{ fecha: "2026-12-10", tipo: "hyrox", ejercicios: [{ id: "hx_correr", series: [S_(290, { m: 1000 })] }] }];
  const S = G.iniciarDia(E, { id: "r", nombre: "Rodaje", items: [{ id: "hx_correr", series: 1, reps: "30 min", min: 30, descanso: 0 }] }, 1000, { tipo: "hyrox" });
  assert.strictEqual(S.ej[0].series[0].m, null);
  const H = [{ fecha: "2026-12-12", tipo: "hyrox", ejercicios: [{ id: "hx_correr", series: [S_(1800, { m: 1000 })] }] }, ...E.historial];
  assert.deepStrictEqual(plano(G.ritmosSeries(H)), [{ fecha: "2026-12-10", secs: 290 }]);
});

test("repartir no junta días de fuerza si se puede", () => {
  const t = (h, f) => G.repartir(h, f).map(x => x.tipo[0]).join("");
  assert.strictEqual(t(2, 3), "fhfhf"); assert.strictEqual(t(3, 3), "hfhfhf"); assert.strictEqual(t(3, 2), "hfhfh");
  assert.strictEqual(t(2, 2), "hfhf"); assert.strictEqual(t(2, 1), "hfh"); assert.strictEqual(t(5, 1).split("f").length, 2);
});
