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

test("Coohom nuevo 1: costados de sobreponer y trasera de la península en su pared", () => {
  const d = cargar("coohom-nuevo-1");
  const costados = d.groups.flatMap((g) => g.pieces).filter((p) => p.costado);
  assert.equal(costados.length, 6);
  const trasera = costados.find((p) => p.ancho === 1838);
  assert.ok(trasera);
  assert.ok(trasera.suelta && d.walls.length === 4); // se dibuja en la pared de la península, sin abrir otra pared
  assert.equal(pieza(d, "AC").name, "Puerta"); // tras la Z: AA, AB, AC
});

test("Coohom nuevo 2: frentes de laca, regletas de 27 mm y regleta del ciego por el mismo acabado", () => {
  const d = cargar("coohom-nuevo-2");
  assert.equal(porNombre(d, "Regleta").length, 3);
  assert.equal(porNombre(d, "Regleta").every((p) => p.ancho === 147 && p.w === 27), true);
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
    const n = PF.piezas(d).filter((p) => p.tex === a).length;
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

// ---------------------------------------------------------------------------------------
// Vitrinas: cálculo del programa de vitrinas (pruebas de aceptación de su documento) y lectura del JSON de Coohom
// ---------------------------------------------------------------------------------------
const VIT = require("../js/vitrinas.js");
const INFV = require("../js/informe-vitrinas.js");
const conCambio = (c) => VIT.calcularVitrina(VIT.cambiar(VIT.ordenInicial(), c));
const vitrinasDe = (n) => VIT.leerVitrinas(JSON.parse(fs.readFileSync(path.join(DATOS, n + ".json"), "utf8")), "PEDIDO");

test("Vitrinas · aceptación: 1PV 1140 × 470, puerta dcha", () => {
  const r = conCambio({ altoMueble: 1140, anchoMueble: 470, mueble: "1PV", mano: "Puerta dcha", acabadoVitrina: "CHAMPAN", modeloBisagra: "BluMotion" });
  assert.deepEqual([r.medidas.altoVitrina, r.medidas.anchoVitrina, r.medidas.altoCristal, r.medidas.anchoCristal], [1137, 467, 1130, 460]);
  assert.deepEqual(r.perfiles.find((p) => p.hinges.length).hinges, [78.5, 568.5, 1058.5]);
});

test("Vitrinas · aceptación: 2PV 900 × 900 y 1020 × 940, una de cada", () => {
  let r = conCambio({ altoMueble: 900, anchoMueble: 900, mueble: "2PV", mano: "Una de cada" });
  assert.deepEqual([r.medidas.altoVitrina, r.medidas.anchoVitrina, r.medidas.altoCristal, r.medidas.anchoCristal, r.cristales[0].qty, r.medidas.numBisagras], [897, 447, 890, 440, 2, 2]);
  r = conCambio({ altoMueble: 1020, anchoMueble: 940, mueble: "2PV", mano: "Una de cada" });
  assert.deepEqual([r.medidas.altoVitrina, r.medidas.anchoVitrina], [1017, 467]);
  assert.deepEqual(r.perfiles.find((p) => p.hinges.length).hinges, [78.5, 508.5, 938.5]);
});

test("Vitrinas · aceptación: balda, Salice Air y errores", () => {
  assert.equal(conCambio({ anchoMueble: 940, espesorCostados: 19, mueble: "2PV" }).medidas.largoBalda, 894);
  const s = conCambio({ anchoMueble: 940, espesorCostados: 19, mueble: "2PV", modeloBisagra: "Salice Air" });
  assert.equal(s.medidas.numBisagras, 2);
  assert.deepEqual(s.perfiles.filter((p) => p.kind === "CASCO").map((p) => p.length), [902, 902]);
  const err = (o) => VIT.calcularVitrina(Object.assign(VIT.ordenInicial(), o)).avisos.some((a) => a.severity === "ERROR");
  assert.ok(err({ mueble: "1PA", mano: "Abatible" }));
  assert.ok(err({ acabadoVitrina: "CARBON", modeloBisagra: "BluMotion" }));
});

test("Vitrinas · GOLA PURA VITRINAS: alto de 2 puertas y mueble de 1 puerta con baldas de cristal", () => {
  const v = vitrinasDe("gola-pura-vitrinas");
  assert.equal(v.length, 2);
  const [alto, columna] = v.map((x) => x.orden);
  assert.deepEqual([alto.mueble, alto.altoMueble, alto.anchoMueble, alto.fondoMueble, alto.mano, alto.tirador, alto.numBaldas],
    ["2PV", 900, 1200, 330, "Una de cada", "Sin tirador", 0]);
  assert.deepEqual([alto.tipoVitrina, alto.acabadoVitrina, alto.modeloBisagra, alto.acabadoCristal], ["20 x 20", "CARBON", "BluMotionOnix", "Parsol gris 4mm"]);
  assert.deepEqual([columna.mueble, columna.altoMueble, columna.anchoMueble, columna.mano, columna.tirador, columna.numBaldas, columna.fondoBalda, columna.espesorBalda],
    ["1PV", 2400, 650, "Puerta izqda", "Lateral centrado", 5, 500, 8]);
  assert.equal(v[1].resultado.medidas.largoBalda, 604);
  assert.ok(v[1].lecturas.some((t) => t.includes("B110")), "avisa de que la bisagra del JSON no es de vitrina");
  assert.ok(v.every((x) => !x.resultado.avisos.some((a) => a.severity === "ERROR")));
  assert.deepEqual(v.map((x) => x.orden.vitrina), [1, 2]);
});

test("Vitrinas · el .vitrina.json lleva el pedido entero con los nombres del programa", () => {
  const o = vitrinasDe("test-17-12-vitrinas")[0].orden;
  const claves = ["schema", "tienda", "referencia", "fechaSalida", "observaciones", "vitrina", "mueble", "cantidad", "altoMueble", "anchoMueble",
    "fondoMueble", "espesorCostados", "tipoVitrina", "acabadoVitrina", "mano", "tirador", "distanciaTirador", "modeloBisagra", "modoBisagra",
    "numBisagras", "acabadoCristal", "templado", "numBaldas", "acabadoBalda", "espesorBalda", "templadoBalda", "fondoBalda"];
  const leido = JSON.parse(VIT.archivoVitrina(o));
  assert.deepEqual(Object.keys(leido), claves);
  assert.equal(leido.referencia, "PEDIDO");
  assert.equal(leido.schema, 1);
});

test("Vitrinas · informe sin huecos y proyectos sin vitrinas", () => {
  const v = vitrinasDe("gola-pura-vitrinas");
  const html = INFV.informeVitrinas({ order: "PEDIDO" }, v, { fecha: "23/12/2026" });
  assert.ok(html.includes("V1 · 01.4 Alto vitrina 2P") && html.includes("V2 · 1. M. con baldas 1PV"));
  assert.ok(!/undefined|NaN/.test(html));
  assert.equal(vitrinasDe("coohom-nuevo-1").length, 0);
  assert.equal(vitrinasDe("prueba-veta-v").length, 0);
});

test("Coohom nuevo 3: Leño es madera, las vitrinas y las costillas no son frentes", () => {
  const d = cargar("coohom-nuevo-3-vitrinas");
  assert.deepEqual(PF.acabados(d), ["301-LENO NATURAL"]);
  assert.ok(PF.esMadera("301-LENO NATURAL"));
  assert.equal(d.nfrentes, 22);
  assert.ok(d.groups.flatMap((g) => g.pieces).every((p) => !/costilla/i.test(p.name) && p.t >= 3));
  assert.equal(pieza(d, "D1").cont, true);
  const v = vitrinasDe("coohom-nuevo-3-vitrinas");
  assert.deepEqual(v.map((x) => [x.orden.mueble, x.orden.altoMueble, x.orden.anchoMueble, x.orden.acabadoVitrina]), [["1PV", 1420, 600, "CARBON"], ["1PV", 1420, 600, "CARBON"]]);
});

test("Coohom nuevo 4: despiece de decorativos, balda atamborada y regletas", () => {
  const d = cargar("coohom-nuevo-4"), ps = PF.piezas(d);
  assert.deepEqual(ps.filter((p) => p.name === "Balda atamborada").map((p) => [p.altoPieza, p.ancho, p.t, p.modelo]), [[800, 650, 80, "Natura"]]);
  assert.equal(ps.filter((p) => p.name === "Trasera").length, 2);
  assert.equal(ps.filter((p) => /^Balda( \d)?$/.test(p.name)).length, 5);
  assert.deepEqual(ps.filter((p) => p.name === "Regleta").map((p) => [p.altoPieza, p.ancho]), [[717, 147]]);
  assert.ok(!ps.some((p) => /z[oó]calo|sobreponer|natura/i.test(p.name)));
  assert.equal(new Set(ps.map((p) => p.id)).size, ps.length, "posiciones sin repetir");
});

test("Una puerta ancha marcada como regleta en Coohom no pasa a 147", () => {
  const d = cargar("coohom-nuevo-1");
  assert.ok(PF.piezas(d).some((p) => p.mueble === "Puerta h:84" && p.ancho > 200 && p.name !== "Regleta"));
});

test("Interior visto: al pedir el material del casco salen sus tableros", () => {
  const j = JSON.parse(fs.readFileSync(path.join(DATOS, "coohom-nuevo-3-vitrinas.json"), "utf8"));
  const d = PF.calcular(j, "", { materiales: ["301-LENO NATURAL", "03-GRAFITO"] });
  const g = PF.piezas(d).filter((p) => p.tex === "03-GRAFITO");
  assert.equal(g.length, d.materiales.find((m) => m.nombre === "03-GRAFITO").piezas);
  assert.ok(g.some((p) => / int\. /.test(p.id)) && g.some((p) => p.name.startsWith("Costado")));
});

test("Madera o laca elegido a mano manda sobre el nombre", () => {
  const j = JSON.parse(fs.readFileSync(path.join(DATOS, "coohom-nuevo-4.json"), "utf8"));
  const d = PF.calcular(j, "", { madera: { "163-BEIGE": true, "300-ROBLE NATURAL": false } });
  assert.ok(PF.piezas(d).some((p) => p.tex === "163-BEIGE" && p.cont));
  assert.ok(PF.piezas(d).filter((p) => p.tex === "300-ROBLE NATURAL").every((p) => !p.madera));
});

test("Tabla por grosor y después por modelo, con el distribuidor en los nombres", () => {
  const d = cargar("coohom-nuevo-4");
  const html = INF.informe(d, "300-ROBLE NATURAL", { fecha: "x", logo: "x", distribuidor: "Dossia" });
  const gr = [...html.matchAll(/<tr[^>]*><td class="n cant">1<\/td>(?:<td class="n">[^<]*<\/td>){2}<td class="n">([^<]*)</g)].map((m) => +m[1]);
  assert.deepEqual(gr, [...gr].sort((a, b) => a - b));
  assert.ok(html.includes("300-ROBLE NATURAL / Dossia") && html.includes("Natura / Dossia"));
});

test("Tapas tumbadas: se nombran Tapa y se dibujan tumbadas, en la pared de sus muebles", () => {
  const d = cargar("coohom-nuevo-3-vitrinas"), t = PF.piezas(d).filter((p) => p.name === "Tapa");
  assert.deepEqual(t.map((p) => [p.altoPieza, p.ancho, p.t, Math.round(p.u1 - p.u0), Math.round(p.z1 - p.z0)]), [[1530, 453, 12, 1530, 12], [1230, 453, 12, 1230, 12]]);
  assert.equal(cargar("coohom-nuevo-4").walls.length, 3); // los tiradores y la balda suelta no abren paredes
});

test("Croquis: todas las letras salen, y las de fuera llevan flecha", () => {
  for (const f of ["coohom-nuevo-1", "coohom-nuevo-2", "coohom-nuevo-3-vitrinas", "coohom-nuevo-4", "gola-pura-vitrinas"]) {
    const d = cargar(f);
    for (const a of PF.acabados(d)) {
      const svg = INF.croquis(d, a);
      assert.ok(!/NaN|undefined|Infinity/.test(svg));
      for (const p of d.groups.flatMap((g) => g.pieces)) if (p.texs.includes(a)) assert.ok(svg.includes(`>${p.id}</text>`), `${f} ${p.id}`);
    }
  }
});
