const test = require("node:test"), assert = require("node:assert");
const { cargar } = require("./cargar.js");
const { nodo, documento, atributos } = require("./dom.js");
const G = cargar("ejercicios.js", "motor.js");
Object.assign(G.__ctx, { document: documento });
require("vm").runInContext(require("fs").readFileSync(__dirname + "/../figura.js", "utf8"), G.__ctx);
const byId = G.byId;

test("vista frontal solo para movimientos laterales", () => {
  const v = id => G.viewFor(byId[id], G.frameFor(byId[id]));
  for (const id of ["elevaciones", "saltos", "press_hombro_m", "curl_polea_alta"]) assert.strictEqual(v(id), "front", id);
  for (const id of ["press_banca", "aperturas_m", "tate_press", "sentadilla", "curl", "jalon"]) assert.strictEqual(v(id), "side", id);
});

test("músculos: el primero es principal", () => {
  assert.deepStrictEqual({ ...G.muscleLevels(byId.sentadilla) }, { quads: 2, glutes: 1, abs: 1, oblique: 1, lowback: 1 });
});

test("todos los músculos del catálogo tienen zona", () => {
  for (const ex of G.EX) for (const m of ex.m) assert.ok(G.MUSK[m], `${ex.id}: ${m}`);
});

test("todo el material del catálogo se dibuja", () => {
  for (const ex of G.EX) for (const p of (ex.a.prop || "").split(" ").filter(Boolean)) assert.ok(G.PROP_TOKENS.has(p), `${ex.id}: ${p}`);
});

test("los 95 se dibujan sin valores rotos", () => {
  for (const ex of G.EX) {
    const fr = G.frameFor(ex), v = G.viewFor(ex, fr);
    for (const u of [0, 0.5, 1]) {
      const pts = G.bodyAt(ex, fr, u), gB = nodo("g"), gF = nodo("g"), gS = nodo("g");
      G.drawProps(gB, gF, ex, pts, v); G.drawFigure(gS, ex, pts, v);
      const bad = [gB, gF, gS].flatMap(g => atributos(g)).filter(([, , val]) => /NaN|undefined|Infinity/.test(val));
      assert.deepStrictEqual(bad, [], `${ex.id} u=${u}`);
      assert.ok(gS.children.length > 10, `${ex.id}: figura vacía`);
    }
  }
});
