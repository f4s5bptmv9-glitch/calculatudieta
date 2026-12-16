// Figura 2D (pictograma) dibujada sobre el esqueleto del motor de movimiento, material del gimnasio y mapa de músculos.
const SVGNS = "http://www.w3.org/2000/svg";
function svgEl(tag, attrs, parent) { const e = document.createElementNS(SVGNS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; }
const f2 = v => (Math.round(v * 1000) / 1000).toString();

const BLUE = "#1d5cff", BLUE2 = "#8fb0ff", BODY = "#27313d", FAR = "#a4aeb9", FARB = "#b9cbff";
const METAL = "#8a939d", PLATE = "#4a535e", PAD = "#6f7884", BAND = "#ff6d1a";

// ---------- músculos del catálogo -> zonas del mapa ----------
const MUSK = {
  "Cuádriceps": ["quads"], "Glúteos": ["glutes"], "Core": ["abs", "oblique", "lowback"], "Isquiotibiales": ["hams"],
  "Pecho": ["pecs"], "Pecho alto": ["pecs"], "Tríceps": ["triceps"], "Hombros": ["frontdelt", "reardelt"], "Abdomen": ["abs", "oblique"],
  "Lumbares": ["lowback"], "Espalda": ["lats", "traps"], "Piernas": ["quads", "hams", "glutes", "calves"], "Cardio": ["quads", "calves"],
  "Gemelos": ["calves"], "Bíceps": ["biceps"], "Hombro posterior": ["reardelt"], "Antebrazos": ["forearm"], "Dorsales": ["lats"],
  "Espalda media": ["lats", "traps"], "Espalda alta": ["traps"], "Flexores de cadera": ["quads"], "Aductores": ["adductor"]
};
function muscleLevels(ex) {
  const lv = {};
  ex.m.forEach((m, i) => { for (const k of MUSK[m] || []) lv[k] = Math.max(lv[k] || 0, i === 0 ? 2 : 1); });
  return lv;
}

// ---------- vista y proyección ----------
// de lado salvo cuando el trabajo va hacia los lados y la persona no está tumbada
function viewFor(ex, fr) {
  let dx = 0, dz = 0;
  for (const k of ["handL", "handR", "kneeL", "kneeR", "elL", "elR", "ankleL", "ankleR"]) { dx += Math.abs(fr.pA[k][0] - fr.pB[k][0]); dz += Math.abs(fr.pA[k][2] - fr.pB[k][2]); }
  const td = unit(sub(fr.pA.neck, fr.pA.pelvis)), lying = Math.abs(td[1]) < 0.5;
  return !lying && dx > dz * 8 ? "front" : "side";
}
// de lado: mirando desde la derecha de la persona, que mira a la derecha; lo del lado lejano se desplaza un poco arriba a la izquierda
const proj = (p, v) => v === "side" ? [p[2] - p[0] * 0.3, -p[1] - p[0] * 0.12] : [p[0], -p[1] + p[2] * 0.12];
const depth = (p, v) => v === "side" ? -p[0] : p[2];

// ---------- primitivas ----------
function cap(g, a, b, r1, r2, col) {
  const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1e-6, n = [-dy / d, dx / d];
  const P = [[a[0] + n[0] * r1, a[1] + n[1] * r1], [b[0] + n[0] * r2, b[1] + n[1] * r2], [b[0] - n[0] * r2, b[1] - n[1] * r2], [a[0] - n[0] * r1, a[1] - n[1] * r1]];
  svgEl("polygon", { points: P.map(q => f2(q[0]) + "," + f2(q[1])).join(" "), fill: col }, g);
  svgEl("circle", { cx: f2(a[0]), cy: f2(a[1]), r: f2(r1), fill: col }, g);
  svgEl("circle", { cx: f2(b[0]), cy: f2(b[1]), r: f2(r2), fill: col }, g);
}
function hull(P) {
  const p = P.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]), cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const q of p) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (const q of p.slice().reverse()) { while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}
const cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
// gira v con la rotación mínima que lleva "de" a "a" (como setFromUnitVectors)
function rotMin(v, de, a) {
  const c = de[0] * a[0] + de[1] * a[1] + de[2] * a[2];
  if (c > 0.99999) return v;
  let k = cross3(de, a), s = Math.hypot(...k);
  if (s < 1e-6) { k = Math.abs(de[0]) < 0.9 ? cross3(de, [1, 0, 0]) : cross3(de, [0, 1, 0]); s = Math.hypot(...k); }
  k = k.map(x => x / s);
  const th = Math.atan2(s, c), ct = Math.cos(th), st = Math.sin(th), kv = cross3(k, v), kd = k[0] * v[0] + k[1] * v[1] + k[2] * v[2];
  return [0, 1, 2].map(i => v[i] * ct + kv[i] * st + k[i] * kd * (1 - ct));
}
// lienzo de material: cada pieza va detrás o delante del cuerpo según su profundidad, y se apunta el contorno para encuadrar
function propCanvas(gB, gF, v) {
  const box = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  const grp = c => (depth(c, v) > 0.08 ? gF : gB);
  const note = P => { for (const q of P) { box.x0 = Math.min(box.x0, q[0]); box.x1 = Math.max(box.x1, q[0]); box.y0 = Math.min(box.y0, q[1]); box.y1 = Math.max(box.y1, q[1]); } };
  const poly = (g, P3, fill) => { const P = hull(P3.map(p => proj(p, v))); note(P); svgEl("polygon", { points: P.map(q => f2(q[0]) + "," + f2(q[1])).join(" "), fill, stroke: fill, "stroke-width": 0.006, "stroke-linejoin": "round" }, g); };
  return {
    box,
    // caja con ejes u, v, w (unitarios) y medias medidas
    box3(c, half, fill, axes = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], g) {
      const P = [];
      for (const a of [-1, 1]) for (const b of [-1, 1]) for (const d of [-1, 1]) P.push([0, 1, 2].map(i => c[i] + axes[0][i] * half[0] * a + axes[1][i] * half[1] * b + axes[2][i] * half[2] * d));
      poly(g || grp(c), P, fill);
    },
    // cilindro o disco: centro, eje unitario, radio, media longitud
    cyl(c, ax, r, hl, fill, g) {
      const t = Math.abs(ax[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], e1 = unit(cross3(ax, t)), e2 = cross3(ax, e1), P = [];
      for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2, o = [0, 1, 2].map(k => e1[k] * Math.cos(a) * r + e2[k] * Math.sin(a) * r); for (const s of [-1, 1]) P.push([0, 1, 2].map(k => c[k] + o[k] + ax[k] * hl * s)); }
      poly(g || grp(c), P, fill);
    },
    // varilla de a a b
    rod(a, b, w, col, g) {
      const A = proj(a, v), B = proj(b, v); note([A, B]);
      svgEl("line", { x1: f2(A[0]), y1: f2(A[1]), x2: f2(B[0]), y2: f2(B[1]), stroke: col, "stroke-width": f2(w), "stroke-linecap": "round" }, g || grp([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]));
    },
    gB, gF
  };
}

