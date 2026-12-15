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

// ---------- comunes ----------
const norm = s => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ñ/g, "n").trim();
const THUMBS = new Map();
function miniatura(id) {
  if (!THUMBS.has(id)) THUMBS.set(id, thumbSVG(byId[id]));
  const s = THUMBS.get(id).cloneNode(true); s.removeAttribute("role"); s.setAttribute("aria-hidden", "true"); return s;
}
// pone las miniaturas en los huecos [data-thumb] de un trozo de HTML ya pintado
function ponerMiniaturas(raiz) { for (const h of raiz.querySelectorAll("[data-thumb]")) { if (!h.firstChild) h.appendChild(miniatura(h.dataset.thumb)); } }
// prescripción por defecto para un ejercicio nuevo, según el perfil
function itemNuevo(id) {
  const ex = byId[id], o = { goal: E.perfil ? E.perfil.objetivo : "ganar", level: String(E.perfil ? E.perfil.nivel : 2) }, r = rx(ex, o, ex.p[0], 2);
  return { id, slot: ex.p[0], series: r.sets, reps: String(r.reps), descanso: r.rest };
}
const rxTexto = it => { const r = rangoReps(it); return r.mins ? `${it.reps}` : `${it.series} × ${it.reps}${r.secs ? "" : " rep."}` + (it.descanso ? ` · ${it.descanso} s descanso` : ""); };

// ---------- Ejercicios ----------
const FILTRO = { q: "", g: "", eq: "" };
VISTAS.ejercicios = {
  pintar() {
    const box = $("ejercicios");
    if (!box.dataset.listo) {
      const eqs = [...new Set(EX.map(e => e.eq))];
      box.innerHTML = `<h2>Ejercicios</h2><p class="muted" style="margin-top:6px">Toca uno para ver cómo se hace y qué músculos trabaja.</p>
        <div class="flt"><input type="search" id="exQ" placeholder="Buscar: press, sentadilla, polea…" aria-label="Buscar ejercicio" autocomplete="off">
        <div class="chips" role="group" aria-label="Grupo muscular">${Object.entries(GROUPS).map(([k, v]) => `<button type="button" data-fg="${k}" aria-pressed="false">${v}</button>`).join("")}</div>
        <div class="chips" role="group" aria-label="Material">${eqs.map(k => `<button type="button" data-fe="${k}" aria-pressed="false">${EQ[k]}</button>`).join("")}</div></div>
        <p class="note" id="exN" aria-live="polite" style="margin-top:10px"></p><div class="lib" id="lib"></div>`;
      box.dataset.listo = 1;
      $("exQ").addEventListener("input", e => { FILTRO.q = e.target.value; this.lista(); });
      box.addEventListener("click", e => {
        const g = e.target.closest("[data-fg]"), q = e.target.closest("[data-fe]"), c = e.target.closest("[data-ex]");
        if (g) { FILTRO.g = FILTRO.g === g.dataset.fg ? "" : g.dataset.fg; this.lista(); }
        if (q) { FILTRO.eq = FILTRO.eq === q.dataset.fe ? "" : q.dataset.fe; this.lista(); }
        if (c) abrirFicha(c.dataset.ex);
      });
    }
    this.lista();
  },
  lista() {
    const q = norm(FILTRO.q);
    for (const b of document.querySelectorAll("[data-fg]")) b.setAttribute("aria-pressed", b.dataset.fg === FILTRO.g);
    for (const b of document.querySelectorAll("[data-fe]")) b.setAttribute("aria-pressed", b.dataset.fe === FILTRO.eq);
    const L = EX.filter(e => (!FILTRO.g || e.g === FILTRO.g) && (!FILTRO.eq || e.eq === FILTRO.eq) && (!q || ((t) => q.split(/\s+/).every(w => t.includes(w)))(norm(e.n + " " + GROUPS[e.g] + " " + EQ[e.eq] + " " + e.m.join(" ")))));
    $("exN").textContent = L.length === EX.length ? "" : plural(L.length, "ejercicio", "ejercicios");
    $("lib").innerHTML = L.length ? L.map(e => `<button type="button" class="exc" data-ex="${e.id}"><span data-thumb="${e.id}"></span><b>${esc(e.n)}</b><small>${GROUPS[e.g]} · ${EQ[e.eq]}</small></button>`).join("") : '<p class="empty">No hay ejercicios con ese filtro.</p>';
    ponerMiniaturas($("lib"));
  }
};

