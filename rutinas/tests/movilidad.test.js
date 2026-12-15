const test = require("node:test"), assert = require("node:assert");
const { cargar } = require("./cargar.js");
const G = cargar("ejercicios.js", "datos.js", "movilidad.js");
const plano = x => JSON.parse(JSON.stringify(x));
const it = (...ids) => ({ items: ids.map(id => ({ id })) });

test("todas las sesiones usan ejercicios de movilidad que existen", () => {
  const todas = [...G.SESIONES_MOV, ...Object.values(G.CALENT_MOV)];
  assert.strictEqual(G.SESIONES_MOV.length, 5);
  for (const s of todas) for (const [id] of s.items) assert.ok(G.byId[id] && G.byId[id].k === "movilidad", s.id + ": " + id);
});

test("duraciones", () => {
  const objetivo = { cadera: 15, hombros: 12, completo: 20, correr: 10, espalda: 10 };
  for (const s of G.SESIONES_MOV) assert.ok(Math.abs(G.duracionMin(s) - objetivo[s.id]) <= 3, s.id + " " + G.duracionMin(s));
  for (const s of Object.values(G.CALENT_MOV)) assert.ok(G.duracionMin(s) >= 5 && G.duracionMin(s) <= 8, s.id + " " + G.duracionMin(s));
});

test("pasos parten los de un lado", () => {
  const P = G.pasosDe({ items: [["mov_flexor", 30], ["mov_balanceo"], ["no_existe"]] });
  assert.deepStrictEqual(plano(P.map(p => [p.id, p.lado, p.secs])), [["mov_flexor", "izq", 30], ["mov_flexor", "der", 30], ["mov_balanceo", "", G.byId.mov_balanceo.seg]]);
});

test("calentamiento según el día", () => {
  assert.strictEqual(G.calentamientoPara(it("press_banca", "remo_barra", "curl")).id, "sup");
  assert.strictEqual(G.calentamientoPara(it("sentadilla", "peso_muerto", "talones")).id, "inf");
  assert.strictEqual(G.calentamientoPara(it("sentadilla", "press_banca", "remo_barra", "peso_muerto")).id, "full");
  assert.strictEqual(G.calentamientoPara({ items: [] }).id, "full");
  assert.strictEqual(G.calentamientoPara(it("no_existe")).id, "full");
  assert.strictEqual(G.calentamientoPara(null).id, "full");
});

const P2 = [{ id: "mov_perro", nombre: "A", secs: 30, lado: "" }, { id: "mov_nino", nombre: "B", secs: 30, lado: "" }];
test("guía por la hora real", () => {
  const t0 = 1e6, g = G.guiaNueva(P2, t0);
  let r = G.guiaTick(g, t0 + 4000);
  assert.strictEqual(r.cambio, false); assert.strictEqual(g.fase, "prep"); assert.strictEqual(G.guiaResto(g, t0 + 4000), 1);
  r = G.guiaTick(g, t0 + 6000);
  assert.strictEqual(r.cambio, true); assert.strictEqual(g.fase, "trabajo"); assert.strictEqual(g.i, 0); assert.strictEqual(G.guiaResto(g, t0 + 6000), 29);
  r = G.guiaTick(g, t0 + 200000);
  assert.strictEqual(r.cambio, true); assert.strictEqual(r.terminado, true);
  r = G.guiaTick(g, t0 + 201000);
  assert.strictEqual(r.cambio, false); assert.strictEqual(r.terminado, true);
});

test("pausa congela", () => {
  const t0 = 1e6, g = G.guiaNueva(P2, t0);
  G.guiaTick(g, t0 + 6000); // trabajo del 0, acaba en t0+35s
  G.guiaPausar(g, t0 + 10000);
  const r = G.guiaTick(g, t0 + 100000);
  assert.strictEqual(r.cambio, false); assert.strictEqual(g.fase, "trabajo"); assert.strictEqual(G.guiaResto(g, t0 + 100000), 25);
  G.guiaSeguir(g, t0 + 100000);
  assert.strictEqual(G.guiaResto(g, t0 + 110000), 15);
});

test("saltar y anterior", () => {
  const t0 = 1e6, g = G.guiaNueva(P2, t0);
  G.guiaSaltar(g, t0 + 1000);
  assert.strictEqual(g.i, 1); assert.strictEqual(g.fase, "trabajo"); assert.strictEqual(G.guiaResto(g, t0 + 1000), 30);
  G.guiaAnterior(g, t0 + 5000);
  assert.strictEqual(g.i, 0); assert.strictEqual(g.fase, "trabajo"); assert.strictEqual(G.guiaResto(g, t0 + 5000), 30);
  G.guiaAnterior(g, t0 + 6000);
  assert.strictEqual(g.i, 0); assert.strictEqual(G.guiaResto(g, t0 + 6000), 30);
  G.guiaSaltar(g, t0 + 7000); const r = G.guiaSaltar(g, t0 + 8000);
  assert.strictEqual(r.terminado, true);
});
