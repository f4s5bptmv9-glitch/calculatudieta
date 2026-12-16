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

// ---------- Tarea 5: entrenamiento ----------
const conDia = () => {
  const E = G.estadoVacio();
  E.dias = [{ id: "d1", nombre: "Pecho", wd: 1, items: [{ id: "press_banca", slot: "chest_press", series: 2, reps: "8-12", descanso: 90 }, { id: "flexion", slot: "chest_press", series: 3, reps: "10-12", descanso: 60 }] }];
  return E;
};
test("coma decimal", () => {
  assert.strictEqual(G.num("22,5"), 22.5); assert.strictEqual(G.num(" 60 "), 60);
  assert.strictEqual(G.num(""), null); assert.strictEqual(G.num("abc"), null); assert.strictEqual(G.num(null), null);
});
test("precarga de la última vez", () => {
  const E = conDia();
  E.historial = [{ fecha: "2026-12-10", nombre: "Pecho", inicio: 0, fin: 1, ejercicios: [{ id: "press_banca", series: [{ kg: 60, reps: 8, secs: null, hecha: true }, { kg: 60, reps: 7, secs: null, hecha: true }] }] }];
  const S = G.iniciar(E, 0, 1000);
  assert.deepStrictEqual(plano(S.ej[0].series), [{ kg: 60, reps: 8, secs: null, m: null, hecha: false }, { kg: 60, reps: 7, secs: null, m: null, hecha: false }]);
  assert.deepStrictEqual(plano(S.ej[1].series), [0, 1, 2].map(() => ({ kg: null, reps: null, secs: null, m: null, hecha: false })));
  assert.strictEqual(E.sesion, S); assert.strictEqual(S.inicio, 1000); assert.strictEqual(S.nombre, "Pecho");
});
test("descanso por reloj", () => {
  const E = conDia(), S = G.iniciar(E, 0, 0);
  G.marcar(S, 0, 0, 0);
  assert.strictEqual(S.ej[0].series[0].hecha, true);
  assert.strictEqual(G.restante(S, 0), 90); assert.strictEqual(G.restante(S, 60000), 30); assert.strictEqual(G.restante(S, 200000), 0);
  G.sumarDescanso(S, 15, 60000); assert.strictEqual(G.restante(S, 60000), 45);
  G.saltarDescanso(S); assert.strictEqual(G.restante(S, 60000), 0);
  G.marcar(S, 0, 0, 70000); assert.strictEqual(S.ej[0].series[0].hecha, false); assert.strictEqual(G.restante(S, 70000), 0);
});
test("sesión persistente", () => {
  const st = almacen(), E = conDia();
  G.iniciar(E, 0, 0); G.marcar(E.sesion, 0, 0, 5); G.guardar(st, E);
  const E2 = G.cargarEstado(st, HOY);
  assert.strictEqual(E2.sesion.ej[0].series[0].hecha, true);
  G.marcar(E2.sesion, 0, 1, 10); assert.strictEqual(E2.sesion.ej[0].series[1].hecha, true);
});
test("terminar y récords", () => {
  const E = conDia();
  E.historial = [{ fecha: "2026-12-10", nombre: "Pecho", inicio: 0, fin: 1, ejercicios: [{ id: "press_banca", series: [{ kg: 60, reps: 8, secs: null, hecha: true }] }] }];
  const S = G.iniciar(E, 0, 0);
  S.ej[0].series = [{ kg: 62.5, reps: 8, secs: null, hecha: true }, { kg: 60, reps: 8, secs: null, hecha: true }];
  S.ej[1].series[0] = { kg: null, reps: 12, secs: null, hecha: true };
  const r = G.terminar(E, 45 * 60000);
  assert.strictEqual(E.sesion, null); assert.strictEqual(E.historial.length, 2); assert.strictEqual(E.historial[0], r.entrada);
  assert.strictEqual(r.resumen.minutos, 45); assert.strictEqual(r.resumen.series, 3); assert.strictEqual(r.resumen.kg, 62.5 * 8 + 60 * 8);
  assert.deepStrictEqual(plano(r.resumen.records), [{ id: "press_banca", tipo: "peso", valor: 62.5 }]);
  assert.strictEqual(r.entrada.ejercicios.length, 2); assert.strictEqual(r.entrada.ejercicios[1].series.length, 1, "solo series hechas");
});