// ---------- material, con las mismas medidas y posiciones que tenía la escena 3D ----------
const PROP_TOKENS = new Set(["bar", "barBack", "barHip", "barShort", "db2", "db1", "dbR", "kb2", "plateHand", "band", "cable", "cable2", "padUA", "padChest", "plateHip", "bench", "benchCross", "chairFootR", "chairHands", "chairFeet", "chairHandsF", "pullbar", "seat", "back", "legpress", "pad", "padBack", "benchUnder", "handles", "parallels", "treadmill", "bike", "skierg", "sled", "sledPull", "rower", "sandbag", "medball"]);
function drawProps(gB, gF, ex, pts, v) {
  gB.innerHTML = ""; gF.innerHTML = "";
  const K = propCanvas(gB, gF, v), list = (ex.a.prop || "").split(" ").filter(Boolean);
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], hm = mid(pts.handL, pts.handR);
  const td = unit(sub(pts.neck, pts.pelvis)), tf = [0, -td[2], td[1]], X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1];
  const barbell = (c, len, r) => {
    K.rod([c[0] - len / 2, c[1], c[2]], [c[0] + len / 2, c[1], c[2]], 0.03, METAL, gB);
    for (const s of [-1, 1]) K.cyl([c[0] + s * (len / 2 - 0.18), c[1], c[2]], X, r, 0.025, PLATE);
  };
  const dumb = (c, ax) => { K.rod(plus(c, ax, -0.13), plus(c, ax, 0.13), 0.028, METAL); for (const s of [-0.1, 0.1]) K.cyl(plus(c, ax, s), ax, 0.055, 0.03, PLATE); };
  for (const p of list) {
    if (p === "bar" || p === "barBack") barbell([0, hm[1], hm[2]], 1.8, 0.22);
    if (p === "barHip") barbell([pts.pelvis[0], pts.pelvis[1] + 0.17, pts.pelvis[2] + 0.02], 1.8, 0.22);
    if (p === "barShort") barbell([0, hm[1], hm[2]], 1.2, 0.12);
    if (p === "db2") { dumb(pts.handL, X); dumb(pts.handR, X); }
    if (p === "db1") dumb([0, hm[1] + 0.02, hm[2]], Y);
    if (p === "dbR") dumb(pts.handR, Y);
    if (p === "kb2") for (const S of ["L", "R"]) { const h = pts["hand" + S]; K.cyl([h[0], h[1] - 0.1, h[2]], X, 0.075, 0.07, PLATE); K.cyl([h[0], h[1] - 0.03, h[2]], X, 0.05, 0.012, METAL); }
    if (p === "plateHand") K.cyl([hm[0], hm[1] + 0.02, hm[2]], Z, 0.15, 0.018, PLATE);
    if (p === "plateHip") K.cyl([pts.pelvis[0], pts.pelvis[1] - 0.2, pts.pelvis[2] + 0.2], Z, 0.16, 0.02, PLATE);
    if (p === "band") for (const S of ["L", "R"]) K.rod([pts["ankle" + S][0], 0.02, pts["ankle" + S][2] + 0.05], pts["hand" + S], 0.016, BAND);
    if (p === "cable2") for (const [x, S] of [[0.95, "L"], [-0.95, "R"]]) { K.box3([x, 1.05, 0], [0.06, 1.05, 0.06], METAL); K.rod([x, 1.95, 0], pts["hand" + S], 0.01, METAL); }
    if (p === "cable") {
      const [x, y, z] = ex.a.cable, H = Math.max(y + 0.15, 1.3), pz = ex.a.post || Math.max(z + 0.1, 0.45);
      K.box3([x, H / 2, pz], [0.06, H / 2, 0.06], METAL, undefined, gB);
      if (pz > z + 0.11) K.box3([x, y + 0.07, (pz + z) / 2], [0.04, 0.04, (pz - z) / 2], METAL, undefined, gB);
      K.cyl([x, y, z], X, 0.06, 0.015, PLATE, gB);
      const hc = ex.a.hand ? pts["hand" + ex.a.hand] : hm, hl = (ex.a.handle || 0.25) / 2;
      K.rod(ex.a.cable, hc, 0.01, METAL); K.rod([hc[0] - hl, hc[1], hc[2]], [hc[0] + hl, hc[1], hc[2]], 0.028, METAL);
    }
    if (p === "padUA") {
      const sm = mid(pts.shL, pts.shR), em = mid(pts.elL, pts.elR), d = unit(sub(em, sm)), c0 = plus(sm, sub(em, sm), 0.72);
      const ax = [rotMin(X, Z, d), rotMin(Y, Z, d), d], c = plus(c0, ax[1], -0.075);
      K.box3(c, [0.22, 0.03, 0.13], PAD, ax, gB); const top = c[1] - 0.05; K.rod([0, 0, c[2]], [0, Math.max(top, 0.01), c[2]], 0.06, METAL, gB);
    }
    if (p === "padChest") {
      const c = plus(plus(pts.chest, tf, 0.15), td, -0.1);
      K.box3(c, [0.17, 0.03, 0.375], PAD, [X, tf, [-td[0], -td[1], -td[2]]], gB); const top = c[1] - 0.25; K.rod([0, 0, c[2] + 0.15], [0, Math.max(top, 0.01), c[2] + 0.15], 0.07, METAL, gB);
    }
    if (p === "bench") { K.box3([0, 0.41, -0.32], [0.16, 0.03, 0.575], PAD, undefined, gB); K.box3([0, 0.19, -0.32], [0.11, 0.19, 0.45], METAL, undefined, gB); }
    if (p === "benchCross") K.box3([0, 0.21, pts.chest[2] - 0.02], [0.55, 0.21, 0.18], PAD, undefined, gB);
    if (/^chair/.test(p)) {
      const cz = p === "chairFootR" ? pts.ankleR[2] - 0.05 : p === "chairHandsF" ? pts.handL[2] + 0.13 : p === "chairFeet" ? (pts.toeL[2] + pts.toeR[2]) / 2 - 0.04 : pts.handL[2] - 0.14;
      const cx = p === "chairFootR" ? pts.toeR[0] : 0;
      K.box3([cx, 0.425, cz], [0.225, 0.025, 0.21], PAD, undefined, gB);
      for (const [x, z] of [[-0.19, -0.18], [0.19, -0.18], [-0.19, 0.18], [0.19, 0.18]]) K.rod([cx + x, 0, cz + z], [cx + x, 0.4, cz + z], 0.035, METAL, gB);
    }
    if (p === "pullbar") { const h = ex.a.hang; K.rod([-0.7, h, 0], [0.7, h, 0], 0.036, METAL); for (const x of [-0.7, 0.7]) K.rod([x, 0, 0], [x, h, 0], 0.06, METAL, gB); }
    if (p === "seat") { const top = pts.pelvis[1] - 0.12; K.box3([0, top - 0.03, pts.pelvis[2] + 0.04], [0.23, 0.03, 0.22], PAD, undefined, gB); K.rod([0, 0, pts.pelvis[2] + 0.04], [0, Math.max(top - 0.06, 0.01), pts.pelvis[2] + 0.04], 0.07, METAL, gB); }
    if (p === "back") { const m = plus(mid(pts.pelvis, pts.neck), tf, -0.2); K.box3(m, [0.21, 0.31, 0.035], PAD, [X, td, tf], gB); }
    if (p === "legpress") { const am = mid(pts.ankleL, pts.ankleR), hp = mid(pts.hipL, pts.hipR), ld = unit(sub(am, hp)); K.box3(plus(am, ld, 0.1), [0.3, 0.02, 0.21], METAL, [rotMin(X, Y, ld), ld, rotMin(Z, Y, ld)], gB); }
    if (p === "pad" || p === "padBack") { const am = mid(pts.ankleL, pts.ankleR), kn = mid(pts.kneeL, pts.kneeR), sd = unit(sub(am, kn)), s = p === "pad" ? 1 : -1; K.cyl([0, am[1] + sd[2] * 0.09 * s, am[2] - sd[1] * 0.09 * s], X, 0.05, 0.18, PAD, gB); }
    if (p === "benchUnder") { const top = Math.min(pts.pelvis[1], pts.chest[1]) - 0.11, zc = pts.pelvis[2] + 0.2; K.box3([0, top - 0.03, zc], [0.17, 0.03, 0.65], PAD, undefined, gB); K.box3([0, (top - 0.06) / 2, zc], [0.06, Math.max((top - 0.06) / 2, 0.005), 0.25], METAL, undefined, gB); }
    if (p === "handles") for (const S of ["L", "R"]) { const h = pts["hand" + S]; K.rod([h[0], h[1] - 0.08, h[2]], [h[0], h[1] + 0.08, h[2]], 0.036, METAL); }
    if (p === "parallels") {
      const y = ex.a.hang - 0.02, z = hm[2];
      for (const S of ["L", "R"]) { const x = pts["hand" + S][0]; K.rod([x, y, z - 0.45], [x, y, z + 0.45], 0.044, METAL); for (const zz of [z - 0.4, z + 0.4]) K.rod([x, 0, zz], [x, y, zz], 0.05, METAL, gB); }
    }
    if (p === "treadmill") { K.box3([0, 0.06, -0.1], [0.375, 0.06, 0.85], PAD, undefined, gB); for (const x of [-0.33, 0.33]) K.box3([x, 0.6, 0.72], [0.025, 0.55, 0.025], METAL, undefined, gB); K.box3([0, 1.15, 0.72], [0.375, 0.11, 0.06], PLATE, undefined, gB); }
    if (p === "skierg") {
      K.box3([0, 0.02, 0.72], [0.32, 0.02, 0.28], METAL, undefined, gB); K.box3([0, 1.08, 0.86], [0.11, 1.06, 0.07], PLATE, undefined, gB);
      K.cyl([0, 1.95, 0.8], Z, 0.09, 0.03, METAL, gB);
      for (const S of ["L", "R"]) { const h = pts["hand" + S]; K.rod([0, 1.95, 0.79], h, 0.01, METAL, gB); K.rod([h[0], h[1] - 0.07, h[2]], [h[0], h[1] + 0.07, h[2]], 0.034, PAD); }
    }
    if (p === "sled" || p === "sledPull") {
      const zs = p === "sled" ? Math.max(pts.handL[2], pts.handR[2]) + 0.5 : 1.3;
      K.box3([0, 0.06, zs], [0.34, 0.04, 0.42], METAL, undefined, gB); K.box3([0, 0.17, zs], [0.26, 0.07, 0.3], PAD, undefined, gB);
      K.cyl([0, 0.3, zs], Y, 0.2, 0.06, PLATE, gB);
      if (p === "sled") for (const S of ["L", "R"]) { const h = pts["hand" + S]; K.rod([h[0], 0.12, zs - 0.38], [h[0], h[1], h[2] + 0.02], 0.04, METAL, gB); }
      else for (const S of ["L", "R"]) K.rod([0, 0.12, zs - 0.4], pts["hand" + S], 0.022, BAND);
    }
    if (p === "rower") {
      const fz = pts.ankleL[2], top = pts.pelvis[1] - 0.12;
      K.box3([0, 0.14, fz - 0.75], [0.07, 0.04, 1.0], METAL, undefined, gB);
      K.cyl([0, 0.38, fz + 0.38], X, 0.26, 0.1, PLATE, gB);
      K.box3([0, 0.2, fz + 0.06], [0.16, 0.12, 0.03], METAL, [X, [0, Math.cos(0.5), -Math.sin(0.5)], [0, Math.sin(0.5), Math.cos(0.5)]], gB);
      K.box3([0, top - 0.03, pts.pelvis[2]], [0.16, 0.03, 0.15], PAD, undefined, gB); K.rod([0, 0.18, pts.pelvis[2]], [0, top - 0.06, pts.pelvis[2]], 0.05, METAL, gB);
      K.rod([0, 0.42, fz + 0.3], hm, 0.01, METAL, gB); K.rod([hm[0] - 0.22, hm[1], hm[2]], [hm[0] + 0.22, hm[1], hm[2]], 0.034, METAL);
    }
    if (p === "sandbag") K.box3(plus(plus(pts.neck, tf, -0.11), td, -0.02), [0.3, 0.09, 0.1], PLATE, [X, td, tf], gB);
    if (p === "medball") { K.rod([0, 0, 0.8], [0, 3.0, 0.8], 0.03, PAD, gB); K.rod([0, 2.63, 0.78], [0, 2.87, 0.78], 0.05, BAND, gB); K.cyl([hm[0], hm[1], hm[2] + 0.1], X, 0.13, 0.12, PLATE); }
    if (p === "bike") {
      const top = pts.pelvis[1] - 0.12;
      K.cyl([0, 0.32, 0.62], X, 0.22, 0.03, PLATE, gB); K.box3([0, 0.025, 0.25], [0.25, 0.025, 0.55], METAL, undefined, gB);
      K.box3([0, top - 0.03, pts.pelvis[2]], [0.1, 0.03, 0.14], PAD, undefined, gB); K.rod([0, 0, pts.pelvis[2]], [0, top - 0.06, pts.pelvis[2]], 0.06, METAL, gB);
      K.rod([0, 0, hm[2] + 0.03], [0, hm[1], hm[2] + 0.03], 0.06, METAL, gB); K.rod([-0.22, hm[1], hm[2]], [0.22, hm[1], hm[2]], 0.036, METAL);
    }
  }
  return K.box;
}

