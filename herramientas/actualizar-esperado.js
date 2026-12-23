#!/usr/bin/env node
/*
 * Vuelve a generar los resultados de referencia de las pruebas (tests/esperado/).
 * Úsalo SOLO cuando un cambio de reglas esté aprobado: las diferencias quedan a la vista en Git.
 *   node herramientas/actualizar-esperado.js
 */
"use strict";
const fs = require("fs"), path = require("path");
const PF = require("../js/calculo.js"), resumen = require("../tests/resumen.js");
const datos = path.join(__dirname, "..", "tests", "datos"), esperado = path.join(__dirname, "..", "tests", "esperado");
for (const f of fs.readdirSync(datos).filter((f) => f.endsWith(".json"))) {
  const d = PF.calcular(JSON.parse(fs.readFileSync(path.join(datos, f), "utf8")));
  fs.writeFileSync(path.join(esperado, f), JSON.stringify(resumen(d), null, 1) + "\n");
  console.log(`${f}: ${d.nfrentes} frentes`);
}
