// Motor de movimiento: de los ángulos de cada ejercicio a un esqueleto 3D de puntos, con ritmo humano.
// Es el mismo que movía al muñeco 3D; ahora lo dibuja la figura 2D (figura.js).
const D2R = Math.PI / 180;
function full(k) {
  const g = (n, d) => { const v = k[n] !== undefined ? k[n] : d; return Array.isArray(v) ? [v[0], v[1]] : [v, null]; };
  const side = (base, s, defB) => { const own = k[base + s], both = k[base]; const v = own !== undefined ? own : both !== undefined ? both : 0; return Array.isArray(v) ? [v[0], v[1]] : [v, defB]; };
  const o = { t: k.t || 0 };
  for (const s of ["L", "R"]) { o["th" + s] = side("th", s, 3); o["sh" + s] = side("sh", s, 3); o["ua" + s] = side("ua", s, 7); o["fa" + s] = side("fa", s, 7); const f = k["fo" + s] !== undefined ? k["fo" + s] : k.fo !== undefined ? k.fo : 90; o["fo" + s] = [f, 0]; }
  return o;
}
function mix(a, b, t) { const o = { t: a.t + (b.t - a.t) * t }; for (const k in a) if (k !== "t") o[k] = [a[k][0] + (b[k][0] - a[k][0]) * t, a[k][1] + (b[k][1] - a[k][1]) * t]; return o; }
function dir(a, b, s) { const A = a * D2R, B = b * D2R; return [s * Math.sin(B), -Math.cos(A) * Math.cos(B), Math.sin(A) * Math.cos(B)]; }
const add = (p, d, l) => [p[0] + d[0] * l, p[1] + d[1] * l, p[2] + d[2] * l];
const L = { torso: 0.571, thigh: 0.4288, shin: 0.4588, ua: 0.2511, fa: 0.2436, hand: 0.085, hipX: 0.114, shX: 0.212, shY: -0.065, head: 0.16, toe: 0.2, toeDn: 0.06, heel: 0.086 };
function solve(pose, ex) {
  const a = ex.a, P = [0, 0, 0], td = [0, Math.cos(pose.t * D2R), Math.sin(pose.t * D2R)];
  const pts = { pelvis: P }, neck = add(P, td, L.torso);
  pts.neck = neck; pts.head = add(neck, td, L.head); pts.chest = add(P, td, 0.39);
  for (const [S, s] of [["L", 1], ["R", -1]]) {
    const hip = [s * L.hipX, 0, 0], knee = add(hip, dir(pose["th" + S][0], pose["th" + S][1], s), L.thigh), ankle = add(knee, dir(pose["sh" + S][0], pose["sh" + S][1], s), L.shin);
    const fd = dir(pose["fo" + S][0], 0, s), nrm = [0, -fd[2], fd[1]];
    pts["hip" + S] = hip; pts["knee" + S] = knee; pts["ankle" + S] = ankle; pts["fd" + S] = fd;
    pts["toe" + S] = add(add(ankle, fd, L.toe), nrm, L.toeDn); pts["heel" + S] = add(add(ankle, nrm, L.heel), fd, -0.03);
    const up = Math.min(1, Math.max(0, (pose["ua" + S][0] - 80) / 100, ((pose["ua" + S][1] || 0) - 80) / 100)), sh = add(add(neck, td, L.shY + 0.03 * up), [s, 0, 0], L.shX), el = add(sh, dir(pose["ua" + S][0], pose["ua" + S][1], s), L.ua), fdir = dir(pose["fa" + S][0], pose["fa" + S][1], s), wr = add(el, fdir, L.fa);
    pts["sh" + S] = sh; pts["el" + S] = el; pts["wr" + S] = wr; pts["hand" + S] = add(wr, fdir, L.hand);
  }
  // contact points: [name, radius, part]
  const C = [["head", 0.12, "head"], ["pelvis", 0.13, "pelvis"], ["chest", 0.13, "chest"], ["kneeL", 0.06, "kneeL"], ["kneeR", 0.06, "kneeR"], ["elL", 0.05, "elL"], ["elR", 0.05, "elR"], ["handL", 0.045, "handL"], ["handR", 0.045, "handR"], ["toeL", 0.02, "footL"], ["toeR", 0.02, "footR"], ["heelL", 0, "footL"], ["heelR", 0, "footR"]];
  const fl = a.floors || {};
  let dy;
  if (a.hang) dy = a.hang - Math.max(pts.handL[1], pts.handR[1]);
  else { dy = -Infinity; for (const [n, r, part] of C) { if (a.only && !a.only.includes(part)) continue; const f = fl[part] !== undefined ? fl[part] : 0; if (f < -1) continue; dy = Math.max(dy, f - (pts[n][1] - r)); } }
  const an = a.anchor || "foot", az = an === "foot" ? (pts.ankleL[2] + pts.ankleR[2]) / 2 : an === "footL" ? pts.ankleL[2] : an === "handL" ? (pts.handL[2] + pts.handR[2]) / 2 : pts.pelvis[2];
  for (const k in pts) if (!/^fd/.test(k)) { pts[k] = [pts[k][0], pts[k][1] + dy, pts[k][2] - az]; }
  for (const part of FIT[ex.id] || []) fitFoot(pts, part, (a.floors || {})["foot" + part.slice(-1)] || 0);
  return pts;
}
// feet that must rest on the floor (or on a bench): "footL" bends the knee to reach it, "legL" swings the straight leg from the hip (planks)
const FIT = { zancada: ["footR"], zancada_m: ["footR"], bulgara: ["footR"], flexion: ["legL", "legR"], flexion_diamante: ["legL", "legR"], flexion_inclinada: ["legL", "legR"], fondos_silla: ["footL", "footR"], hip_thrust: ["footL", "footR"], press_banca: ["footL", "footR"], press_frances: ["footL", "footR"], press_banca_cerrado: ["footL", "footR"], jm_press: ["footL", "footR"], press_frances_m: ["footL", "footR"], tate_press: ["footL", "footR"], fondos_suelo: ["footL", "footR"], triceps_trx: ["legL", "legR"], aperturas_m: ["footL", "footR"], press_incl_m: ["footL", "footR"], jalon: ["footL", "footR"], press_maquina: ["footL", "footR"], contractora: ["footL", "footR"] };
function fitFoot(pts, part, f) {
  const S = part.slice(-1), toeLow = pts["toe" + S][1] - 0.02, heelLow = pts["heel" + S][1], delta = f - Math.min(toeLow, heelLow);
  if (Math.abs(delta) < 0.003) return;
  const hip = pts["hip" + S];
  if (part[0] === "l") {
    const P = toeLow < heelLow ? pts["toe" + S] : pts["heel" + S], dy = P[1] - hip[1], dz = P[2] - hip[2], r = Math.hypot(dy, dz); if (r < 1e-6) return;
    const s = Math.max(-1, Math.min(1, (P[1] + delta - hip[1]) / r)), phi = Math.atan2(dy, dz), wrap = x => Math.atan2(Math.sin(x), Math.cos(x));
    const c1 = wrap(Math.asin(s) - phi), c2 = wrap(Math.PI - Math.asin(s) - phi), th = Math.abs(c1) < Math.abs(c2) ? c1 : c2, c = Math.cos(th), sn = Math.sin(th);
    const rot = (q, o) => { const z = q[2] - o[2], y = q[1] - o[1]; return [q[0], o[1] + z * sn + y * c, o[2] + z * c - y * sn]; };
    for (const k of ["knee", "ankle", "toe", "heel"]) pts[k + S] = rot(pts[k + S], hip);
    pts["fd" + S] = rot(pts["fd" + S], [0, 0, 0]);
    return;
  }
  const an = pts["ankle" + S], [m, e] = reach(hip, [an[0], an[1] + delta, an[2]], L.thigh, L.shin, sub(pts["knee" + S], hip), [0, 0.3, 1]), de = sub(e, an);
  pts["knee" + S] = m; pts["ankle" + S] = e;
  for (const k of ["toe", "heel"]) pts[k + S] = plus(pts[k + S], de, 1);
}
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const unit = v => { const l = Math.hypot(v[0], v[1], v[2]); return l > 1e-9 ? [v[0] / l, v[1] / l, v[2] / l] : [0, 0, 0]; };
const perp = (v, u) => { const d = v[0] * u[0] + v[1] * u[1] + v[2] * u[2]; return [v[0] - u[0] * d, v[1] - u[1] * d, v[2] - u[2] * d]; };
const plus = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
function ease(x) { x = Math.min(1, Math.max(0, x)); return x * x * x * (x * (6 * x - 15) + 10); }
function phase(ex, t, slow = false) {
  // human tempo: a minimum-jerk stroke (how people really move a weight), lifting a bit quicker than lowering,
  // a short squeeze at the top and a touch at the bottom; cardio moves keep an even wave with no stops
  const d = (ex.a.dur || 1.8) * (slow ? 2.2 : 1);
  if (ex.a.cont) { const v = t % (2 * d); return 0.5 - 0.5 * Math.cos(Math.PI * v / d); }
  const con = ex.a._con !== false, up = d * 0.86, dn = d * 1.14, hT = 0.17, hB = 0.06;
  const s1 = con ? up : dn, s2 = con ? dn : up, h1 = con ? hT : hB, h2 = con ? hB : hT, u = t % (s1 + s2 + h1 + h2);
  if (u < s1) return ease(u / s1); if (u < s1 + h1) return 1; if (u < s1 + h1 + s2) return 1 - ease((u - s1 - h1) / s2); return 0;
}
// two-bone reach: elbow or knee placed so the hand or foot lands on the target, bending towards the pole
function reach(root, tgt, l1, l2, bend, fb, soft) {
  const d0 = sub(tgt, root), D = Math.hypot(...d0) || 1e-6, dd = [d0[0] / D, d0[1] / D, d0[2] / D];
  let d = Math.min(Math.max(D, Math.abs(l1 - l2) + 1e-3), l1 + l2 - 1e-4);
  // arms never snap into a locked elbow: near full stretch the reach eases in, leaving the elbow slightly soft
  if (soft) { const m = l1 + l2, k = 0.985 * m; if (D > k) d = k + (m - k) * (1 - Math.exp(-(D - k) / (m - k))); }
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  let p = perp(bend, dd); if (Math.hypot(...p) < 0.02) p = plus(p, perp(fb, dd), 0.05);
  p = unit(p);
  return [plus(plus(root, dd, a), p, h), plus(root, dd, d)];
}
// the pose at moment u of the rep: angles blended, then hands and feet that rest on something stay put instead of sliding
function bodyAt(ex, fr, u) {
  const pts = solve(mix(fr.A, fr.B, u), ex);
  for (const [end, mid, root, l1, l2, arm] of [["ankleL", "kneeL", "hipL", L.thigh, L.shin, 0], ["ankleR", "kneeR", "hipR", L.thigh, L.shin, 0], ["wrL", "elL", "shL", L.ua, L.fa, 1], ["wrR", "elR", "shR", L.ua, L.fa, 1]]) {
    const a = fr.pA[end], b = fr.pB[end];
    // hands and feet that rest on something stay put; in presses and pulls the hand travels in a straight line and the elbow follows it
    if (Math.hypot(...sub(a, b)) > 0.15 && !(arm && fr.cmp[end.slice(-1)])) continue;
    // bend direction taken from both end poses, so the elbow or knee never flips while the limb passes through straight
    const bend = (q) => { const r = q[root], ax = unit(sub(q[end], r)); return perp(sub(q[mid], r), ax); }, bd = plus(bend(fr.pA), bend(fr.pB), 1);
    const [m, e] = reach(pts[root], [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u], l1, l2, bd, arm ? [0, 0, -1] : [0, 0.3, 1], arm);
    const S = end.slice(-1), de = sub(e, pts[end]);
    pts[mid] = m; pts[end] = e;
    if (arm) pts["hand" + S] = plus(e, unit(sub(e, m)), L.hand);
    else { pts["toe" + S] = plus(pts["toe" + S], de, 1); pts["heel" + S] = plus(pts["heel" + S], de, 1); }
  }
  return pts;
}
const angBetween = (p, q) => { const a = unit(p), b = unit(q); return Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]))) / D2R; };
function frameFor(ex) {
  const A = full(ex.a.keys[0]), B = full(ex.a.keys[1]), pA = solve(A, ex), pB = solve(B, ex), cmp = {};
  // a press or pull: the upper arm swings and the elbow opens or closes at the same time
  for (const S of ["L", "R"]) {
    const ua = q => sub(q["el" + S], q["sh" + S]), fa = q => sub(q["wr" + S], q["el" + S]);
    cmp[S] = !ex.a.cont && angBetween(ua(pA), ua(pB)) > 25 && Math.abs(angBetween(ua(pA), fa(pA)) - angBetween(ua(pB), fa(pB))) > 30;
  }
  if (ex.a._con === undefined) {
    const hm = q => q.handL.map((v, i) => (v + q.handR[i]) / 2), hand = ex.a.hand ? (q => q["hand" + ex.a.hand]) : hm;
    if (/\bcable/.test(ex.a.prop || "") && ex.a.cable) { const c = ex.a.cable, dd = q => Math.hypot(...sub(hand(q), c)); ex.a._con = dd(pB) > dd(pA); }
    else { const load = HOLD.test(ex.a.prop || "") && !/pullbar|parallels|handles/.test(ex.a.prop || "") ? hand : (q => q.chest); ex.a._con = load(pB)[1] >= load(pA)[1] - 0.02; }
  }
  let mn = [9, 9, 9], mx = [-9, -9, -9];
  for (const p of [pA, pB]) for (const k in p) if (!/^fd/.test(k)) for (let i = 0; i < 3; i++) { mn[i] = Math.min(mn[i], p[k][i]); mx[i] = Math.max(mx[i], p[k][i]); }
  mx[1] += 0.12; mn[1] = Math.min(mn[1], 0); if (ex.a.hang) mx[1] = Math.max(mx[1], ex.a.hang + 0.1);
  const c = [(mn[0] + mx[0]) / 2, (mn[1] + mx[1]) / 2, (mn[2] + mx[2]) / 2], size = Math.max(mx[1] - mn[1], (mx[2] - mn[2]) * 0.9, 1.1);
  return { A, B, pA, pB, cmp, c, dist: size * 1.6 + 0.55 };
}
