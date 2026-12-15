// DOM mínimo para dibujar SVG en Node: guarda atributos e hijos.
function nodo(tag) {
  const n = { tag, attrs: {}, children: [], style: {},
    setAttribute(k, v) { this.attrs[k] = String(v); }, getAttribute(k) { return this.attrs[k]; },
    appendChild(c) { this.children.push(c); return c; }, insertBefore(c) { this.children.unshift(c); return c; },
    addEventListener() {}, classList: { add() {}, remove() {}, toggle() {} } };
  Object.defineProperty(n, "innerHTML", { set() { n.children = []; }, get() { return ""; } });
  return n;
}
const documento = { createElementNS: (_, t) => nodo(t), createElement: t => nodo(t), hidden: false, addEventListener() {} };
// todos los atributos del árbol, para buscar NaN o undefined
function atributos(n, out = []) { for (const k in n.attrs) out.push([n.tag, k, n.attrs[k]]); for (const c of n.children) atributos(c, out); return out; }
module.exports = { nodo, documento, atributos };
