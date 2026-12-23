#!/usr/bin/env node
/*
 * Reduce un JSON de proyecto de Coohom a lo que usa el informe, para guardarlo como dato de prueba.
 *   node herramientas/reducir-json.js ENTRADA.json tests/datos/SALIDA.json
 */
"use strict";
const fs = require("fs");
const CLAVES = ["modelName", "absPosition", "absRotation", "size", "textureName", "roomId", "deleted",
  "modelNumber", "modelBrandGoodCode", "installationCode"];
const PARAMS = new Set(["GRUPOVETA", "PARTEVETA", "VH", "VHC", "doorType"]);
const r1 = (o) => o && Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === "number" ? Math.round(v * 1000) / 1000 : v]));

function reducir(n) {
  const r = {};
  for (const k of CLAVES) if (n[k] !== undefined && n[k] !== null) r[k] = ["absPosition", "absRotation", "size"].includes(k) ? r1(n[k]) : n[k];
  const ps = (n.parameters || []).filter((p) => PARAMS.has(p.name)).map((p) => ({ name: p.name, value: p.value }));
  if (ps.length) r.parameters = ps;
  const hs = (n.subModels || []).map(reducir).filter((h) => h.textureName || h.parameters || h.subModels);
  if (hs.length) r.subModels = hs;
  return r;
}

const [entrada, salida] = process.argv.slice(2);
if (!entrada || !salida) { console.error("Uso: node herramientas/reducir-json.js ENTRADA.json SALIDA.json"); process.exit(1); }
const d = JSON.parse(fs.readFileSync(entrada, "utf8").replace(/^\uFEFF/, ""));
const out = { designData: { designName: (d.designData || {}).designName }, partnerOrder: { orderCode: (d.partnerOrder || {}).orderCode },
  paramModel: (d.paramModel || []).map(reducir) };
fs.writeFileSync(salida, JSON.stringify(out));
console.log(`${salida}: ${(fs.statSync(salida).size / 1024).toFixed(0)} KB`);
