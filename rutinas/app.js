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

// ---------- rutas: #hoy, #rutina, #movilidad, #progreso, #ejercicios, #entreno; sin hash, el inicio ----------
const RUTAS = { hoy: "Hoy te toca", rutina: "Tu plan", movilidad: "Movilidad", progreso: "Tu progreso", ejercicios: "Ejercicios", entreno: "Entrenamiento" };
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
  if (!E.dias.length) return "Primero crea tu plan";
  const i = diaDeHoy(E, new Date());
  if (i >= 0) return `Hoy: ${E.dias[i].nombre} · ${plural(E.dias[i].items.length, "ejercicio", "ejercicios")}`;
  const p = proximo(E, new Date());
  return p ? `Hoy descansas · el ${DAYN[p.fecha.getDay()].toLowerCase()} toca ${E.dias[p.idx].nombre}` : "Hoy descansas";
}
function pintarInicio() {
  const sin = !E.dias.length, n = entrenosMes(E.historial, new Date());
  const card = (go, titulo, dato, top) => `<button class="hubc${top ? " top" : ""}" type="button" data-go="${go}"><span class="hi" aria-hidden="true">${ICO[go]}</span><span><b>${titulo}</b><small>${esc(dato)}</small></span><span class="arr" aria-hidden="true">›</span></button>`;
  const rut = card("rutina", sin ? "Crea tu plan" : "Tu plan", sin ? "Elige objetivo, días y dónde entrenas" : `${plural(E.dias.length, "día", "días")} · ${E.perfil ? OBJETIVO[E.perfil.objetivo] : "A tu medida"}`, sin);
  const hoy = card("hoy", "Hoy te toca", datoHoy(), false);
  $("hub").innerHTML = (sin ? rut + hoy : hoy + rut) +
    card("movilidad", "Movilidad", `${SESIONES_MOV.length} sesiones guiadas · de ${Math.min(...SESIONES_MOV.map(duracionMin))} a ${Math.max(...SESIONES_MOV.map(duracionMin))} min`, false) +
    card("progreso", "Tu progreso", n ? `${plural(n, "entrenamiento", "entrenamientos")} este mes` : "Aquí verás tus entrenamientos y récords", false) +
    card("ejercicios", "Ejercicios", `${EX.length} ejercicios con animación`, false);
  $("resume").hidden = !E.sesion;
}

