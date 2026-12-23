/*
 * Pruebas automáticas (Node 18 o superior, sin dependencias):  npm test   o   node --test tests/pruebas.test.js
 * Comparan el cálculo con los resultados aprobados (tests/esperado/) y comprueban las reglas una a una.
 */
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs"), path = require("path");
const PF = require("../js/calculo.js");
require("../js/logo.js");
const INF = require("../js/informe.js");
const resumen = require("./resumen.js");

const DATOS = path.join(__dirname, "datos"), ESPERADO = path.join(__dirname, "esperado");
const cargar = (n) => PF.calcular(JSON.parse(fs.readFileSync(path.join(DATOS, n + ".json"), "utf8")));
const pieza = (d, id) => d.groups.flatMap((g) => g.pieces).find((p) => p.id === id);
const porNombre = (d, n) => d.groups.flatMap((g) => g.pieces).filter((p) => p.name === n);

for (const f of fs.readdirSync(DATOS).filter((f) => f.endsWith(".json"))) {
  test(`${f}: igual que el resultado aprobado`, () => {
    const d = cargar(f.replace(".json", ""));
    const esperado = JSON.parse(fs.readFileSync(path.join(ESPERADO, f), "utf8"));
    assert.deepEqual(resumen(d), esperado);
  });
}

test("PRUEBA VETA V: veta vertical, despensa apoyada con continuación", () => {
  const d = cargar("prueba-veta-v");
  assert.equal(d.veta, "V");
  assert.equal(d.formato, "antiguo");
  assert.equal(pieza(d, "D1").name, "Puerta superior");
  assert.equal(pieza(d, "D1").cont, true);
  assert.equal(pieza(d, "A").cont, false);
});

test("PRUEBA VETA H: veta horizontal, mismo sistema de nombres y sin continuación", () => {
  const d = cargar("prueba-veta-h");
  assert.equal(d.veta, "H");
  assert.deepEqual(d.groups.map((g) => g.letter), ["A", "B", "C", "D"]);
  assert.ok(d.groups.every((g) => !g.cont));
});

test("Cocina en L: altos colgados (no apoyados) y puertas lado a lado en columnas distintas", () => {
  const d = cargar("veta-vertical-l");
  assert.equal(d.walls.length, 2);
  assert.equal(pieza(d, "K").h, 897);
  assert.equal(pieza(d, "M").h, 897);
  assert.equal(pieza(d, "K").cont, false);
});

test("Coohom nuevo 1: el electrodoméstico corta la continuación (K1 sin continuación, K2-K4 con ella)", () => {
  const d = cargar("coohom-nuevo-1");
  assert.equal(pieza(d, "K1").cont, false);
  assert.ok(["K2", "K3", "K4"].every((id) => pieza(d, id).cont));
});

test("Coohom nuevo 1: acabado liso sin veta y un informe por acabado (madera primero)", () => {
  const d = cargar("coohom-nuevo-1");
  assert.deepEqual(PF.acabados(d), ["CASTANO ZENZERO IN02", "161-PERLA"]);
  assert.ok(d.groups.flatMap((g) => g.pieces).filter((p) => p.tex === "161-PERLA").every((p) => !p.cont && !p.madera));
});

test("Coohom nuevo 1: costados de sobreponer y trasera vista de la península en pared propia", () => {
  const d = cargar("coohom-nuevo-1");
  const costados = d.groups.flatMap((g) => g.pieces).filter((p) => p.costado);
  assert.equal(costados.length, 6);
  const trasera = costados.find((p) => p.ancho === 1838);
  assert.ok(trasera);
  assert.equal(d.walls[d.walls.length - 1].u0 <= trasera.u0, true);
  assert.equal(pieza(d, "AC").name, "Puerta"); // tras la Z: AA, AB, AC
});

test("Coohom nuevo 2: frentes de laca, regletas de 27 mm y regleta del ciego por el mismo acabado", () => {
  const d = cargar("coohom-nuevo-2");
  assert.equal(porNombre(d, "Regleta").length, 3);
  assert.equal(porNombre(d, "Regleta").every((p) => p.ancho === 27), true);
  const ciego = porNombre(d, "Regleta ciego izq")[0];
  assert.ok(ciego && ciego.extra && ciego.tex === "425-MENTA MATE");
  assert.ok(!d.groups.flatMap((g) => g.pieces).some((p) => /gola|zócalo/i.test(p.name)));
});

test("Madera o liso por el nombre del acabado", () => {
  assert.equal(PF.esMadera("CASTANO ZENZERO IN02"), true);
  assert.equal(PF.esMadera("168-NOGAL BLANQUEADO"), true);
  assert.equal(PF.esMadera("161-PERLA"), false);
  assert.equal(PF.esMadera("425-MENTA MATE"), false);
});

test("Lectura de valores de Coohom (comillas, NULL, coma decimal)", () => {
  assert.equal(PF.texto('"CH"'), "CH");
  assert.equal(PF.texto("NULL"), "");
  assert.equal(PF.numero("2.0"), 2);
  assert.equal(PF.numero("1,5"), 1.5);
  assert.equal(PF.numero("abc", 7), 7);
});

test("JSON que no es de proyecto: error claro", () => {
  assert.throws(() => PF.calcular({ bomPlanks: [] }), /paramModel/);
});

test("Informe HTML: una fila por pieza, sin valores vacíos y sin texto sin escapar", () => {
  const d = cargar("coohom-nuevo-1");
  for (const a of PF.acabados(d)) {
    const html = INF.informe(d, a, { fecha: "23/12/2026", logo: "logo.png" });
    const n = d.groups.flatMap((g) => g.pieces).filter((p) => p.tex === a).length;
    assert.equal((html.match(/<td class="n cant">1<\/td>/g) || []).length, n);
    assert.ok(!/NaN|undefined|Infinity/.test(html));
  }
  const pagina = INF.paginaInforme(Object.assign({}, d, { order: "<script>x</script>" }), PF.acabados(d)[0]);
  assert.ok(!pagina.includes("<script>x</script>"));
  assert.ok(pagina.startsWith("<!DOCTYPE html>"));
});

test("Página desde un informe ya mostrado (edición a mano): autónoma y con el texto tal cual", () => {
  const html = INF.paginaDesdeSeccion('<section class="informe"><p>Cambio a mano</p></section>', "Pedido <x>");
  assert.ok(html.startsWith("<!DOCTYPE html>"));
  assert.ok(html.includes("<p>Cambio a mano</p>"));
  assert.ok(html.includes("Pedido &lt;x&gt;"));
  assert.ok(html.includes(".informe .croq"));
});
