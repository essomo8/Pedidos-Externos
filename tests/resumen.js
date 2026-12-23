/* Resumen comparable del cálculo (lo que se guarda en tests/esperado/). */
"use strict";
const r1 = (x) => Math.round(x * 10) / 10;
module.exports = function resumen(d) {
  return {
    order: d.order, veta: d.veta, formato: d.formato, nfrentes: d.nfrentes, nmuebles: d.nmuebles,
    walls: d.walls.map((w) => [w.n, r1(w.u0), r1(w.u1)]),
    piezas: d.groups.flatMap((g) => g.pieces.map((p) => ({
      id: p.id, nombre: p.name, alto: p.h, ancho: p.ancho, grosor: p.t, acabado: p.tex, ref: p.ref,
      continuacion: p.cont, color: p.k, costado: p.costado, extra: p.extra, u0: r1(p.u0), z0: r1(p.z0) }))),
    tramos: d.groups.map((g) => [g.letter, g.tramos.map((t) => [t.cont ? "continúa" : "no", t.pieces.map((p) => p.id).join(",")])]),
  };
};
