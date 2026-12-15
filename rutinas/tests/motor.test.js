const test = require("node:test"), assert = require("node:assert");
const { cargar } = require("./cargar.js");
const golden = require("./golden-motor.json");
const G = cargar("ejercicios.js", "motor.js");
const ck = p => { let s = 0; for (const k of Object.keys(p).sort()) { if (/^fd/.test(k)) continue; for (let i = 0; i < 3; i++) s += p[k][i] * (i + 1); } return Math.round(s * 1e6) / 1e6; };

test("95 de fuerza", () => { assert.strictEqual(G.EX.filter(e => G.tipoEj(e) === "fuerza").length, 95); });

test("motor idéntico al antiguo", () => {
  for (const ex of G.EX.filter(e => golden[e.id])) {
    const fr = G.frameFor(ex);
    [0, 0.25, 0.5, 0.75, 1].forEach((u, i) => assert.ok(Math.abs(ck(G.bodyAt(ex, fr, u)) - golden[ex.id][i]) < 1e-6, `${ex.id} u=${u}`));
  }
});

test("phase con ritmo humano", () => {
  const ex = { a: { dur: 1.8, _con: true } };
  assert.strictEqual(G.phase(ex, 0), 0);
  assert.ok(Math.abs(G.phase(ex, 1.8 * 0.86) - 1) < 1e-9);
  assert.strictEqual(G.phase(ex, 1.8 * 0.86 + 0.1), 1);
  assert.ok(G.phase(ex, 0.5, true) < G.phase(ex, 0.5), "más lento con slow");
});