// ---------- ficha de un ejercicio ----------
let fichaStage = null;
function escenario(ex) {
  const st = makeStage(ex);
  st.el.insertAdjacentHTML("beforeend", '<span class="pz" aria-hidden="true"><span><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg></span></span>');
  st.el.setAttribute("role", "button"); st.el.setAttribute("tabindex", "0"); st.el.setAttribute("aria-label", "Pausar o seguir la animación");
  const tog = () => st.el.classList.toggle("paused", !st.toggle());
  st.el.addEventListener("click", tog);
  st.el.addEventListener("keydown", e => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); tog(); } });
  return st;
}
function abrirFicha(id) {
  const ex = byId[id]; if (!ex) return;
  if (fichaStage) fichaStage.stop();
  const lv = muscleLevels(ex), alt = byId[ex.alt];
  $("fTit").textContent = ex.n;
  $("fBody").innerHTML = `<div><div id="fStage"></div><div class="ctl"><button type="button" id="fSlow" aria-pressed="false">Más lento</button></div>
      <div class="maps"><figure id="mmF"><figcaption>Delante</figcaption></figure><figure id="mmB"><figcaption>Detrás</figcaption></figure></div></div>
    <div class="info"><p class="muted">${GROUPS[ex.g]} · ${EQ[ex.eq]} · Nivel ${ex.lv}</p>
      <h3>Músculos</h3><div class="mus">${ex.m.map((m, i) => `<span${i ? "" : ' class="p"'}>${esc(m)}</span>`).join("")}</div>
      <h3>Cómo se hace</h3><ol>${ex.s.map(t => `<li>${esc(t)}</li>`).join("")}</ol>
      <h3>Errores típicos</h3><ul>${ex.e.map(t => `<li>${esc(t)}</li>`).join("")}</ul>
      ${alt ? `<h3>Alternativa</h3><button type="button" data-alt="${alt.id}">${esc(alt.n)} ›</button>` : ""}
      <div class="addto">${E.dias.length ? `<label for="fDia" style="font-weight:700;display:block;margin-bottom:6px">Añadir a mi rutina</label><div class="row"><select id="fDia">${E.dias.map((d, i) => `<option value="${i}">${DAYN[d.wd]} · ${esc(d.nombre)}</option>`).join("")}</select><button type="button" class="go" id="fAdd">Añadir</button></div><p class="note" id="fMsg" aria-live="polite" style="margin-top:6px"></p>` : `<button type="button" class="go" id="fCrear">Crear mi rutina para añadirlo</button>`}</div></div>`;
  fichaStage = escenario(ex);
  $("fStage").appendChild(fichaStage.el);
  $("mmF").prepend(muscleMap("front", lv)); $("mmB").prepend(muscleMap("back", lv));
  $("fSlow").addEventListener("click", e => { const on = e.target.getAttribute("aria-pressed") !== "true"; e.target.setAttribute("aria-pressed", on); fichaStage.setSlow(on); });
  const alb = $("fBody").querySelector("[data-alt]"); if (alb) alb.addEventListener("click", () => abrirFicha(alb.dataset.alt));
  if ($("fAdd")) $("fAdd").addEventListener("click", () => {
    const d = E.dias[+$("fDia").value];
    if (d.items.some(it => it.id === id)) { $("fMsg").textContent = `Ya está en ${d.nombre}.`; return; }
    d.items.push(itemNuevo(id)); G(); $("fMsg").textContent = `Añadido a ${d.nombre}.`;
    if (VISTAS[ruta()] && ruta() !== "ejercicios") VISTAS[ruta()].pintar();
  });
  if ($("fCrear")) $("fCrear").addEventListener("click", () => { $("ficha").close(); ir("rutina"); });
  if (!$("ficha").open) $("ficha").showModal();
  $("ficha").querySelector(".vb").scrollTop = 0;
}
$("fClose").addEventListener("click", () => $("ficha").close());
$("ficha").addEventListener("close", () => { if (fichaStage) { fichaStage.stop(); fichaStage = null; } });

// ---------- arranque (siempre al final) ----------
for (const r of Object.keys(RUTAS)) if (!VISTAS[r]) VISTAS[r] = { pintar() { $(r).innerHTML = '<p class="empty">En construcción.</p>'; } };
pintar();