// ---------- Tarea 6: progreso ----------
const ses = (fecha, id, series) => ({ fecha, nombre: "X", inicio: 0, fin: 1, ejercicios: [{ id, series: series.map(([kg, reps, hecha = true]) => ({ kg, reps, secs: null, hecha })) }] });
const conItem = (id, reps) => { const E = G.estadoVacio(); E.dias = [{ id: "d1", nombre: "A", wd: 1, items: [{ id, slot: "", series: 3, reps, descanso: 90 }] }]; return E; };
test("e1rm", () => {
  assert.ok(Math.abs(G.e1rm(100, 5) - 116.67) < 0.01);
  assert.strictEqual(G.e1rm(100, 20), null); assert.strictEqual(G.e1rm(0, 5), null);
});
test("sugerencia con barra", () => {
  const E = conItem("press_banca", "8-12"); E.historial = [ses("2026-12-10", "press_banca", [[60, 12], [60, 12], [60, 12]])];
  const s = G.sugerencia(E, "press_banca"); assert.strictEqual(s.kg, 62.5); assert.strictEqual(s.texto, "Sube a 62,5 kg");
});
test("sugerencia con mancuerna", () => {
  const E = conItem("curl", "8-12"); E.historial = [ses("2026-12-10", "curl", [[12, 12], [12, 12], [12, 12]])];
  assert.strictEqual(G.sugerencia(E, "curl").kg, 13);
});
test("sin sugerencia si falló una serie", () => {
  const E = conItem("press_banca", "8-12");
  E.historial = [ses("2026-12-10", "press_banca", [[60, 12], [60, 10], [60, 12]])];
  assert.strictEqual(G.sugerencia(E, "press_banca"), null);
  E.historial = [ses("2026-12-10", "press_banca", [[60, 12], [60, 12], [60, 12, false]])];
  assert.strictEqual(G.sugerencia(E, "press_banca"), null);
});
test("sugerencia sin material y por tiempo", () => {
  const E = conItem("flexion", "10-12"); E.historial = [ses("2026-12-10", "flexion", [[null, 12], [null, 12], [null, 12]])];
  assert.strictEqual(G.sugerencia(E, "flexion").reps, 13);
  const T = conItem("plancha", "30 s"); T.historial = [{ fecha: "2026-12-10", nombre: "X", ejercicios: [{ id: "plancha", series: [1, 2, 3].map(() => ({ kg: null, reps: null, secs: 30, hecha: true })) }] }];
  assert.strictEqual(G.sugerencia(T, "plancha").secs, 35);
});
test("id desconocido en historial no rompe", () => {
  const H = [ses("2026-12-10", "no_existe", [[50, 5]]), ses("2026-12-08", "press_banca", [[60, 8]])];
  assert.doesNotThrow(() => { G.serieDe(H, "no_existe"); G.entrenosMes(H, HOY); });
  assert.strictEqual(G.record(H, "no_existe"), null);
  assert.strictEqual(G.record(H, "press_banca").kg, 60);
  assert.strictEqual(G.entrenosMes(H, HOY), 2);
});
test("serie por sesión", () => {
  const H = [ses("2026-12-12", "press_banca", [[62.5, 8], [60, 8]]), ses("2026-12-08", "press_banca", [[60, 8]])];
  const s = G.serieDe(H, "press_banca");
  assert.deepStrictEqual(plano(s.map(x => [x.fecha, x.kg, x.reps])), [["2026-12-08", 60, 8], ["2026-12-12", 62.5, 8]]);
});
test("racha", () => {
  const E = G.estadoVacio(); E.dias = [1, 3, 5].map(wd => ({ id: "d" + wd, nombre: "D", wd, items: [] }));
  E.historial = ["2026-12-11", "2026-12-09", "2026-12-07", "2026-12-04", "2026-12-02", "2026-11-30"].map(f => ({ fecha: f, nombre: "D", ejercicios: [] }));
  assert.strictEqual(G.rachaSemanas(E, HOY), 2);
  E.historial.splice(3, 1); assert.strictEqual(G.rachaSemanas(E, HOY), 1);
});
test("proximo día", () => {
  const E = G.estadoVacio(); E.dias = [1, 3, 5].map(wd => ({ id: "d" + wd, nombre: "D", wd, items: [] }));
  assert.strictEqual(G.diaDeHoy(E, HOY), -1);
  const p = G.proximo(E, HOY); assert.strictEqual(p.idx, 1); assert.strictEqual(p.fecha.getDay(), 3);
  assert.strictEqual(G.diaDeHoy(E, new Date(2026, 11, 14)), 0);
});
test("renovar no cambia a material peor", () => {
  const D = G.generar(GYM);
  for (const s of [1, 7, 99, 12345]) G.renovar(D, GYM, s).forEach((d, i) => d.items.forEach((it, j) => {
    const o = D[i].items[j], pr = G.PREF.gym;
    assert.ok((pr[G.byId[it.id].eq] || 0) >= (pr[G.byId[o.id].eq] || 0), `${o.id} -> ${it.id}`);
  }));
});
test("dominadas y fondos cuentan como peso corporal", () => {
  assert.strictEqual(G.tipo(G.byId.dominadas), "libre"); assert.strictEqual(G.tipo(G.byId.press_banca), "peso"); assert.strictEqual(G.tipo(G.byId.plancha), "tiempo");
});