// ---------- diálogos ----------
function abrirDialogo(titulo, html) { $("dTit").textContent = titulo; $("dBody").innerHTML = html; if (!$("dlg").open) $("dlg").showModal(); return $("dBody"); }
const cerrarDialogo = () => $("dlg").open && $("dlg").close();
// confirmación dentro de la página (los avisos del navegador no funcionan en todas partes)
function confirmar(texto, si, boton = "Sí") {
  const body = abrirDialogo("¿Seguro?", `<div style="padding:16px 20px 20px"><p>${esc(texto)}</p><div class="row" style="margin-top:16px"><button type="button" class="go" data-cf="1">${esc(boton)}</button><button type="button" data-cf="0">Cancelar</button></div></div>`);
  body.onclick = e => { const b = e.target.closest("[data-cf]"); if (!b) return; cerrarDialogo(); if (b.dataset.cf === "1") si(); };
}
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
const FILTRO = { q: "", g: "", eq: "", k: "" };
VISTAS.ejercicios = {
  pintar() {
    const box = $("ejercicios");
    if (!box.dataset.listo) {
      const eqs = [...new Set(EX.map(e => e.eq))];
      box.innerHTML = `<h2>Ejercicios</h2><p class="muted" style="margin-top:6px">Toca uno para ver cómo se hace y qué músculos trabaja.</p>
        <div class="flt"><input type="search" id="exQ" placeholder="Buscar: press, sentadilla, polea…" aria-label="Buscar ejercicio" autocomplete="off">
        <div class="chips" role="group" aria-label="Tipo"><button type="button" data-fk="" aria-pressed="true">Todos</button>${[...new Set(EX.map(tipoEj))].map(k => `<button type="button" data-fk="${k}" aria-pressed="false">${TIPOS[k]}</button>`).join("")}</div>
        <div class="chips" role="group" aria-label="Grupo muscular">${Object.entries(GROUPS).map(([k, v]) => `<button type="button" data-fg="${k}" aria-pressed="false">${v}</button>`).join("")}</div>
        <div class="chips" role="group" aria-label="Material">${eqs.map(k => `<button type="button" data-fe="${k}" aria-pressed="false">${EQ[k]}</button>`).join("")}</div></div>
        <p class="note" id="exN" aria-live="polite" style="margin-top:10px"></p><div class="lib" id="lib"></div>`;
      box.dataset.listo = 1;
      $("exQ").addEventListener("input", e => { FILTRO.q = e.target.value; this.lista(); });
      box.addEventListener("click", e => {
        const g = e.target.closest("[data-fg]"), q = e.target.closest("[data-fe]"), c = e.target.closest("[data-ex]"), k = e.target.closest("[data-fk]");
        if (k) { FILTRO.k = k.dataset.fk; this.lista(); }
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
    for (const b of document.querySelectorAll("[data-fk]")) b.setAttribute("aria-pressed", b.dataset.fk === FILTRO.k);
    const L = EX.filter(e => (!FILTRO.k || tipoEj(e) === FILTRO.k) && (!FILTRO.g || e.g === FILTRO.g) && (!FILTRO.eq || e.eq === FILTRO.eq) && (!q || ((t) => q.split(/\s+/).every(w => t.includes(w)))(norm(e.n + " " + GROUPS[e.g] + " " + EQ[e.eq] + " " + e.m.join(" ")))));
    $("exN").textContent = L.length === EX.length ? "" : plural(L.length, "ejercicio", "ejercicios");
    $("lib").innerHTML = L.length ? L.map(e => `<button type="button" class="exc" data-ex="${e.id}"><span data-thumb="${e.id}"></span><b>${esc(e.n)}</b><small>${tipoEj(e) === "movilidad" ? "Movilidad · " + GROUPS[e.g] : GROUPS[e.g] + " · " + EQ[e.eq]}</small></button>`).join("") : '<p class="empty">No hay ejercicios con ese filtro.</p>';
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
  const lv = muscleLevels(ex), alt = byId[ex.alt], mov = tipoEj(ex) === "movilidad";
  $("fTit").textContent = ex.n;
  $("fBody").innerHTML = `<div><div id="fStage"></div><div class="ctl"><button type="button" id="fSlow" aria-pressed="false">Más lento</button></div>
      <div class="maps"><figure id="mmF"><figcaption>Delante</figcaption></figure><figure id="mmB"><figcaption>Detrás</figcaption></figure></div></div>
    <div class="info"><p class="muted">${mov ? `Movilidad · ${EQ[ex.eq]} · Mantén ${ex.seg} s${ex.lado ? " por lado" : ""}` : `${GROUPS[ex.g]} · ${EQ[ex.eq]} · Nivel ${ex.lv}`}</p>
      <h3>Músculos</h3><div class="mus">${ex.m.map((m, i) => `<span${i ? "" : ' class="p"'}>${esc(m)}</span>`).join("")}</div>
      <h3>Cómo se hace</h3><ol>${ex.s.map(t => `<li>${esc(t)}</li>`).join("")}</ol>
      <h3>Errores típicos</h3><ul>${ex.e.map(t => `<li>${esc(t)}</li>`).join("")}</ul>
      ${alt ? `<h3>Alternativa</h3><button type="button" data-alt="${alt.id}">${esc(alt.n)} ›</button>` : ""}
      <div class="addto">${mov ? "" : E.dias.length ? `<label for="fDia" style="font-weight:700;display:block;margin-bottom:6px">Añadir a mi rutina</label><div class="row"><select id="fDia">${E.dias.map((d, i) => `<option value="${i}">${DAYN[d.wd]} · ${esc(d.nombre)}</option>`).join("")}</select><button type="button" class="go" id="fAdd">Añadir</button></div><p class="note" id="fMsg" aria-live="polite" style="margin-top:6px"></p>` : `<button type="button" class="go" id="fCrear">Crear mi plan para añadirlo</button>`}</div></div>`;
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

// ---------- Tu rutina: asistente y editor ----------
const NIVEL = { 1: "Principiante", 2: "Intermedio", 3: "Avanzado" };
const ordenDia = wd => (wd + 6) % 7;
let asistente = false;
function objetivoDieta() {
  try { const d = JSON.parse(localStorage.getItem("platoclaro-v1")); if (d && !d.example && d.profile) return { perder: "perder", ganar: "ganar", rendimiento: "fuerza", mantener: "forma" }[d.profile.goal] || null; } catch (e) {}
  return null;
}
function grupoSeg(nombre, leyenda, ops, val) {
  return `<fieldset><legend>${leyenda}</legend><div class="seg">${ops.map(([v, t]) => `<label><input type="radio" name="${nombre}" value="${v}"${String(v) === String(val) ? " checked" : ""}><span>${t}</span></label>`).join("")}</div></fieldset>`;
}
function pintarAsistente(box) {
  const p = E.perfil || { objetivo: objetivoDieta() || "ganar", dias: 3, lugar: "gym", tiempo: 45, nivel: 1 };
  box.innerHTML = `<h2>${E.dias.length ? "Volver a generar tu rutina" : "Crea tu plan"}</h2>
    <p class="muted" style="margin-top:6px">Cinco preguntas y te preparo la semana. Luego puedes cambiar lo que quieras.</p>
    <form class="card" id="wiz" style="margin-top:14px">
      ${grupoSeg("objetivo", "Tu objetivo", Object.entries(OBJETIVO), p.objetivo)}
      ${grupoSeg("dias", "Días por semana", [2, 3, 4, 5, 6].map(n => [n, n]), p.dias)}
      ${grupoSeg("lugar", "Dónde entrenas", Object.entries(LUGAR), p.lugar)}
      ${grupoSeg("tiempo", "Tiempo por sesión", [30, 45, 60, 90].map(n => [n, n + " min"]), p.tiempo)}
      ${grupoSeg("nivel", "Tu nivel", Object.entries(NIVEL), p.nivel)}
      <div class="row"><button type="submit" class="go big">Prepárala tú</button><button type="button" id="wizYo">La hago yo</button>${E.dias.length ? '<button type="button" id="wizNo">Cancelar</button>' : ""}</div>
      ${E.dias.length ? '<p class="note" style="margin-top:10px">Tu rutina actual se sustituye. Tus entrenamientos apuntados no se borran.</p>' : ""}
    </form>`;
  const leer = () => { const f = new FormData($("wiz")); return { objetivo: f.get("objetivo"), dias: +f.get("dias"), lugar: f.get("lugar"), tiempo: +f.get("tiempo"), nivel: +f.get("nivel") }; };
  $("wiz").addEventListener("submit", e => { e.preventDefault(); E.perfil = leer(); E.dias = generar(E.perfil); asistente = false; G(); pintarEditor(box); scrollTo(0, 0); });
  $("wizYo").addEventListener("click", () => { E.perfil = leer(); E.dias = WEEK[E.perfil.dias].map((wd, i) => ({ id: nuevoId(), nombre: "Día " + (i + 1), wd, items: [] })); asistente = false; G(); pintarEditor(box); scrollTo(0, 0); });
  if ($("wizNo")) $("wizNo").addEventListener("click", () => { asistente = false; pintarEditor(box); });
}
function pintarEditor(box) {
  const p = E.perfil;
  box.innerHTML = `<h2>Tu plan</h2>
    <p class="muted" style="margin-top:6px">${plural(E.dias.length, "día", "días")}${p ? ` · ${OBJETIVO[p.objetivo]} · ${LUGAR[p.lugar]}` : ""}. Cambia lo que quieras: se guarda solo.</p>
    <div class="row" style="margin-top:12px"><button type="button" data-r="renovar">Renovar ejercicios</button><button type="button" data-r="regenerar">Volver a generar</button><button type="button" data-r="dia">Añadir día</button></div>
    <div class="days">${E.dias.map((d, i) => `<article class="day" data-d="${i}">
      <div class="dh"><select data-k="wd" aria-label="Día de la semana">${[1, 2, 3, 4, 5, 6, 0].map(n => `<option value="${n}"${n === d.wd ? " selected" : ""}>${DAYN[n]}</option>`).join("")}</select>
        <input type="text" data-k="nombre" value="${esc(d.nombre)}" maxlength="40" aria-label="Nombre de la sesión"><button type="button" data-r="quitarDia">Quitar día</button></div>
      ${d.items.length ? "" : '<p class="note" style="padding:12px">Sin ejercicios todavía.</p>'}
      ${d.items.map((it, j) => { const ex = byId[it.id]; if (!ex) return ""; const sg = sugerencia(E, it.id); return `<div class="it" data-j="${j}">
        <span class="thumb" data-thumb="${it.id}" data-ver="${it.id}" role="button" tabindex="0" aria-label="Ver ${esc(ex.n)}"></span>
        <div><b>${esc(ex.n)}</b><small>${GROUPS[ex.g]} · ${EQ[ex.eq]}</small>${sg ? `<span class="sug">${esc(sg.texto)}</span>` : ""}</div>
        <div class="rxin"><label>Series<input type="text" inputmode="numeric" data-f="series" value="${esc(it.series)}"></label><label>${ex.eq === "cardio" ? "Duración" : ex.u === "time" ? "Tiempo" : "Repeticiones"}<input type="text" data-f="reps" value="${esc(it.reps)}"></label><label>Descanso (s)<input type="text" inputmode="numeric" data-f="descanso" value="${esc(it.descanso)}"></label>
          <span class="bt"><button type="button" data-r="cambiar">Cambiar</button><button type="button" data-r="subir" aria-label="Subir ${esc(ex.n)}"${j ? "" : " disabled"}>↑</button><button type="button" data-r="bajar" aria-label="Bajar ${esc(ex.n)}"${j < d.items.length - 1 ? "" : " disabled"}>↓</button><button type="button" data-r="quitar" aria-label="Quitar ${esc(ex.n)}">✕</button></span></div></div>`; }).join("")}
      <div class="addx"><button type="button" data-r="anadir">+ Añadir ejercicio</button></div></article>`).join("")}</div>`;
  ponerMiniaturas(box);
}
function elegirEjercicio(titulo, ids, alElegir, buscador) {
  const fila = id => { const e = byId[id]; return `<div class="alt"><span class="thumb" data-thumb="${id}" data-ver="${id}" role="button" tabindex="0" aria-label="Ver ${esc(e.n)}"></span><div><b>${esc(e.n)}</b><small>${GROUPS[e.g]} · ${EQ[e.eq]}</small></div><button type="button" class="go" data-pick="${id}">Elegir</button></div>`; };
  // al añadir: buscador, músculo (o todos) y, si hay perfil, solo el material que tienes
  const av = buscador && E.perfil ? AVAIL[E.perfil.lugar] : null, hayFuera = av && ids.some(id => !av.includes(byId[id].eq));
  const st = { q: "", g: "", solo: !!hayFuera };
  const body = abrirDialogo(titulo, `<div class="alts">${buscador ? `<input type="search" id="pickQ" placeholder="Buscar ejercicio" aria-label="Buscar ejercicio" autocomplete="off">
    <div class="chips" role="group" aria-label="Músculo"><button type="button" data-pg="" aria-pressed="true">Todos</button>${Object.entries(GROUPS).map(([k, v]) => `<button type="button" data-pg="${k}" aria-pressed="false">${v}</button>`).join("")}</div>
    ${hayFuera ? `<label class="row" style="gap:6px;font-weight:600;font-size:14px"><input type="checkbox" id="pickSolo" checked> Solo con lo que tienes (${esc(LUGAR[E.perfil.lugar].toLowerCase())})</label>` : ""}` : ""}<div id="pickL"></div></div>`);
  const lista = () => {
    const w = norm(st.q).split(/\s+/).filter(Boolean);
    const L = ids.filter(id => { const e = byId[id], t = norm(e.n + " " + GROUPS[e.g] + " " + EQ[e.eq] + " " + e.m.join(" ")); return w.every(x => t.includes(x)) && (!st.g || e.g === st.g) && (!st.solo || av.includes(e.eq)); });
    let html;
    if (!L.length) html = '<p class="empty">No hay ejercicios que encajen.</p>';
    else if (!buscador) html = L.map(fila).join("");
    else html = Object.keys(GROUPS).map(g => { const de = L.filter(id => byId[id].g === g); return de.length ? `<h3 style="margin-top:12px">${GROUPS[g]} <small class="muted" style="font-weight:500">(${de.length})</small></h3>${de.map(fila).join("")}` : ""; }).join("");
    $("pickL").innerHTML = html; ponerMiniaturas($("pickL"));
    for (const b of body.querySelectorAll("[data-pg]")) b.setAttribute("aria-pressed", b.dataset.pg === st.g);
  };
  lista();
  if (buscador) {
    $("pickQ").addEventListener("input", e => { st.q = e.target.value; lista(); });
    if ($("pickSolo")) $("pickSolo").addEventListener("change", e => { st.solo = e.target.checked; lista(); });
  }
  body.onclick = e => {
    const g = e.target.closest("[data-pg]"); if (g) { st.g = g.dataset.pg; lista(); return; }
    const b = e.target.closest("[data-pick]"); if (b) { cerrarDialogo(); alElegir(b.dataset.pick); }
  };
}
VISTAS.rutina = {
  pintar() {
    const box = $("rutina");
    if (!box.dataset.listo) { box.dataset.listo = 1; this.eventos(box); }
    if (asistente || !E.dias.length) pintarAsistente(box); else pintarEditor(box);
  },
  eventos(box) {
    box.addEventListener("change", e => {
      const t = e.target, dEl = t.closest("[data-d]"); if (!dEl) return;
      const d = E.dias[+dEl.dataset.d];
      if (t.dataset.k === "wd") { d.wd = +t.value; E.dias.sort((a, b) => ordenDia(a.wd) - ordenDia(b.wd)); G(); pintarEditor(box); return; }
      if (t.dataset.k === "nombre") { d.nombre = t.value.trim() || d.nombre; t.value = d.nombre; G(); return; }
      const iEl = t.closest("[data-j]"); if (!iEl || !t.dataset.f) return;
      const it = d.items[+iEl.dataset.j];
      if (t.dataset.f === "series") { const v = num(t.value), n = v === null ? 0 : Math.round(v); it.series = n >= 1 ? Math.min(n, 20) : it.series; t.value = it.series; }
      if (t.dataset.f === "reps") { const v = t.value.trim(); if (v) it.reps = v.slice(0, 12); t.value = it.reps; }
      if (t.dataset.f === "descanso") { const v = num(t.value), n = v === null ? -1 : Math.round(v); it.descanso = n >= 0 ? Math.min(n, 900) : it.descanso; t.value = it.descanso; }
      G();
    });
    box.addEventListener("click", e => {
      const v = e.target.closest("[data-ver]"); if (v) { abrirFicha(v.dataset.ver); return; }
      const b = e.target.closest("[data-r]"); if (!b) return;
      const r = b.dataset.r, dEl = b.closest("[data-d]"), d = dEl ? E.dias[+dEl.dataset.d] : null, iEl = b.closest("[data-j]"), j = iEl ? +iEl.dataset.j : -1;
      if (r === "renovar") { confirmar("Cambio cada ejercicio por otro que trabaja lo mismo. Las series y repeticiones se quedan igual.", () => { E.dias = renovar(E.dias, E.perfil, Date.now()); G(); pintarEditor(box); }, "Renovar"); return; }
      if (r === "regenerar") { confirmar("Preparo una rutina nueva desde cero y la actual se sustituye. Tus entrenamientos apuntados no se borran.", () => { asistente = true; pintarAsistente(box); scrollTo(0, 0); }, "Empezar de nuevo"); return; }
      if (r === "dia") { const libre = [1, 2, 3, 4, 5, 6, 0].find(n => !E.dias.some(x => x.wd === n)); E.dias.push({ id: nuevoId(), nombre: "Día " + (E.dias.length + 1), wd: libre ?? 1, items: [] }); E.dias.sort((a, b) => ordenDia(a.wd) - ordenDia(b.wd)); G(); pintarEditor(box); return; }
      if (r === "quitarDia") { const quitar = () => { E.dias.splice(E.dias.indexOf(d), 1); G(); this.pintar(); }; if (!d.items.length) quitar(); else confirmar(`Quito el ${DAYN[d.wd].toLowerCase()} (${d.nombre}) de tu rutina.`, quitar, "Quitar día"); return; }
      if (r === "subir" || r === "bajar") { const k = r === "subir" ? j - 1 : j + 1; [d.items[j], d.items[k]] = [d.items[k], d.items[j]]; G(); pintarEditor(box); return; }
      if (r === "quitar") { d.items.splice(j, 1); G(); pintarEditor(box); return; }
      if (r === "cambiar") {
        const it = d.items[j], usados = new Set(d.items.map(x => x.id)), al = alternativas(it.id, E.perfil, usados);
        elegirEjercicio(`Cambiar ${byId[it.id].n}`, al.length ? al : alternativas(it.id, null, usados), id => { it.id = id; G(); pintarEditor(box); });
        return;
      }
      if (r === "anadir") {
        const usados = new Set(d.items.map(x => x.id)), ids = EX.filter(x => !usados.has(x.id) && tipoEj(x) === "fuerza").map(x => x.id);
        elegirEjercicio(`Añadir al ${DAYN[d.wd].toLowerCase()}`, ids, id => { d.items.push(itemNuevo(id)); G(); pintarEditor(box); }, true);
      }
    });
    box.addEventListener("keydown", e => { const v = e.target.closest("[data-ver]"); if (v && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); abrirFicha(v.dataset.ver); } });
  }
};
$("dBody").addEventListener("click", e => { const v = e.target.closest("[data-ver]"); if (v) abrirFicha(v.dataset.ver); });

// ---------- Hoy te toca ----------
let hoyElegido = null;
function empezar(idx) {
  // tras el calentamiento se sustituye la pantalla de movilidad: «Volver» desde el entrenamiento no regresa a él
  const entrar = () => { if (!E.dias[idx]) { ir("hoy"); return; } iniciar(E, idx, Date.now()); G(); if (ruta() === "movilidad") { history.replaceState({ r: "entreno" }, "", "#entreno"); pintar(); scrollTo(0, 0); } else ir("entreno"); };
  const ya = () => { if (E.prefs.calentamiento && E.dias[idx] && E.dias[idx].items.length) empezarGuia(calentamientoPara(E.dias[idx]), entrar); else entrar(); };
  if (E.sesion) confirmar("Tienes otro entrenamiento a medias. Si empiezas este, se descarta.", ya, "Empezar este"); else ya();
}
VISTAS.hoy = {
  pintar() {
    const box = $("hoy"), hoy = new Date();
    if (!E.dias.length) { box.innerHTML = `<h2>Hoy te toca</h2><p class="empty">Aún no tienes plan. Créalo en un minuto y aquí verás lo que toca cada día.</p><div class="row" style="margin-top:12px"><button type="button" class="go big" data-go="rutina">Crear mi plan</button></div>`; return; }
    const hi = diaDeHoy(E, hoy), idx = hoyElegido !== null && E.dias[hoyElegido] ? hoyElegido : hi, p = proximo(E, hoy);
    let html = `<h2>Hoy te toca</h2>`;
    if (E.sesion) html += `<div class="resume"><span>Tienes un entrenamiento a medias: ${esc(E.sesion.nombre)}</span><button type="button" data-go="entreno">Continuar</button></div>`;
    if (idx >= 0) {
      const d = E.dias[idx];
      html += `<div class="hoyc"><p class="muted">${idx === hi ? "Hoy, " + DAYN[hoy.getDay()].toLowerCase() : "Sesión del " + DAYN[d.wd].toLowerCase()}</p><h3>${esc(d.nombre)}</h3>
        ${d.items.length ? `<label class="calen"><input type="checkbox" data-cal${E.prefs.calentamiento ? " checked" : ""}> Calentamiento de movilidad · ${duracionMin(calentamientoPara(d))} min</label>` : ""}
        <ul class="list">${d.items.filter(it => byId[it.id]).map(it => { const sg = sugerencia(E, it.id); return `<li><span class="thumb" data-thumb="${it.id}" data-ver="${it.id}" role="button" tabindex="0" aria-label="Ver ${esc(byId[it.id].n)}"></span><span><b>${esc(byId[it.id].n)}</b><small>${esc(rxTexto(it))}</small>${sg ? `<span class="sug">${esc(sg.texto)}</span>` : ""}</span></li>`; }).join("")}</ul>
        <div class="row" style="margin-top:14px">${d.items.length ? `<button type="button" class="go big" data-h="empezar" data-i="${idx}">Empezar</button>` : `<button type="button" data-go="rutina">Añadir ejercicios</button>`}<button type="button" data-h="otra">Entrenar otra sesión</button></div></div>`;
    } else {
      html += `<div class="hoyc"><h3>Hoy descansas</h3><p class="muted" style="margin-top:6px">${p ? `Próximo: ${DAYN[p.fecha.getDay()].toLowerCase()}, ${esc(E.dias[p.idx].nombre)}` : ""}</p>
        <div class="row" style="margin-top:14px"><button type="button" data-h="otra">Entrenar otra sesión</button></div></div>`;
    }
    box.innerHTML = html; ponerMiniaturas(box);
    if (!box.dataset.listo) {
      box.dataset.listo = 1;
      box.addEventListener("change", e => { if (e.target.matches("[data-cal]")) { E.prefs.calentamiento = e.target.checked; G(); } });
      box.addEventListener("click", e => {
        const v = e.target.closest("[data-ver]"); if (v) { abrirFicha(v.dataset.ver); return; }
        const b = e.target.closest("[data-h]"); if (!b) return;
        if (b.dataset.h === "empezar") empezar(+b.dataset.i);
        if (b.dataset.h === "otra") {
          const body = abrirDialogo("Entrenar otra sesión", `<div class="alts">${E.dias.map((d, i) => `<button type="button" data-otra="${i}" style="justify-content:flex-start;text-align:left;min-height:56px"><span><b>${DAYN[d.wd]}</b> · ${esc(d.nombre)}<br><small class="muted" style="font-weight:400">${plural(d.items.length, "ejercicio", "ejercicios")}</small></span></button>`).join("")}</div>`);
          body.onclick = ev => { const o = ev.target.closest("[data-otra]"); if (o) { hoyElegido = +o.dataset.otra; cerrarDialogo(); this.pintar(); } };
        }
      });
    }
  }
};

// ---------- modo entrenamiento ----------
let wkStage = null, wkStageId = null, wakeLock = null, ultimoResumen = null, audio = null, avisoFin = 0;
const CAMPOS = { peso: [["kg", "Peso (kg)", "decimal"], ["reps", "Repeticiones", "numeric"]], libre: [["reps", "Repeticiones", "numeric"], ["kg", "Lastre (kg)", "decimal"]], tiempo: [["secs", "Segundos", "numeric"]], cardio: [["secs", "Minutos", "decimal"]] };
const objetivoDe = (it, campo) => { const r = rangoReps(it); if (campo === "reps") return r.max ? (r.min === r.max ? String(r.max) : `${r.min}-${r.max}`) : ""; if (campo === "secs") return r.secs ? String(r.secs) : r.mins ? String(r.mins) : ""; return ""; };
const valorCampo = (t, campo, se) => se[campo] == null ? "" : t === "cardio" && campo === "secs" ? String(Math.round(se.secs / 60 * 10) / 10).replace(".", ",") : String(se[campo]).replace(".", ",");
async function pedirPantalla() { try { if (E.sesion && navigator.wakeLock && !wakeLock && document.visibilityState === "visible") { wakeLock = await navigator.wakeLock.request("screen"); wakeLock.addEventListener("release", () => { wakeLock = null; }); } } catch (e) { wakeLock = null; } }
function soltarPantalla() { try { if (wakeLock) wakeLock.release(); } catch (e) {} wakeLock = null; }
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && ruta() === "entreno") pedirPantalla(); });
function pitido() {
  try {
    if (!audio) audio = new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === "suspended") audio.resume();
    for (const [t0, f] of [[0, 880], [0.22, 1175]]) { const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + t0; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.3, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18); o.connect(g).connect(audio.destination); o.start(t); o.stop(t + 0.2); }
  } catch (e) {}
}
function pintarSeries() {
  const S = E.sesion, ej = S.ej[S.idx], ex = byId[ej.id], t = tipo(ex), C = CAMPOS[t];
  $("wkSets").innerHTML = ej.series.map((se, i) => `<div class="set${C.length === 1 ? " t1" : ""}${se.hecha ? " done" : ""}" data-s="${i}"><span class="n">${i + 1}</span>
    ${C.map(([c, lab, im]) => `<label>${lab}<input type="text" inputmode="${im}" data-c="${c}" value="${esc(valorCampo(t, c, se))}" placeholder="${esc(objetivoDe(ej.item, c))}" autocomplete="off"></label>`).join("")}
    <button type="button" class="ok" data-w="ok" aria-pressed="${se.hecha}" aria-label="Serie ${i + 1} hecha">✓</button></div>`).join("");
  $("wkDots").innerHTML = S.ej.map((x, i) => `<i class="${x.series.length && x.series.every(s => s.hecha) ? "ok" : ""}${i === S.idx ? " on" : ""}"></i>`).join("");
}
function pintarEntreno() {
  const box = $("entreno"), S = E.sesion;
  if (!S) {
    if (wkStage) { wkStage.stop(); wkStage = null; wkStageId = null; }
    if (ultimoResumen) {
      const r = ultimoResumen, dur = r.minutos >= 60 ? `${Math.floor(r.minutos / 60)} h ${r.minutos % 60} min` : `${r.minutos} min`;
      box.innerHTML = `<h2>¡Entrenamiento terminado!</h2><p class="muted" style="margin-top:6px">${esc(r.nombre)}. Ya está guardado en tu progreso.</p>
        <div class="sum"><div><b>${dur}</b><small>Duración</small></div><div><b>${r.series}</b><small>Series hechas</small></div><div><b>${Math.round(r.kg).toLocaleString("es-ES")}</b><small>Kilos movidos</small></div></div>
        ${r.records.length ? `<div class="rec"><b>Récords nuevos</b><ul style="margin:6px 0 0;padding-left:20px">${r.records.map(x => `<li>${esc(byId[x.id].n)}: ${x.tipo === "peso" ? String(x.valor).replace(".", ",") + " kg" : x.tipo === "reps" ? x.valor + " repeticiones" : x.valor + " s"}</li>`).join("")}</ul></div>` : ""}
        <div class="row" style="margin-top:16px"><button type="button" class="go big" data-go="">Volver al inicio</button><button type="button" data-go="progreso">Ver mi progreso</button></div>`;
    } else box.innerHTML = `<h2>Entrenamiento</h2><p class="empty">No tienes ningún entrenamiento en marcha.</p><div class="row" style="margin-top:12px"><button type="button" class="go" data-go="hoy">Ver lo que toca hoy</button></div>`;
    return;
  }
  S.idx = Math.min(Math.max(0, S.idx), S.ej.length - 1);
  if (!S.ej.length) { box.innerHTML = `<p class="empty">Esta sesión no tiene ejercicios.</p><div class="row" style="margin-top:12px"><button type="button" data-w="terminar">Cerrar</button></div>`; return; }
  const ej = S.ej[S.idx], ex = byId[ej.id], sg = sugerencia(E, ej.id), ult = S.idx === S.ej.length - 1;
  box.innerHTML = `<div class="wkh"><span>${esc(S.nombre)}</span><span>Ejercicio ${S.idx + 1} de ${S.ej.length}</span></div><div class="dots" id="wkDots" style="margin-top:6px"></div>
    <div class="wkx"><div id="wkStage"></div><div><h2>${esc(ex.n)}</h2><p class="muted" style="margin-top:4px">${esc(rxTexto(ej.item))}</p>${sg ? `<span class="sug">${esc(sg.texto)}</span>` : ""}
      <div class="sets" id="wkSets"></div><div class="row" style="margin-top:10px"><button type="button" data-w="serie">+ Serie</button></div></div></div>
    <div class="wknav"><button type="button" data-w="prev"${S.idx ? "" : " disabled"}>‹ Anterior</button><span class="sp"></span>${ult ? "" : '<button type="button" data-w="saltar">Saltar ejercicio</button>'}<button type="button" class="go" data-w="${ult ? "terminar" : "next"}">${ult ? "Terminar" : "Siguiente ›"}</button></div>
    <div class="row" style="margin-top:22px;justify-content:space-between"><span class="row"><label class="row" style="gap:6px;font-weight:600"><input type="checkbox" data-p="sonido"${E.prefs.sonido ? " checked" : ""}> Sonido</label><label class="row" style="gap:6px;font-weight:600"><input type="checkbox" data-p="vibrar"${E.prefs.vibrar ? " checked" : ""}> Vibración</label></span>${ult ? "" : '<button type="button" data-w="terminar">Terminar entrenamiento</button>'}</div>`;
  if (wkStage && wkStageId !== ej.id) { wkStage.stop(); wkStage = null; }
  if (!wkStage) { wkStage = makeStage(ex); wkStageId = ej.id; wkStage.el.setAttribute("role", "button"); wkStage.el.setAttribute("aria-label", "Ver cómo se hace " + ex.n); wkStage.el.addEventListener("click", () => abrirFicha(wkStageId)); }
  $("wkStage").appendChild(wkStage.el);
  pintarSeries(); pedirPantalla(); tickDescanso();
}
function terminarEntreno() {
  const S = E.sesion;
  if (S && !S.ej.some(x => x.series.some(s => s.hecha))) {
    confirmar("No has marcado ninguna serie. Este entrenamiento no se guardará.", () => { E.sesion = null; ultimoResumen = null; G(); soltarPantalla(); ir(""); }, "Terminar sin guardar"); return;
  }
  const pend = S.ej.reduce((a, x) => a + x.series.filter(s => !s.hecha).length, 0);
  confirmar(pend ? `Te quedan ${plural(pend, "serie", "series")} sin marcar. Se guarda solo lo hecho.` : "Se guarda en tu progreso.", () => {
    const r = terminar(E, Date.now()); G(); soltarPantalla();
    ultimoResumen = Object.assign({ nombre: r.entrada.nombre }, r.resumen);
    pintarEntreno(); scrollTo(0, 0); tickDescanso();
  }, "Terminar");
}
VISTAS.entreno = {
  pintar() {
    const box = $("entreno");
    if (!box.dataset.listo) {
      box.dataset.listo = 1;
      box.addEventListener("change", e => {
        const t = e.target, S = E.sesion;
        if (t.dataset.p) { E.prefs[t.dataset.p] = t.checked; G(); return; }
        if (!S || !t.dataset.c) return;
        const ej = S.ej[S.idx], se = ej.series[+t.closest("[data-s]").dataset.s], v = num(t.value), antes = se[t.dataset.c];
        se[t.dataset.c] = v === null || v < 0 ? null : t.dataset.c === "secs" && tipo(byId[ej.id]) === "cardio" ? Math.round(v * 60) : t.dataset.c === "kg" ? Math.round(v * 100) / 100 : Math.round(v);
        t.value = valorCampo(tipo(byId[ej.id]), t.dataset.c, se);
        // lo escrito pasa a las series siguientes vacías o con el valor de antes: casi siempre se repite el peso
        const i = +t.closest("[data-s]").dataset.s;
        if (se[t.dataset.c] !== null && copiarASiguientes(ej.series, i, t.dataset.c, antes)) pintarSeries();
        G();
      });
      box.addEventListener("click", e => {
        const b = e.target.closest("[data-w]"), S = E.sesion; if (!b || !S) return;
        const w = b.dataset.w;
        if (w === "ok") {
          // un toque basta: si el campo está vacío, cuenta el objetivo que se ve escrito en gris
          const row = b.closest("[data-s]"), i = +row.dataset.s, ej = S.ej[S.idx], se = ej.series[i];
          for (const inp of row.querySelectorAll("input")) { const v = num(inp.value); if (v !== null) se[inp.dataset.c] = inp.dataset.c === "secs" && tipo(byId[ej.id]) === "cardio" ? Math.round(v * 60) : v; }
          if (!se.hecha && i > 0) { const pr = ej.series[i - 1]; for (const c of ["kg", "reps", "secs"]) if (se[c] == null && pr[c] != null) se[c] = pr[c]; }
          if (!se.hecha) { const tgt = rangoReps(ej.item); if (se.reps == null && tgt.max && tipo(byId[ej.id]) !== "tiempo" && tipo(byId[ej.id]) !== "cardio") se.reps = tgt.max; if (se.secs == null && (tgt.secs || tgt.mins)) se.secs = tgt.secs || tgt.mins * 60; }
          if (!audio && E.prefs.sonido) { try { audio = new (window.AudioContext || window.webkitAudioContext)(); } catch (x) {} }
          marcar(S, S.idx, i, Date.now()); avisoFin = 0; G(); pintarSeries(); tickDescanso(); return;
        }
        if (w === "serie") { const ej = S.ej[S.idx], last = ej.series[ej.series.length - 1]; ej.series.push(last ? { kg: last.kg, reps: last.reps, secs: last.secs, hecha: false } : { kg: null, reps: null, secs: null, hecha: false }); G(); pintarSeries(); return; }
        if (w === "prev" || w === "next" || w === "saltar") { S.idx += w === "prev" ? -1 : 1; G(); pintarEntreno(); scrollTo(0, 0); return; }
        if (w === "terminar") terminarEntreno();
      });
    }
    pintarEntreno();
  },
  salir() { if (wkStage) { wkStage.stop(); wkStage = null; wkStageId = null; } soltarPantalla(); ultimoResumen = null; tickDescanso(); }
};
// temporizador de descanso: siempre se calcula con la hora real
function tickDescanso() {
  const S = E.sesion, bar = $("rest");
  if (!S || ruta() !== "entreno" || !S.descanso) { bar.hidden = true; bar.classList.remove("end"); return; }
  const ahora = Date.now(), r = restante(S, ahora);
  bar.hidden = false;
  if (r > 0) { bar.classList.remove("end"); $("restT").textContent = `${Math.floor(r / 60)}:${String(r % 60).padStart(2, "0")}`; $("restL").textContent = "Descanso"; return; }
  if (avisoFin !== S.descanso.fin) {
    avisoFin = S.descanso.fin;
    // solo avisa si acaba de terminar con la página a la vista
    if (!document.hidden && ahora - S.descanso.fin < 5000) { if (E.prefs.sonido) pitido(); if (E.prefs.vibrar && navigator.vibrate) navigator.vibrate([200, 100, 200]); }
    bar.classList.add("end"); $("restT").textContent = "0:00"; $("restL").textContent = "¡A por la siguiente serie!";
    setTimeout(() => { if (E.sesion && E.sesion.descanso && E.sesion.descanso.fin === avisoFin) { saltarDescanso(E.sesion); G(); tickDescanso(); } }, 2500);
  }
}
setInterval(tickDescanso, 250);
$("restPlus").addEventListener("click", () => { if (E.sesion) { sumarDescanso(E.sesion, 15, Date.now()); avisoFin = 0; G(); tickDescanso(); } });
$("restSkip").addEventListener("click", () => { if (E.sesion) { saltarDescanso(E.sesion); G(); tickDescanso(); } });

