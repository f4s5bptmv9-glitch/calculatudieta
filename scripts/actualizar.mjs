// Descarga los marcadores de NFL, NBA, Champions y LaLiga y los guarda en data/marcadores.json.
// Lo ejecuta GitHub Actions cada 30 minutos (ver .github/workflows/actualizar.yml).
// También puedes probarlo en tu ordenador con:  node scripts/actualizar.mjs
//
// Fuente: el marcador público de ESPN (site.api.espn.com). No es una API oficial documentada:
// si algún día deja de funcionar, cambia FUENTES por un proveedor con licencia (API-Football, SportsDataIO...).

import { readFile, writeFile, mkdir } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..");
const SALIDA = join(RAIZ, "data", "marcadores.json");

const FUENTES = {
  nfl: { nombre: "NFL", url: "https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard" },
  nba: { nombre: "NBA", url: "https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard" },
  champions: { nombre: "Champions League", url: "https://site.api.espn.com/apis/site/v2/sports/soccer/uefa.champions/scoreboard" },
  laliga: { nombre: "LaLiga", url: "https://site.api.espn.com/apis/site/v2/sports/soccer/esp.1/scoreboard" }
};

function equipo(c) {
  const t = c.team || {};
  return {
    nombre: t.shortDisplayName || t.displayName || t.name || "",
    abrev: t.abbreviation || (t.displayName || "").slice(0, 3).toUpperCase(),
    color: /^[0-9a-f]{6}$/i.test(t.color || "") ? t.color : null,
    puntos: c.score ?? "",
    ganador: Boolean(c.winner)
  };
}

function partido(ev) {
  const comp = (ev.competitions || [])[0] || {};
  const st = (comp.status || ev.status || {}).type || {};
  const lista = comp.competitors || [];
  const local = lista.find((c) => c.homeAway === "home") || lista[0] || {};
  const visitante = lista.find((c) => c.homeAway === "away") || lista[1] || {};
  return {
    id: ev.id,
    fecha: ev.date,
    estado: st.state || "pre", // pre | in | post
    reloj: st.state === "in" ? (comp.status?.displayClock ? `${comp.status.displayClock} · P${comp.status.period}` : st.shortDetail || "") : "",
    local: equipo(local),
    visitante: equipo(visitante)
  };
}

async function descargar(clave, fuente) {
  const res = await fetch(fuente.url, { headers: { "User-Agent": "DeporteEnRed-marcadores/1.0" } });
  if (!res.ok) throw new Error(`${clave}: HTTP ${res.status}`);
  const json = await res.json();
  const partidos = (json.events || []).map(partido)
    .sort((a, b) => ({ in: 0, pre: 1, post: 2 }[a.estado] - { in: 0, pre: 1, post: 2 }[b.estado]) || a.fecha.localeCompare(b.fecha));
  return { nombre: fuente.nombre, partidos };
}

async function main() {
  let anterior = { ligas: {} };
  try { anterior = JSON.parse(await readFile(SALIDA, "utf8")); } catch { /* primera ejecución */ }

  const ligas = {};
  let fallos = 0;
  for (const [clave, fuente] of Object.entries(FUENTES)) {
    try {
      ligas[clave] = await descargar(clave, fuente);
      console.log(`OK ${clave}: ${ligas[clave].partidos.length} partidos`);
    } catch (err) {
      fallos++;
      console.error(`ERROR ${err.message}. Se mantienen los datos anteriores.`);
      ligas[clave] = anterior.ligas?.[clave] || { nombre: fuente.nombre, partidos: [] };
    }
  }
  if (fallos === Object.keys(FUENTES).length) {
    console.error("No se pudo descargar ninguna competición. No se cambia el archivo.");
    process.exit(1);
  }

  await mkdir(dirname(SALIDA), { recursive: true });
  await writeFile(SALIDA, JSON.stringify({ actualizado: new Date().toISOString(), ligas }, null, 1) + "\n");
  console.log(`Guardado ${SALIDA}`);
}

main();
