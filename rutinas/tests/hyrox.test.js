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