// ---------- Movilidad: lista de sesiones y modo guiado (el reloj está en movilidad.js) ----------
ICO.movilidad = '<svg viewBox="0 0 24 24"><circle cx="12" cy="4.5" r="2"/><path d="M12 7v6M5 10l7 1 7-1M9 21l3-8 3 8"/></svg>';
let GUIA = null, guiaStage = null, guiaLock = null, guiaPip = -1;
const fmtMS = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
function pip() {
  try {
    if (!audio) audio = new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === "suspended") audio.resume();
    const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime; o.frequency.value = 660; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.2, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12); o.connect(g).connect(audio.destination); o.start(t); o.stop(t + 0.14);
  } catch (e) {}
}
async function guiaPantalla() { try { if (GUIA && !GUIA.hecho && navigator.wakeLock && !guiaLock && document.visibilityState === "visible") { guiaLock = await navigator.wakeLock.request("screen"); guiaLock.addEventListener("release", () => { guiaLock = null; }); } } catch (e) { guiaLock = null; } }
function guiaSoltar() { try { if (guiaLock) guiaLock.release(); } catch (e) {} guiaLock = null; }
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && ruta() === "movilidad") guiaPantalla(); });
// empieza una sesión guiada; con «luego» es un calentamiento: no se apunta y al acabar sigue con lo que toque
function empezarGuia(ses, luego) {
  if (!audio && E.prefs.sonido) { try { audio = new (window.AudioContext || window.webkitAudioContext)(); } catch (x) {} }
  const ahora = Date.now();
  GUIA = { ses, luego: luego || null, inicio: ahora, g: guiaNueva(pasosDe(ses), ahora), hecho: false };
  guiaPip = -1;
  if (ruta() === "movilidad") pintar(); else ir("movilidad");
}
function avisoGuia() { if (document.hidden) return; if (E.prefs.sonido) pitido(); if (E.prefs.vibrar && navigator.vibrate && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) navigator.vibrate(150); }
function acabarGuia() {
  const { luego, ses, inicio } = GUIA;
  guiaSoltar();
  if (luego) { GUIA = null; luego(); return; }
  registrarMovilidad(E, ses, inicio, Date.now()); G();
  GUIA.hecho = true; pintarGuia();
}
function pintarGuia() {
  const box = $("movilidad");
  if (!GUIA) {
    if (guiaStage) { guiaStage.stop(); guiaStage = null; }
    box.innerHTML = `<h2>Movilidad</h2><p class="muted" style="margin-top:6px">Elige una sesión y sigue a la figura. No hay que apuntar nada: cada ejercicio tiene su tiempo y pasa solo al siguiente.</p>
      <div class="mlist">${SESIONES_MOV.map((s, k) => `<button type="button" data-mov="${k}"><span class="thumb" data-thumb="${s.items[0][0]}"></span><span><b>${esc(s.n)}</b><small>${esc(s.desc)}</small></span><em>${duracionMin(s)} min</em></button>`).join("")}</div>
      <p class="aviso">Orientativo: no sustituye a un profesional. Si algo duele, para.</p>`;
    ponerMiniaturas(box); return;
  }
  if (GUIA.hecho) {
    if (guiaStage) { guiaStage.stop(); guiaStage = null; }
    const min = Math.max(1, Math.round((Date.now() - GUIA.inicio) / 60000));
    box.innerHTML = `<div class="hoyc"><h2>¡Sesión hecha!</h2><p class="muted" style="margin-top:6px">${esc(GUIA.ses.n)} · ${min} min. Queda apuntada en Tu progreso.</p>
      <div class="row" style="margin-top:14px"><button type="button" class="go big" data-go="">Volver al inicio</button><button type="button" data-gm="lista">Otra sesión</button></div></div>`;
    return;
  }
  const g = GUIA.g, p = g.pasos[g.i], sig = g.pasos[g.i + 1], prep = g.fase === "prep";
  const lado = l => l === "izq" ? "lado izquierdo" : l === "der" ? "lado derecho" : "";
  box.innerHTML = `<div class="wkh"><span>${esc(GUIA.ses.n)}</span><span>Paso ${g.i + 1} de ${g.pasos.length}</span></div>
    <div class="guia"><div id="gStage"></div><div>
      <p class="gfase${prep ? "" : " ya"}">${prep ? (p.lado === "der" && g.i > 0 && g.pasos[g.i - 1].id === p.id ? "Cambia de lado" : "Prepárate") : "¡Ahora!"}</p>
      <h2>${esc(p.nombre)}</h2>${p.lado ? `<p class="muted" style="margin-top:2px">${lado(p.lado)}</p>` : ""}
      <div class="cuenta" id="gT" aria-live="off"></div><div class="barra"><i id="gB"></i></div>
      <p class="muted" style="margin-top:10px">${sig ? `Después: ${esc(sig.nombre)}${sig.lado ? ` (${lado(sig.lado)})` : ""}` : "Último ejercicio"}</p>
      <div class="row" style="margin-top:14px"><button type="button" class="go" data-gm="pausa">${g.pausa !== null ? "Seguir" : "Pausa"}</button><button type="button" data-gm="ant">Anterior</button><button type="button" data-gm="saltar">Saltar</button><button type="button" data-gm="salir">${GUIA.luego ? "Saltar calentamiento" : "Salir"}</button></div>
    </div></div>`;
  if (!guiaStage || guiaStage.ex.id !== p.id) { if (guiaStage) guiaStage.stop(); guiaStage = makeStage(byId[p.id]); }
  guiaStage.el.classList.toggle("espejo", p.lado === "der");
  $("gStage").appendChild(guiaStage.el);
  guiaPantalla(); numerosGuia();
}
function numerosGuia() {
  if (!GUIA || GUIA.hecho || !$("gT")) return;
  const g = GUIA.g, r = guiaResto(g, Date.now()), total = g.fase === "prep" ? PREP : g.pasos[g.i].secs;
  $("gT").textContent = fmtMS(r); $("gB").style.width = Math.min(100, Math.max(0, 100 - r / total * 100)) + "%";
  // cuenta atrás con pitidos cortos en los 3 últimos segundos de cada ejercicio
  if (g.fase === "trabajo" && g.pausa === null && r >= 1 && r <= 3 && r !== guiaPip && !document.hidden) { guiaPip = r; if (E.prefs.sonido) pip(); }
}
function tickGuia() {
  if (!GUIA || GUIA.hecho || ruta() !== "movilidad") return;
  const r = guiaTick(GUIA.g, Date.now());
  if (r.terminado) { avisoGuia(); acabarGuia(); return; }
  if (r.cambio) { avisoGuia(); guiaPip = -1; pintarGuia(); return; }
  numerosGuia();
}
setInterval(tickGuia, 250);
VISTAS.movilidad = {
  pintar() {
    const box = $("movilidad");
    if (!box.dataset.listo) {
      box.dataset.listo = 1;
      box.addEventListener("click", e => {
        const m = e.target.closest("[data-mov]"); if (m) { empezarGuia(SESIONES_MOV[+m.dataset.mov]); return; }
        const b = e.target.closest("[data-gm]"); if (!b) return;
        const w = b.dataset.gm, ahora = Date.now();
        if (w === "lista") { GUIA = null; pintarGuia(); return; }
        if (!GUIA || GUIA.hecho) return;
        const g = GUIA.g;
        if (w === "pausa") { if (g.pausa !== null) guiaSeguir(g, ahora); else guiaPausar(g, ahora); pintarGuia(); }
        if (w === "ant") { guiaAnterior(g, ahora); guiaPip = -1; pintarGuia(); }
        if (w === "saltar") { guiaPip = -1; if (guiaSaltar(g, ahora).terminado) acabarGuia(); else pintarGuia(); }
        if (w === "salir") {
          if (GUIA.luego) { const l = GUIA.luego; GUIA = null; guiaSoltar(); l(); return; }
          const fuera = () => { GUIA = null; guiaSoltar(); pintarGuia(); };
          if (g.pasos.length - g.i > 2) confirmar("¿Dejas la sesión? No se apuntará.", fuera, "Salir"); else fuera();
        }
      });
    }
    pintarGuia();
  },
  // al irse a otra pantalla en mitad de una sesión, se queda en pausa; un calentamiento abandonado se descarta
  // (solo tiene sentido justo antes de Empezar y, si no, al terminarlo arrancaría un entrenamiento viejo)
  salir() { if (guiaStage) { guiaStage.stop(); guiaStage = null; } guiaSoltar(); if (GUIA && (GUIA.hecho || GUIA.luego)) GUIA = null; else if (GUIA) guiaPausar(GUIA.g, Date.now()); }
};