// ---------- revisión final ----------
test("migración: tiempo y cardio del registro antiguo van a secs", () => {
  const E = G.migrarV1({ opts: { place: "gym", goal: "ganar", days: "3", time: "45", level: "1" }, log: [{ date: "2026-12-10", day: "X", items: [{ id: "plancha", kg: 0, reps: 45, done: true }, { id: "bici", kg: 0, reps: 20, done: true }] }] }, HOY);
  const s = Object.fromEntries(E.historial[0].ejercicios.map(e => [e.id, plano(e.series[0])]));
  assert.deepStrictEqual(s.plancha, { kg: null, reps: null, secs: 45, hecha: true });
  assert.deepStrictEqual(s.bici, { kg: null, reps: null, secs: 1200, hecha: true });
});
test("un peso nuevo se copia a las series siguientes precargadas con el valor anterior", () => {
  const S = [60, 60, 60, 60].map(kg => ({ kg, reps: 12, secs: null, hecha: false }));
  S[3].kg = 55; S[2].hecha = true;
  S[0].kg = 62.5; G.copiarASiguientes(S, 0, "kg", 60);
  assert.deepStrictEqual(S.map(s => s.kg), [62.5, 62.5, 60, 55]);
  const V = [{ kg: 50, reps: null, secs: null, hecha: false }, { kg: null, reps: null, secs: null, hecha: false }];
  G.copiarASiguientes(V, 0, "kg", null); assert.strictEqual(V[1].kg, 50);
});

// ---------- Movilidad, tarea 1: tipo de ejercicio ----------
test("la movilidad no entra en rutinas de fuerza", () => {
  const H = cargar("ejercicios.js", "datos.js");
  const x = { id: "mov_x", n: "X", g: "core", k: "movilidad", p: [], eq: "none", lv: 1, u: "time", m: ["Core"], s: [], e: [], a: H.byId.plancha.a };
  H.EX.push(x); H.byId.mov_x = x;
  for (const lugar of ["casa", "casa_m", "gym"]) for (const dias of [2, 3, 4, 5, 6]) {
    const D = H.generar({ objetivo: "ganar", dias, lugar, tiempo: 90, nivel: 3 });
    for (const d of D) for (const it of d.items) assert.notStrictEqual(it.id, "mov_x", lugar + dias);
  }
  assert.ok(!H.alternativas("plancha", null).includes("mov_x"));
  assert.strictEqual(H.tipoEj(x), "movilidad"); assert.strictEqual(H.tipoEj(H.byId.plancha), "fuerza");
});

// ---------- Movilidad, tarea 4: historial y racha ----------
test("preferencia de calentamiento por defecto", () => {
  assert.strictEqual(G.estadoVacio().prefs.calentamiento, true);
  const s = almacen();
  s.setItem("higea-rutina-v2", JSON.stringify({ v: 2, perfil: null, dias: [], sesion: null, historial: [], prefs: { sonido: false, vibrar: true } }));
  const E = G.cargarEstado(s, HOY);
  assert.strictEqual(E.prefs.calentamiento, true); assert.strictEqual(E.prefs.sonido, false);
  s.setItem("higea-rutina-v2", JSON.stringify({ v: 2, perfil: null, dias: [], sesion: null, historial: [], prefs: { sonido: true, vibrar: true, calentamiento: false } }));
  assert.strictEqual(G.cargarEstado(s, HOY).prefs.calentamiento, false);
});