// ---------- figura ----------
// perfil del tronco a lo largo de la columna: [fracción cadera->cuello, hondo hacia delante, hondo hacia atrás] en metros
const TOR = [[-0.1, 0.085, 0.12], [0.02, 0.095, 0.14], [0.22, 0.085, 0.1], [0.45, 0.09, 0.095], [0.68, 0.13, 0.11], [0.86, 0.125, 0.115], [1.0, 0.085, 0.095], [1.08, 0.05, 0.06]];
const TORW = [[-0.1, 0.17], [0.05, 0.18], [0.3, 0.15], [0.55, 0.16], [0.8, 0.2], [0.95, 0.2], [1.04, 0.1]];
function torsoZone(ex) { return ex.m.some(m => /^Pecho/.test(m)) ? "chest" : ex.m.some(m => /Espalda|Dorsales/.test(m)) ? "back" : "abs"; }
function drawFigure(g, ex, pts, v, torsoHi) {
  g.innerHTML = "";
  const P = k => proj(pts[k], v), hi = new Set(ex.hi || []);
  const near = depth(pts.hipR, v) >= depth(pts.hipL, v) ? "R" : "L", far = near === "R" ? "L" : "R";
  const limb = (S, isFar) => {
    const c = (part, base) => hi.has(part) ? (isFar ? FARB : BLUE) : base, base = isFar ? FAR : BODY, k = isFar ? 0.92 : 1;
    cap(g, P("hip" + S), P("knee" + S), 0.085 * k, 0.058 * k, c("thigh", base));
    cap(g, P("knee" + S), P("ankle" + S), 0.058 * k, 0.037 * k, c("shin", base));
    cap(g, P("heel" + S), P("toe" + S), 0.034 * k, 0.026 * k, base);
  };
  const arm = (S, isFar) => {
    const c = (part, base) => hi.has(part) ? (isFar ? FARB : BLUE) : base, base = isFar ? FAR : BODY, k = isFar ? 0.92 : 1;
    cap(g, P("sh" + S), P("el" + S), 0.056 * k, 0.045 * k, c("ua", base));
    cap(g, P("el" + S), P("wr" + S), 0.045 * k, 0.034 * k, c("fa", base));
    cap(g, P("wr" + S), P("hand" + S), 0.034 * k, 0.03 * k, base);
  };
  // de frente los dos lados están a la vista: ninguno va en gris
  const fr = v === "side";
  limb(far, fr); arm(far, fr);
  const pel = pts.pelvis, nk = pts.neck, td = unit(sub(nk, pel)), tf = [0, -td[2], td[1]], len = Math.hypot(...sub(nk, pel));
  let poly;
  if (v === "side") poly = TOR.map(([s, a]) => proj(plus(plus(pel, td, s * len), tf, a), v)).concat(TOR.map(([s, , b]) => proj(plus(plus(pel, td, s * len), tf, -b), v)).reverse());
  else poly = TORW.map(([s, w]) => proj(plus(plus(pel, td, s * len), [1, 0, 0], w), v)).concat(TORW.map(([s, w]) => proj(plus(plus(pel, td, s * len), [1, 0, 0], -w), v)).reverse());
  svgEl("polygon", { points: poly.map(q => f2(q[0]) + "," + f2(q[1])).join(" "), fill: BODY, stroke: BODY, "stroke-width": 0.035, "stroke-linejoin": "round" }, g);
  if (hi.has("pelvis")) { const c = proj(v === "side" ? plus(pel, tf, -0.07) : plus(pel, td, -0.02), v); svgEl("ellipse", { cx: f2(c[0]), cy: f2(c[1]), rx: v === "side" ? 0.075 : 0.15, ry: 0.075, fill: BLUE }, g); }
  if (hi.has("torso")) {
    const zone = torsoHi || torsoZone(ex), s = zone === "chest" ? 0.74 : zone === "back" ? 0.62 : 0.32, side = zone === "back" ? -0.055 : 0.05;
    const c = proj(v === "side" ? plus(plus(pel, td, s * len), tf, side) : plus(pel, td, s * len), v);
    svgEl("ellipse", { cx: f2(c[0]), cy: f2(c[1]), rx: v === "side" ? 0.07 : 0.14, ry: zone === "abs" ? 0.11 : 0.08, fill: BLUE }, g);
  }
  cap(g, P("neck"), proj(plus(nk, td, 0.07), v), 0.042, 0.042, BODY);
  const hc = proj(plus(nk, td, 0.135), v);
  svgEl("circle", { cx: f2(hc[0]), cy: f2(hc[1]), r: 0.1, fill: BODY }, g);
  limb(near, false); arm(near, false);
}