// ---------- Tu progreso ----------
let calMes = null, abierto = null;
const MES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const fechaCorta = iso => { const d = fechaDe(iso); return `${DAYN[d.getDay()].slice(0, 3).toLowerCase()} ${d.getDate()} ${MES[d.getMonth()].slice(0, 3)}`; };
const fmtValor = (t, v) => v == null ? "" : t === "peso" ? String(v).replace(".", ",") + " kg" : t === "reps" ? v + " rep." : v >= 120 ? Math.round(v / 6) / 10 + " min" : v + " s";
// mejor marca de cada sesión, de más antigua a más reciente
function puntos(id) {
  const out = [];
  for (const h of E.historial) for (const e of h.ejercicios || []) if (e.id === id) { const m = mejorDe(id, e.series || []); if (m.valor != null) out.push({ fecha: h.fecha, v: m.valor, tipo: m.tipo }); }
  return out.sort((a, b) => a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : 0);
}
function grafico(P) {
  if (P.length < 2) return '<p class="note">Con dos entrenamientos de este ejercicio verás aquí la gráfica.</p>';
  const W = 320, H = 150, pad = 26, vs = P.map(p => p.v), lo = Math.min(...vs), hi = Math.max(...vs), rg = hi - lo || 1;
  const x = i => pad + i * (W - pad - 10) / (P.length - 1), y = v => H - 22 - (v - lo) / rg * (H - 44);
  const pts = P.map((p, i) => `${x(i).toFixed(1)},${y(p.v).toFixed(1)}`).join(" ");
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Evolución: de ${fmtValor(P[0].tipo, P[0].v)} a ${fmtValor(P[P.length - 1].tipo, P[P.length - 1].v)}">
    <line x1="${pad}" y1="${H - 22}" x2="${W - 10}" y2="${H - 22}" stroke="currentColor" stroke-opacity=".2"/>
    <polyline points="${pts}" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>
    ${P.map((p, i) => `<circle cx="${x(i).toFixed(1)}" cy="${y(p.v).toFixed(1)}" r="4" fill="currentColor"/>`).join("")}
    <text x="${pad}" y="${H - 6}" font-size="11" fill="var(--soft)">${fechaCorta(P[0].fecha)}</text><text x="${W - 10}" y="${H - 6}" font-size="11" fill="var(--soft)" text-anchor="end">${fechaCorta(P[P.length - 1].fecha)}</text>
    <text x="${x(P.length - 1).toFixed(1)}" y="${(y(P[P.length - 1].v) - 9).toFixed(1)}" font-size="12" font-weight="800" fill="var(--ink)" text-anchor="end">${fmtValor(P[P.length - 1].tipo, P[P.length - 1].v)}</text></svg>`;
}
function calendario() {
  const hoy = new Date(); if (!calMes) calMes = new Date(hoy.getFullYear(), hoy.getMonth(), 1);
  const y = calMes.getFullYear(), m = calMes.getMonth(), dias = new Date(y, m + 1, 0).getDate(), hueco = (new Date(y, m, 1).getDay() + 6) % 7;
  const hechos = new Set(E.historial.filter(esEntreno).map(h => h.fecha)), movs = new Set(E.historial.filter(h => !esEntreno(h)).map(h => h.fecha)), hoyISO = fechaISO(hoy);
  let c = ["L", "M", "X", "J", "V", "S", "D"].map(d => `<span class="h">${d}</span>`).join("") + "<span></span>".repeat(hueco);
  for (let d = 1; d <= dias; d++) { const iso = fechaISO(new Date(y, m, d)); c += `<span class="${hechos.has(iso) ? "on" : movs.has(iso) ? "mv" : ""}${iso === hoyISO ? " hoy" : ""}"${hechos.has(iso) ? ' title="Entrenaste"' : movs.has(iso) ? ' title="Movilidad"' : ""}>${d}</span>`; }
  const n = E.historial.filter(h => esEntreno(h) && h.fecha.startsWith(`${y}-${String(m + 1).padStart(2, "0")}`)).length;
  return `<div class="row" style="justify-content:space-between;max-width:420px"><button type="button" data-p="mesAnt" aria-label="Mes anterior">‹</button><b>${MES[m][0].toUpperCase() + MES[m].slice(1)} ${y} · ${plural(n, "entreno", "entrenos")}</b><button type="button" data-p="mesSig" aria-label="Mes siguiente"${y === hoy.getFullYear() && m === hoy.getMonth() ? " disabled" : ""}>›</button></div><div class="cal">${c}</div>`;
}
VISTAS.progreso = {
  pintar() {
    const box = $("progreso"), hoy = new Date();
    if (!box.dataset.listo) {
      box.dataset.listo = 1;
      box.addEventListener("click", e => {
        const b = e.target.closest("[data-p]"); if (!b) return;
        if (b.dataset.p === "mesAnt" || b.dataset.p === "mesSig") { calMes = new Date(calMes.getFullYear(), calMes.getMonth() + (b.dataset.p === "mesAnt" ? -1 : 1), 1); $("pCal").innerHTML = calendario(); }
        if (b.dataset.p === "borrar") { const h = E.historial[+b.dataset.i]; if (h) confirmar(`Borro el entrenamiento del ${fechaCorta(h.fecha)} (${h.nombre}). No se puede deshacer.`, () => { const k = E.historial.indexOf(h); if (k >= 0) E.historial.splice(k, 1); G(); this.pintar(); }, "Borrar"); }
      });
      box.addEventListener("toggle", e => { const d = e.target; if (d.tagName === "DETAILS" && d.open) { abierto = d.dataset.id; const g = d.querySelector("[data-graf]"); if (g && !g.innerHTML) g.innerHTML = grafico(puntos(d.dataset.id)); } }, true);
    }
    if (!E.historial.length) { box.innerHTML = `<h2>Tu progreso</h2><p class="empty">Aún no hay entrenamientos apuntados. Cuando termines el primero, aquí verás tus récords, tu racha y cómo subes.</p><div class="row" style="margin-top:12px"><button type="button" class="go" data-go="hoy">Ver lo que toca hoy</button></div>`; return; }
    const mes = entrenosMes(E.historial, hoy), racha = rachaSemanas(E, hoy);
    const ids = []; for (const h of E.historial) for (const e of h.ejercicios || []) if (byId[e.id] && !ids.includes(e.id)) ids.push(e.id);
    const filaEj = id => {
      const ex = byId[id], t = tipo(ex), P = puntos(id), last = P[P.length - 1], best = P.reduce((a, p) => p.v > a.v ? p : a, P[0] || { v: null }), rec = t === "peso" ? record(E.historial, id) : null, sg = sugerencia(E, id);
      const ult = ultimaVez(E.historial, id) || [], tt = t === "peso" ? "peso" : t === "libre" ? "reps" : "secs";
      const ultTxt = ult.map(s => t === "peso" ? `${String(s.kg ?? "–").replace(".", ",")}×${s.reps ?? "–"}` : t === "libre" ? `${s.reps ?? "–"}` : fmtValor("secs", s.secs)).join(", ");
      const e1 = rec ? e1rm(rec.kg, rec.reps) : null;
      return `<details data-id="${id}"${abierto === id ? " open" : ""}><summary><span class="thumb" data-thumb="${id}"></span><span><b>${esc(ex.n)}</b><small>Récord: ${rec ? `${String(rec.kg).replace(".", ",")} kg × ${rec.reps}` : best && best.v != null ? fmtValor(tt, best.v) : "–"}${last ? ` · última vez ${fechaCorta(last.fecha)}` : ""}</small>${sg ? `<span class="sug">${esc(sg.texto)}</span>` : ""}</span></summary>
        <div class="pb"><div data-graf>${abierto === id ? grafico(P) : ""}</div><p class="note" style="margin-top:6px">Última vez: ${esc(ultTxt) || "–"}${e1 ? ` · 1RM estimado ${Math.round(e1)} kg` : ""}</p></div></details>`;
    };
    box.innerHTML = `<h2>Tu progreso</h2>
      <div class="sum"><div><b>${mes}</b><small>${mes === 1 ? "entrenamiento" : "entrenamientos"} este mes</small></div><div><b>${racha}</b><small>${racha === 1 ? "semana seguida" : "semanas seguidas"} cumpliendo tus ${plural(Math.max(1, E.dias.length), "día", "días")}</small></div><div><b>${E.historial.filter(esEntreno).length}</b><small>en total</small></div>${movilidadMes(E.historial, hoy) ? `<div><b>${movilidadMes(E.historial, hoy)}</b><small>${movilidadMes(E.historial, hoy) === 1 ? "sesión" : "sesiones"} de movilidad este mes</small></div>` : ""}</div>
      <div class="sect"><h3>Calendario</h3><div id="pCal">${calendario()}</div></div>
      <div class="sect"><h3>Por ejercicio</h3><p class="note" style="margin-bottom:8px">Toca uno para ver cómo has ido subiendo.</p><div class="prx">${ids.map(filaEj).join("") || '<p class="note">Sin datos todavía.</p>'}</div></div>
      <div class="sect"><h3>Entrenamientos</h3><ul class="hist">${E.historial.slice(0, 60).map((h, i) => { const ns = (h.ejercicios || []).reduce((a, e) => a + (e.series || []).length, 0); return `<li><b>${fechaCorta(h.fecha)} · ${esc(h.nombre || "Entrenamiento")}</b><span>${h.tipo === "movilidad" ? `Movilidad · ${Math.max(1, Math.round(((h.fin || 0) - (h.inicio || 0)) / 60000))} min` : plural(ns, "serie", "series")}</span><button type="button" data-p="borrar" data-i="${i}" aria-label="Borrar el entrenamiento del ${fechaCorta(h.fecha)}">Borrar</button></li>`; }).join("")}</ul></div>`;
    ponerMiniaturas(box);
  }
};

// ---------- arranque (siempre al final) ----------
for (const r of Object.keys(RUTAS)) if (!VISTAS[r]) VISTAS[r] = { pintar() { $(r).innerHTML = '<p class="empty">En construcción.</p>'; } };
pintar();
