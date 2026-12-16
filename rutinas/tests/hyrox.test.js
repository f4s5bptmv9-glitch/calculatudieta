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