// ---------- escenario animado ----------
// encuadre del movimiento completo (cuerpo y material en varias fases) con el suelo
function frameBox(ex, fr, v) {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  const gB = svgEl("g", {}), gF = svgEl("g", {});
  for (const u of [0, 0.25, 0.5, 0.75, 1]) {
    const p = bodyAt(ex, fr, u);
    for (const k in p) if (!/^fd/.test(k)) { const q = proj(p[k], v); x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }
    const b = drawProps(gB, gF, ex, p, v);
    if (isFinite(b.x0)) { x0 = Math.min(x0, b.x0); x1 = Math.max(x1, b.x1); y0 = Math.min(y0, b.y0); y1 = Math.max(y1, b.y1); }
  }
  y0 -= 0.14; y1 = Math.max(y1, 0.02); x0 -= 0.12; x1 += 0.12;
  const h = Math.max(y1 - y0 + 0.12, (x1 - x0) * 0.75), w = h * 4 / 3, cx = (x0 + x1) / 2, top = y1 + 0.06 - h;
  return { x: cx - w / 2, y: top, w, h, cx };
}
function sceneSVG(ex, fr, v) {
  const b = frameBox(ex, fr, v);
  const svg = svgEl("svg", { viewBox: `${f2(b.x)} ${f2(b.y)} ${f2(b.w)} ${f2(b.h)}`, preserveAspectRatio: "xMidYMid meet", role: "img", "aria-label": ex.n });
  svgEl("ellipse", { cx: f2(b.cx), cy: 0.012, rx: f2(b.w * 0.36), ry: 0.025, fill: "#000", opacity: 0.07 }, svg);
  svgEl("line", { x1: f2(b.x), y1: 0.004, x2: f2(b.x + b.w), y2: 0.004, stroke: "currentColor", "stroke-opacity": 0.18, "stroke-width": 0.008 }, svg);
  const gB = svgEl("g", {}, svg), gS = svgEl("g", {}, svg), gF = svgEl("g", {}, svg);
  return { svg, gB, gS, gF };
}
const STAGES = new Set();
let stageRaf = 0, stageLast = 0;
function stageLoop(now) {
  const dt = Math.min((now - (stageLast || now)) / 1000, 0.1); stageLast = now; stageRaf = 0;
  let any = false;
  for (const s of STAGES) {
    if (!s.visible || !s.running || document.hidden) continue;
    any = true; s.t += dt; s.draw(phase(s.ex, s.t, s.slow));
  }
  if (any) stageRaf = requestAnimationFrame(stageLoop); else stageLast = 0;
}
function kickStages() { if (!stageRaf) stageRaf = requestAnimationFrame(stageLoop); }
if (typeof document.addEventListener === "function") document.addEventListener("visibilitychange", () => { if (!document.hidden) kickStages(); });
let stageIO = null;
function makeStage(ex) {
  const fr = frameFor(ex), v = viewFor(ex, fr), sc = sceneSVG(ex, fr, v), tz = torsoZone(ex);
  const el = document.createElement("div"); el.className = "stage"; el.appendChild(sc.svg);
  const s = {
    ex, t: 0, slow: false, running: true, visible: true, el,
    draw(u) { const pts = bodyAt(ex, fr, u); drawProps(sc.gB, sc.gF, ex, pts, v); drawFigure(sc.gS, ex, pts, v, tz); },
    play() { s.running = true; STAGES.add(s); kickStages(); }, pause() { s.running = false; },
    toggle() { s.running ? s.pause() : s.play(); return s.running; },
    setSlow(b) { s.slow = !!b; }, stop() { s.running = false; STAGES.delete(s); if (stageIO) stageIO.unobserve(el); }
  };
  s.draw(0);
  if (typeof IntersectionObserver !== "undefined") {
    if (!stageIO) stageIO = new IntersectionObserver(es => { for (const e of es) for (const st of STAGES) if (st.el === e.target) st.visible = e.isIntersecting; kickStages(); });
    s.visible = false; stageIO.observe(el);
  }
  STAGES.add(s); kickStages();
  return s;
}
// miniatura fija: la pose en el 85 % del movimiento
function thumbSVG(ex) {
  const fr = frameFor(ex), v = viewFor(ex, fr), sc = sceneSVG(ex, fr, v), pts = bodyAt(ex, fr, 0.85);
  drawProps(sc.gB, sc.gF, ex, pts, v); drawFigure(sc.gS, ex, pts, v, torsoZone(ex));
  return sc.svg;
}