test("la movilidad no cuenta como entreno", () => {
  const E = G.estadoVacio(); E.dias = [{ id: "a", nombre: "A", wd: 1, items: [] }];
  const f = (fecha, tipo) => Object.assign({ fecha, nombre: "x", ejercicios: [] }, tipo ? { tipo } : {});
  E.historial = [f("2026-12-14"), f("2026-12-10"), f("2026-12-13", "movilidad"), f("2026-12-12", "movilidad"), f("2026-12-09", "movilidad"), f("2026-12-02", "movilidad")];
  assert.strictEqual(G.entrenosMes(E.historial, HOY), 2); assert.strictEqual(G.movilidadMes(E.historial, HOY), 4);
  // semana del 1 al 7 de diciembre: solo movilidad → no suma
  assert.strictEqual(G.rachaSemanas(E, HOY), 2);
  const ses = { id: "cadera", n: "Cadera y espalda baja" };
  G.registrarMovilidad(E, ses, new Date(2026, 11, 15, 9, 0).getTime(), new Date(2026, 11, 15, 9, 15).getTime());
  assert.deepStrictEqual(plano(E.historial[0]), { fecha: "2026-12-15", nombre: "Cadera y espalda baja", tipo: "movilidad", movId: "cadera", inicio: new Date(2026, 11, 15, 9, 0).getTime(), fin: new Date(2026, 11, 15, 9, 15).getTime(), ejercicios: [] });
  assert.strictEqual(G.esEntreno(E.historial[0]), false); assert.strictEqual(G.esEntreno(E.historial[1]), true);
});

test("historial antiguo sin tipo cuenta como fuerza", () => {
  const h = { fecha: "2026-12-14", nombre: "Pecho", ejercicios: [] };
  assert.strictEqual(G.esEntreno(h), true); assert.strictEqual(G.entrenosMes([h], HOY), 1);
});

test("tipo distancia y repsT", () => {
  assert.strictEqual(G.tipo({ eq: "none", u: "dist", k: "hyrox" }), "distancia");
  assert.strictEqual(G.tipo({ eq: "medball", u: "reps", k: "hyrox" }), "repsT");
  assert.strictEqual(G.tipo({ eq: "none", u: "reps" }), "libre");
});

test("terminar guarda metros", () => {
  const E = G.estadoVacio();
  E.dias = [{ id: "d1", nombre: "A", wd: 1, items: [{ id: "sentadilla", series: 1, reps: "5", descanso: 60 }] }];
  G.iniciar(E, 0, 1000);
  Object.assign(E.sesion.ej[0].series[0], { kg: 50, reps: 5, m: 200, hecha: true });
  const r = G.terminar(E, 2000);
  assert.strictEqual(r.entrada.ejercicios[0].series[0].m, 200);
  assert.strictEqual(G.serieVacia().m, null);
});

test("hyrox: sin sugerencias ni récords por máximo", () => {
  const E = G.estadoVacio();
  E.historial = [{ fecha: "2026-12-10", nombre: "A", tipo: "hyrox", ejercicios: [{ id: "hx_skierg", series: [{ secs: 250, m: 1000, hecha: true }] }] }];
  assert.strictEqual(G.sugerencia(E, "hx_skierg"), null);
  G.iniciarDia(E, { id: "x", nombre: "B", items: [{ id: "hx_skierg", series: 1, reps: "1000 m", m: 1000, descanso: 0 }] }, 1000, { tipo: "hyrox" });
  Object.assign(E.sesion.ej[0].series[0], { secs: 300, hecha: true });
  assert.strictEqual(G.terminar(E, 2000).resumen.records.length, 0);
});

test("sin descanso no hay aviso de descanso", () => {
  const S = { ej: [{ item: { descanso: 0 }, series: [{ hecha: false }] }, { item: { descanso: 60 }, series: [{ hecha: false }] }], descanso: { fin: 5 } };
  G.marcar(S, 0, 0, 1000); assert.strictEqual(S.descanso, null);
  G.marcar(S, 1, 0, 1000); assert.strictEqual(S.descanso.fin, 61000);
});

test("hyrox no precarga el tiempo de la última vez", () => {
  const E = G.estadoVacio();
  E.historial = [{ fecha: "2026-12-10", nombre: "A", tipo: "hyrox", ejercicios: [{ id: "hx_correr", series: [{ secs: 290, m: 1000, hecha: true }] }] }];
  const S = G.iniciarDia(E, { id: "x", nombre: "B", items: [{ id: "hx_correr", series: 2, reps: "1000 m", m: 1000, descanso: 90 }] }, 1000, { tipo: "hyrox" });
  assert.deepStrictEqual(JSON.parse(JSON.stringify(S.ej[0].series.map(s => [s.secs, s.m]))), [[null, 1000], [null, 1000]]);
});
