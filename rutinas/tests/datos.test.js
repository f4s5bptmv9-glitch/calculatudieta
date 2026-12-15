const test = require("node:test"), assert = require("node:assert");
const { cargar, almacen } = require("./cargar.js");
const golden = require("./golden-planv1.json");
const G = cargar("ejercicios.js", "datos.js");
const HOY = new Date(2026, 11, 15, 10, 0, 0);
const plano = x => JSON.parse(JSON.stringify(x));

// ---------- Tarea 3: estado, migración y puente ----------
test("migración congela lo que se ve hoy", () => {
  for (const k of ["A", "B", "C"]) {
    const E = G.migrarV1(golden[k].R, HOY);
    assert.deepStrictEqual(plano(E.dias.map(d => d.items.map(i => i.id))), golden[k].days.map(d => d.ids), k);
    assert.deepStrictEqual(plano(E.dias.map(d => d.wd)), golden[k].weekdays, k);
    assert.deepStrictEqual(plano(E.dias.map(d => d.nombre)), golden[k].days.map(d => d.name), k);
    const it = E.dias[0].items[0], old = golden[k].days[0].items[0];
    assert.strictEqual(it.series, old.sets); assert.strictEqual(it.reps, String(old.reps)); assert.strictEqual(it.descanso, old.rest);
  }
});

test("migración del registro", () => {
  const E = G.migrarV1({ opts: { place: "gym", goal: "ganar", days: "3", time: "45", level: "1" }, log: [{ date: "2026-12-10", day: "Pecho", items: [{ id: "press_banca", kg: 60, reps: 8, done: true }, { id: "curl", kg: 0, reps: 0, done: false }] }] }, HOY);
  assert.strictEqual(E.historial.length, 1);
  assert.deepStrictEqual(plano(E.historial[0].ejercicios), [{ id: "press_banca", series: [{ kg: 60, reps: 8, secs: null, hecha: true }] }]);
  assert.strictEqual(E.historial[0].fecha, "2026-12-10"); assert.strictEqual(E.historial[0].nombre, "Pecho");
});

test("perfil desde v1", () => {
  const E = G.migrarV1({ opts: { place: "casa_m", goal: "perder", days: "3", time: "45", level: "1" } }, HOY);
  assert.deepStrictEqual(plano(E.perfil), { lugar: "casa_m", objetivo: "perder", dias: 3, tiempo: 45, nivel: 1 });
});

test("puente con la dieta", () => {
  const st = almacen();
  st.setItem(G.KEY1, JSON.stringify({ opts: { place: "gym" }, otra: 1 }));
  const E = G.migrarV1(golden.A.R, HOY);
  G.guardar(st, E);
  const v1 = JSON.parse(st.getItem(G.KEY1));
  assert.strictEqual(v1.otra, 1);
  assert.deepStrictEqual(v1.weekdays, [1, 2, 4, 5]);
  assert.deepStrictEqual(v1.names, golden.A.days.map(d => d.name));
  assert.ok(st.getItem(G.KEY2));
});

test("cargar sin nada", () => {
  const st = almacen();
  assert.deepStrictEqual(plano(G.cargarEstado(st, HOY)), plano(G.estadoVacio()));
  assert.strictEqual(st.getItem(G.KEY2), null);
});

test("v2 tiene prioridad", () => {
  const st = almacen(), E = G.estadoVacio();
  E.dias = [{ id: "d1", nombre: "Mío", wd: 3, items: [] }];
  st.setItem(G.KEY2, JSON.stringify(E));
  st.setItem(G.KEY1, JSON.stringify(golden.A.R));
  assert.strictEqual(G.cargarEstado(st, HOY).dias[0].nombre, "Mío");
});

// ---------- Tarea 4: generador, alternativas y renovar ----------
const GYM = { objetivo: "ganar", dias: 4, lugar: "gym", tiempo: 60, nivel: 2 };
test("generar 4 días gimnasio", () => {
  const D = G.generar(GYM);
  assert.strictEqual(D.length, 4);
  assert.deepStrictEqual(plano(D.map(d => d.wd)), [1, 2, 4, 5]);
  for (const d of D) {
    assert.strictEqual(d.items.length, 6, d.nombre);
    assert.strictEqual(new Set(d.items.map(i => i.id)).size, 6);
    for (const it of d.items) { assert.ok(G.byId[it.id], it.id); assert.ok(it.series >= 1 && typeof it.reps === "string" && it.descanso >= 0); }
  }
});
test("generar en casa no usa material de gimnasio", () => {
  for (const d of G.generar({ objetivo: "forma", dias: 3, lugar: "casa", tiempo: 45, nivel: 3 })) for (const it of d.items) assert.ok(["none", "chair"].includes(G.byId[it.id].eq), it.id);
});
test("renovar cambia ejercicios pero no la prescripción", () => {
  const D = G.generar(GYM), R = G.renovar(D, GYM, 7);
  let cambios = 0;
  R.forEach((d, i) => d.items.forEach((it, j) => {
    const o = D[i].items[j];
    if (it.id !== o.id) cambios++;
    assert.deepStrictEqual([it.slot, it.series, it.reps, it.descanso], [o.slot, o.series, o.reps, o.descanso]);
  }));
  assert.ok(cambios > 0);
  for (const d of R) assert.strictEqual(new Set(d.items.map(i => i.id)).size, d.items.length);
});
test("alternativas respetan el material", () => {
  const al = G.alternativas("sentadilla", { objetivo: "ganar", dias: 3, lugar: "casa_m", tiempo: 45, nivel: 2 }, new Set());
  assert.ok(al.length > 0);
  for (const id of al) { assert.ok(["none", "chair", "db"].includes(G.byId[id].eq), id); assert.notStrictEqual(id, "sentadilla"); }
});
test("rango de repeticiones", () => {
  assert.deepStrictEqual(plano(G.rangoReps({ reps: "8-12" })), { min: 8, max: 12 });
  assert.deepStrictEqual(plano(G.rangoReps({ reps: "12" })), { min: 12, max: 12 });
  assert.deepStrictEqual(plano(G.rangoReps({ reps: "30 s" })), { secs: 30 });
  assert.deepStrictEqual(plano(G.rangoReps({ reps: "20 min" })), { mins: 20 });
});
