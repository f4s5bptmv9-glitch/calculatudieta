// Movilidad: sesiones guiadas por tiempo, calentamientos y el reloj del modo guiado (lógica pura, sin pantalla).
// items: [idEjercicio, segundos?]; sin segundos se usa el «seg» del ejercicio (por lado en los de un lado).
const SESIONES_MOV = [
  { id: "cadera", n: "Cadera y espalda baja", desc: "Para quien pasa muchas horas sentado",
    items: [["mov_balanceo", 60], ["mov_flexor", 60], ["mov_figura4", 60], ["mov_mariposa", 60], ["mov_rana", 60], ["mov_limpia", 60], ["mov_sentadilla", 60], ["mov_puente", 60], ["mov_isquios", 60], ["mov_rodillas", 60], ["mov_nino", 90]] },
  { id: "hombros", n: "Hombros y espalda alta", desc: "Suelta el cuello, los hombros y la espalda",
    items: [["mov_brazos", 45], ["mov_angeles", 60], ["mov_pecho", 45], ["mov_toracica", 45], ["mov_dorsal", 60], ["mov_perro", 60], ["mov_cobra", 45], ["mov_balanceo", 60], ["mov_pecho", 45], ["mov_angeles", 60], ["mov_nino", 90]] },
  { id: "completo", n: "Cuerpo completo", desc: "De arriba abajo, para cualquier día",
    items: [["mov_brazos", 50], ["mov_angeles", 50], ["mov_pecho", 50], ["mov_toracica", 50], ["mov_balanceo", 50], ["mov_perro", 50], ["mov_cobra", 50], ["mov_flexor", 50], ["mov_tobillo", 40], ["mov_gemelo", 50], ["mov_sentadilla", 50], ["mov_mariposa", 50], ["mov_figura4", 50], ["mov_limpia", 50], ["mov_isquios", 50], ["mov_rodillas", 50], ["mov_nino", 60]] },
  { id: "correr", n: "Después de correr", desc: "Piernas y cadera tras la carrera",
    items: [["mov_gemelo", 45], ["mov_tobillo", 40], ["mov_flexor", 45], ["mov_isquios", 60], ["mov_sentadilla", 45], ["mov_figura4", 40], ["mov_rodillas", 60]] },
  { id: "espalda", n: "Días de descanso: espalda", desc: "Suave, para cuidar la espalda",
    items: [["mov_rodillas", 60], ["mov_balanceo", 60], ["mov_cobra", 45], ["mov_toracica", 40], ["mov_limpia", 60], ["mov_puente", 60], ["mov_isquios", 50], ["mov_nino", 90]] }
];
const CALENT_MOV = {
  sup: { id: "sup", n: "Calentamiento: hombros y espalda alta", items: [["mov_brazos", 40], ["mov_angeles", 40], ["mov_pecho", 30], ["mov_toracica", 30], ["mov_balanceo", 40], ["mov_perro", 40], ["mov_cobra", 30]] },
  inf: { id: "inf", n: "Calentamiento: cadera y tobillos", items: [["mov_balanceo", 40], ["mov_flexor", 30], ["mov_tobillo", 30], ["mov_limpia", 40], ["mov_sentadilla", 40], ["mov_puente", 40]] },
  full: { id: "full", n: "Calentamiento: cuerpo completo", items: [["mov_brazos", 40], ["mov_angeles", 30], ["mov_balanceo", 40], ["mov_flexor", 30], ["mov_sentadilla", 40], ["mov_perro", 40]] },
  correr: { id: "correr", n: "Calentamiento para correr", items: [["mov_balanceo", 30], ["mov_flexor", 30], ["mov_tobillo", 30], ["mov_gemelo", 30], ["mov_limpia", 40]] }
};
const PREP = 5;

function pasosDe(ses) {
  const P = [];
  for (const [id, segs] of (ses && ses.items) || []) {
    const ex = byId[id]; if (!ex) continue;
    const secs = segs || ex.seg || 30;
    if (ex.lado) { P.push({ id, nombre: ex.n, secs, lado: "izq" }, { id, nombre: ex.n, secs, lado: "der" }); }
    else P.push({ id, nombre: ex.n, secs, lado: "" });
  }
  return P;
}
const duracionMin = ses => Math.round(pasosDe(ses).reduce((a, p) => a + p.secs + PREP, 0) / 60);

const SUPERIOR = new Set(["pecho", "espalda", "hombro", "brazos"]), INFERIOR = new Set(["pierna", "gluteo"]);
function calentamientoPara(dia) {
  const ex = ((dia && dia.items) || []).map(it => byId[it.id]).filter(Boolean);
  if (!ex.length) return CALENT_MOV.full;
  const sup = ex.filter(e => SUPERIOR.has(e.g)).length / ex.length, inf = ex.filter(e => INFERIOR.has(e.g)).length / ex.length;
  return sup > 0.65 ? CALENT_MOV.sup : inf > 0.65 ? CALENT_MOV.inf : CALENT_MOV.full;
}

// ---------- reloj del modo guiado: por la hora real, se puede guardar tal cual ----------
// fase «prep» (Prepárate, PREP s) → «trabajo» (secs del paso) → prep del siguiente…; pausa guarda los ms que faltaban
const guiaNueva = (pasos, ahora) => ({ pasos, i: 0, fase: "prep", fin: ahora + PREP * 1000, pausa: null, terminado: false });
function guiaTick(G, ahora) {
  let cambio = false;
  if (G.terminado || G.pausa !== null) return { cambio, terminado: G.terminado };
  while (!G.terminado && ahora >= G.fin) {
    cambio = true;
    if (G.fase === "prep") { G.fase = "trabajo"; G.fin += G.pasos[G.i].secs * 1000; }
    else if (G.i + 1 >= G.pasos.length) G.terminado = true;
    else { G.i++; G.fase = "prep"; G.fin += PREP * 1000; }
  }
  return { cambio, terminado: G.terminado };
}
const guiaResto = (G, ahora) => G.terminado ? 0 : G.pausa !== null ? Math.ceil(G.pausa / 1000) : Math.max(0, Math.ceil((G.fin - ahora) / 1000));
function guiaPausar(G, ahora) { if (G.pausa === null && !G.terminado) G.pausa = Math.max(0, G.fin - ahora); }
function guiaSeguir(G, ahora) { if (G.pausa !== null) { G.fin = ahora + G.pausa; G.pausa = null; } }
// ir al trabajo del paso i con su tiempo completo (si estaba en pausa, sigue en pausa)
function guiaIrA(G, i, ahora) {
  G.i = i; G.fase = "trabajo";
  const ms = G.pasos[i].secs * 1000;
  if (G.pausa !== null) G.pausa = ms; else G.fin = ahora + ms;
}
function guiaSaltar(G, ahora) {
  if (G.terminado) return { terminado: true };
  if (G.i + 1 >= G.pasos.length) { G.terminado = true; return { terminado: true }; }
  guiaIrA(G, G.i + 1, ahora);
  return { terminado: false };
}
function guiaAnterior(G, ahora) { if (!G.terminado) guiaIrA(G, Math.max(0, G.i - 1), ahora); }
