// Interfaz de Rutinas: inicio con cuatro tarjetas, vistas por hash y diálogos. La lógica está en datos.js y el dibujo en figura.js.
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const plural = (n, uno, varios) => n + " " + (n === 1 ? uno : varios);
const OBJETIVO = { ganar: "Ganar músculo", perder: "Perder grasa", fuerza: "Fuerza", forma: "Estar en forma" };
const LUGAR = { casa: "Casa sin material", casa_m: "Casa con mancuernas", gym: "Gimnasio" };
const ICO = {
  hoy: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  rutina: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
  progreso: '<svg viewBox="0 0 24 24"><path d="M4 19V9M10 19V5M16 19v-7M22 19H2"/></svg>',
  ejercicios: '<svg viewBox="0 0 24 24"><path d="M3 9v6M6 6.5v11M18 6.5v11M21 9v6M6 12h12"/></svg>'
};

let E = cargarEstado(localStorage);
function G() { guardar(localStorage, E); }
// guarda ya la migración para que la versión nueva no dependa más de la antigua
if (!localStorage.getItem(KEY2) && (E.dias.length || E.historial.length || E.perfil)) G();

// ---------- rutas: #hoy, #rutina, #progreso, #ejercicios, #entreno; sin hash, el inicio ----------
const RUTAS = { hoy: "Hoy te toca", rutina: "Tu rutina", progreso: "Tu progreso", ejercicios: "Ejercicios", entreno: "Entrenamiento" };
const VISTAS = {};
const ruta = () => { const h = location.hash.slice(1); return RUTAS[h] ? h : ""; };
function ir(r) {
  if (r === ruta()) { pintar(); return; }
  if (r) history.pushState({ r }, "", "#" + r); else history.pushState(null, "", location.pathname + location.search);
  pintar(); scrollTo(0, 0);
}
function volver() {
  if (history.state && history.state.r) history.back();
  else { history.replaceState(null, "", location.pathname + location.search); pintar(); scrollTo(0, 0); }
}
addEventListener("popstate", () => pintar());
addEventListener("hashchange", () => pintar());
let vistaActual = null;
function pintar() {
  const r = ruta();
  if (vistaActual && vistaActual !== r && VISTAS[vistaActual] && VISTAS[vistaActual].salir) VISTAS[vistaActual].salir();
  vistaActual = r;
  document.body.classList.toggle("sub", !!r);
  $("backbar").hidden = !r; $("vTit").textContent = RUTAS[r] || "";
  for (const s of document.querySelectorAll("[data-view]")) s.hidden = s.dataset.view !== r;
  if (!r) pintarInicio(); else if (VISTAS[r]) VISTAS[r].pintar();
}
$("back").addEventListener("click", volver);
document.addEventListener("click", e => { const b = e.target.closest("[data-go]"); if (b) ir(b.dataset.go); });

// ---------- inicio ----------
function datoHoy() {
  if (!E.dias.length) return "Primero crea tu rutina";
  const i = diaDeHoy(E, new Date());
  if (i >= 0) return `Hoy: ${E.dias[i].nombre} · ${plural(E.dias[i].items.length, "ejercicio", "ejercicios")}`;
  const p = proximo(E, new Date());
  return p ? `Hoy descansas · el ${DAYN[p.fecha.getDay()].toLowerCase()} toca ${E.dias[p.idx].nombre}` : "Hoy descansas";
}
function pintarInicio() {
  const sin = !E.dias.length, n = entrenosMes(E.historial, new Date());
  const card = (go, titulo, dato, top) => `<button class="hubc${top ? " top" : ""}" type="button" data-go="${go}"><span class="hi" aria-hidden="true">${ICO[go]}</span><span><b>${titulo}</b><small>${esc(dato)}</small></span><span class="arr" aria-hidden="true">›</span></button>`;
  const rut = card("rutina", sin ? "Crea tu rutina" : "Tu rutina", sin ? "Elige objetivo, días y dónde entrenas" : `${plural(E.dias.length, "día", "días")} · ${E.perfil ? OBJETIVO[E.perfil.objetivo] : "A tu medida"}`, sin);
  const hoy = card("hoy", "Hoy te toca", datoHoy(), false);
  $("hub").innerHTML = (sin ? rut + hoy : hoy + rut) +
    card("progreso", "Tu progreso", n ? `${plural(n, "entrenamiento", "entrenamientos")} este mes` : "Aquí verás tus entrenamientos y récords", false) +
    card("ejercicios", "Ejercicios", `${EX.length} ejercicios con animación`, false);
  $("resume").hidden = !E.sesion;
}

// ---------- diálogos ----------
function abrirDialogo(titulo, html) { $("dTit").textContent = titulo; $("dBody").innerHTML = html; if (!$("dlg").open) $("dlg").showModal(); return $("dBody"); }
const cerrarDialogo = () => $("dlg").open && $("dlg").close();
$("dClose").addEventListener("click", cerrarDialogo);
for (const d of [$("dlg"), $("ficha")]) d.addEventListener("click", e => { if (e.target === d) d.close(); });

// ---------- arranque (siempre al final) ----------
for (const r of Object.keys(RUTAS)) if (!VISTAS[r]) VISTAS[r] = { pintar() { $(r).innerHTML = '<p class="empty">En construcción.</p>'; } };
pintar();
