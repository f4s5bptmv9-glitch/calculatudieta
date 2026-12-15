// Carga los scripts de la página (scripts clásicos con globales) en un contexto aislado de Node.
// Devuelve un objeto cuyas propiedades leen cualquier global de esos scripts, incluidas las const.
const fs = require("fs"), path = require("path"), vm = require("vm");
function almacen() {
  const m = new Map();
  return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), clear: () => m.clear() };
}
function cargar(...archivos) {
  const ctx = vm.createContext({ console, Date, Math, JSON, localStorage: almacen(), extra: {} });
  for (const a of archivos) vm.runInContext(fs.readFileSync(path.join(__dirname, "..", a), "utf8"), ctx, { filename: a });
  return new Proxy({}, { get: (_, k) => (k === "__ctx" ? ctx : vm.runInContext(String(k), ctx)) });
}
module.exports = { cargar, almacen };
