#!/usr/bin/env node
/*
 * Reduce un JSON de proyecto de Coohom a lo que usa el informe, para guardarlo como dato de prueba.
 *   node herramientas/reducir-json.js ENTRADA.json tests/datos/SALIDA.json
 */
"use strict";
const fs = require("fs");
const CLAVES = ["modelName", "absPosition", "absRotation", "size", "textureName", "roomId", "deleted",
  "modelNumber", "modelBrandGoodCode", "installationCode", "modelBrandGoodName", "modelProductNumber", "modelTypeId"];
// frentes y vitrinas (W, H, D, REF, BISAGRA, BCRIS, openDirection, DP, MODELO y Cristal con sus opciones)
const PARAMS = new Set(["GRUPOVETA", "PARTEVETA", "VH", "VHC", "doorType", "BISAGRA", "openDirection", "DP", "MODELO", "Cristal"]);
const PARAMS_MUEBLE = new Set(["W", "H", "D", "REF", "BCRIS"]); // solo en el mueble (primer nivel)
const r1 = (o) => o && Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === "number" ? Math.round(v * 1000) / 1000 : v]));

function reducir(n, nivel = 0) {
  const r = {};
  for (const k of CLAVES) if (n[k] !== undefined && n[k] !== null) r[k] = ["absPosition", "absRotation", "size"].includes(k) ? r1(n[k]) : n[k];
  const ps = (n.parameters || []).filter((p) => PARAMS.has(p.name) || (nivel === 0 && PARAMS_MUEBLE.has(p.name))).map((p) => (p.name === "Cristal" && p.optionValues
    ? { name: p.name, value: p.value, optionValues: p.optionValues.map((o) => ({ name: o.name, value: o.value })) } : { name: p.name, value: p.value }));
  if (ps.length) r.parameters = ps;
  if (nivel === 0 && n.absBoundingBox) r.absBoundingBox = { min: r1(n.absBoundingBox.min), max: r1(n.absBoundingBox.max) };
  const hs = (n.subModels || []).map((h) => reducir(h, nivel + 1)).filter((h) => h.textureName || h.parameters || h.subModels);
  if (hs.length) r.subModels = hs;
  return r;
}

const [entrada, salida] = process.argv.slice(2);
if (!entrada || !salida) { console.error("Uso: node herramientas/reducir-json.js ENTRADA.json SALIDA.json"); process.exit(1); }
const d = JSON.parse(fs.readFileSync(entrada, "utf8").replace(/^\uFEFF/, ""));
const out = { designData: { designName: (d.designData || {}).designName }, partnerOrder: { orderCode: (d.partnerOrder || {}).orderCode },
  paramModel: (d.paramModel || []).map((m) => reducir(m)) };
fs.writeFileSync(salida, JSON.stringify(out));
console.log(`${salida}: ${(fs.statSync(salida).size / 1024).toFixed(0)} KB`);