// ---------- mapa de músculos: zonas sobre un cuerpo sencillo, recortadas a su silueta ----------
const MB = { sh: [37, 52], el: [31, 96], wr: [27, 133], hip: [50, 130], kn: [47.5, 188], an: [46, 236] };
const lerp2 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const angOf = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI - 90;
const segEll = (a, b, t, rx, ry) => { const c = lerp2(a, b, t); return ["ellipse", { cx: f2(c[0]), cy: f2(c[1]), rx, ry, transform: `rotate(${f2(angOf(a, b))} ${f2(c[0])} ${f2(c[1])})` }]; };
const TORSO_HALF = [[60, 38], [49, 40], [40, 45], [36, 52], [38, 64], [41, 80], [43, 96], [44, 110], [45, 120], [47, 129], [53, 134], [60, 135]];
const MSH = {
  front: {
    frontdelt: [["ellipse", { cx: 39, cy: 53, rx: 7, ry: 8.5 }]],
    pecs: [["path", { d: "M59 47L47 46Q41 50 41 58Q43 66 52 68Q57 68 59 65Z" }]],
    biceps: [segEll(MB.sh, MB.el, 0.58, 5.2, 15)],
    forearm: [segEll(MB.el, MB.wr, 0.38, 4.6, 13)],
    abs: [["rect", { x: 54.5, y: 71, width: 5, height: 10, rx: 1.5 }], ["rect", { x: 54.5, y: 83, width: 5, height: 10, rx: 1.5 }], ["rect", { x: 54.5, y: 95, width: 5, height: 11, rx: 1.5 }]],
    oblique: [["path", { d: "M44 74Q46 92 46.5 110L52 108Q51 90 51.5 72Z" }]],
    quads: [segEll(MB.hip, MB.kn, 0.52, 9, 25)],
    adductor: [["ellipse", { cx: 56, cy: 146, rx: 3.6, ry: 12 }]],
    calves: [segEll(MB.kn, MB.an, 0.32, 4.6, 15)]
  },
  back: {
    traps: [["path", { d: "M60 36L50 41L43 47Q52 52 60 72Z" }]],
    reardelt: [["ellipse", { cx: 39, cy: 53, rx: 7, ry: 8.5 }]],
    lats: [["path", { d: "M45 57Q40 70 44.5 94Q53 88 58.5 76L58.5 64Z" }]],
    triceps: [segEll(MB.sh, MB.el, 0.55, 5.4, 16)],
    forearm: [segEll(MB.el, MB.wr, 0.38, 4.6, 13)],
    lowback: [["ellipse", { cx: 56, cy: 104, rx: 3.4, ry: 11 }]],
    glutes: [["ellipse", { cx: 52.5, cy: 128, rx: 8.5, ry: 9.5 }]],
    hams: [segEll(MB.hip, MB.kn, 0.58, 8.5, 22)],
    calves: [segEll(MB.kn, MB.an, 0.3, 6.4, 15)]
  }
};
let mapSeq = 0;
function bodyShapes(parent, fill) {
  const half = TORSO_HALF.concat(TORSO_HALF.slice().reverse().map(([x, y]) => [120 - x, y]));
  svgEl("polygon", { points: half.map(p => p.join(",")).join(" "), fill }, parent);
  svgEl("circle", { cx: 60, cy: 20, r: 12, fill }, parent);
  svgEl("rect", { x: 54, y: 28, width: 12, height: 13, rx: 4, fill }, parent);
  for (const m of [1, -1]) {
    const X = x => m === 1 ? x : 120 - x, C = (a, b, r1, r2) => cap(parent, [X(a[0]), a[1]], [X(b[0]), b[1]], r1, r2, fill);
    C(MB.sh, MB.el, 7.6, 6.2); C(MB.el, MB.wr, 6.2, 4.3); C(MB.wr, [26, 141], 4.3, 4.6);
    C(MB.hip, MB.kn, 11.5, 7.2); C(MB.kn, MB.an, 7.6, 4.6); C(MB.an, [45, 244], 4.6, 4);
  }
}
function muscleMap(side, lv) {
  const id = "mmap" + (mapSeq++), svg = svgEl("svg", { viewBox: "0 0 120 252", class: "mm", role: "img", "aria-label": side === "front" ? "Músculos, de frente" : "Músculos, de espaldas" });
  const cp = svgEl("clipPath", { id }, svgEl("defs", {}, svg));
  bodyShapes(cp, "#000");
  bodyShapes(svgEl("g", { class: "mm-edge" }, svg), "var(--mm-edge, #cfd6de)");
  bodyShapes(svgEl("g", { class: "mm-body", transform: "translate(60 126) scale(0.985) translate(-60 -126)" }, svg), "var(--mm-body, #f1f4f7)");
  const mus = svgEl("g", { "clip-path": `url(#${id})` }, svg);
  for (const k in MSH[side]) {
    const fill = lv[k] === 2 ? BLUE : lv[k] === 1 ? BLUE2 : "var(--mm-base, #dde3ea)";
    for (const [tag, a] of MSH[side][k]) for (const m of [1, -1]) { const e = svgEl(tag, a, mus); e.setAttribute("fill", fill); if (m === -1) e.setAttribute("transform", "translate(120 0) scale(-1 1) " + (a.transform || "")); }
  }
  return svg;
}
