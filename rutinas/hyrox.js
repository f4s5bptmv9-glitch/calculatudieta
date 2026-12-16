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
