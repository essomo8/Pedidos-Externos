/*
 * Pedido frentes · cálculo de frentes a partir del JSON de proyecto de Coohom.
 * SOLA Cocinas. Las reglas están en docs/especificacion.md.
 *
 * Todo se calcula en el navegador: el JSON no se envía a ningún sitio.
 * Funciona en el navegador (window.PedidoFrentes) y en Node (module.exports) para las pruebas.
 */
(function (global) {
  "use strict";

  const LETRAS = "ABCDEFGJKMNPQRSTUVWXYZ";
  const COLORES = ["teal", "purple", "coral", "blue", "pink", "amber", "green", "red"];
  const GENERICOS = new Set(["lamina", "panel", "completa"]);
  // Acabados de madera (con veta). Coohom no trae ningún dato que lo diga: se decide por el nombre.
  const MADERAS = ["NOGAL", "ROBLE", "CASTAÑO", "CASTANO", "FRESNO", "OLMO", "PINO", "CEREZO", "HAYA", "TECA",
    "WENGUE", "WENGE", "MADERA", "ARCE", "ABEDUL", "ACACIA", "IROKO", "SAPELLY", "ZEBRANO", "CHOPO"];
  const HUECO_MAX = 100;        // mm entre frentes seguidos para que la veta continúe (gola ≈ 33 mm)
  const TOL_PARED = 400;        // mm de diferencia en la línea de fondo para estar en la misma pared
  const SEPARACION_PAREDES = 260;
  const POSICIONES = { 2: ["superior", "inferior"], 3: ["superior", "central", "inferior"] };
  const EXCLUIR = ["trasera", "dintel", "barra", "gola", "flat panel", "casco", "zócalo", "zocalo", "s/c", "sin ranura"];
  const NO_FRENTE = ["zócalo", "zocalo", "moldura", "toekick", "encimera", "forrado", "esterilla", "balda", "bandeja", "cubertero"];
  const EJES = [[1, 0], [0, 1], [-1, 0], [0, -1]];

  // ---------- lectura de valores de Coohom ----------
  function texto(v) {
    if (v === null || v === undefined) return "";
    let t = String(v).trim();
    while (t.length >= 2 && t[0] === t[t.length - 1] && (t[0] === '"' || t[0] === "'")) t = t.slice(1, -1).trim();
    t = t.split('\\"').join("").trim();
    return ["", "NULL", "NONE"].includes(t.toUpperCase()) ? "" : t;
  }
  function numero(v, d = 0) {
    const t = texto(v).replace(",", ".");
    if (t === "" || !/^[-+]?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?$/.test(t)) return d;
    const n = parseFloat(t);
    return Number.isFinite(n) ? n : d;
  }
  // redondeo como Python (a par en los .5) para que el resultado coincida con el de referencia
  function redondear(x, dec = 0) {
    const f = Math.pow(10, dec), v = x * f, r = Math.round(v);
    const res = (Math.abs(v % 1) === 0.5 && r % 2 !== 0) ? r - 1 : r;
    return res / f;
  }
  const entero = (v, d = 0) => redondear(numero(v, d));
  function parametro(n, k) {
    for (const p of n.parameters || []) if (p && p.name === k) return p.value;
    return undefined;
  }
  const tiene = (n, k) => parametro(n, k) !== undefined;
  const hijos = (n) => n.subModels || [];
  function* recorrer(n) {
    const pila = [n];
    while (pila.length) { const x = pila.pop(); yield x; pila.push(...hijos(x)); }
  }
  function orientacion(n) {
    const k = ((redondear(numero((n.absRotation || {}).z) / (Math.PI / 2)) % 4) + 4) % 4;
    const d = EJES[k];
    return [k, d, [-d[1], d[0]]];
  }
  const punto = (p, v) => numero(p.x) * v[0] + numero(p.y) * v[1];
  function bonito(t) {
    t = t.trim();
    t = t.charAt(0).toUpperCase() + t.slice(1).toLowerCase();
    return t.replace(/cajon/g, "cajón").replace(/Cajon/g, "Cajón");
  }
  const esMadera = (acabado) => { const t = texto(acabado).toUpperCase(); return MADERAS.some((m) => t.includes(m)); };
  const esCostado = (m) => { const n = String(m.modelName || "").toLowerCase(); return n.includes("sobreponer") && n.startsWith("cost"); };
  const contiene = (t, lista) => lista.some((x) => t.includes(x));

  function fino(n) {
    const s = n.size || {};
    return numero(s.y, 99) <= 40 && numero(s.x) >= 10 && numero(s.z) >= 10;
  }

  // Tipo de panel: "puerta" (frente que abre), "fijo" (panel delantero del color del frente) o null
  function candidato(n, m, antiguo) {
    if (!fino(n) || !texto(n.textureName) || n.deleted === true) return null;
    if (antiguo) return tiene(n, "GRUPOVETA") && hijos(n).some((h) => tiene(h, "GRUPOVETA")) ? "puerta" : null;
    if (tiene(n, "doorType") || tiene(n, "VH")) return "puerta";
    const nombre = String(n.modelName || "").toLowerCase();
    if (texto(n.textureName) !== texto(m.textureName) && !contiene(nombre, EXCLUIR)) return "fijo";
    return null;
  }

  // Frentes de un mueble: puertas, cajones y paneles fijos delanteros, en el plano delantero del mueble
  function frentesDe(m, d, normal, antiguo) {
    let cands = [];
    (function bajar(n) {
      for (const k of hijos(n)) {
        const tipo = k.absPosition ? candidato(k, m, antiguo) : null;
        if (tipo) cands.push([k, n, tipo]); else bajar(k);
      }
    })(m);
    if (!antiguo && cands.length) {
      const fondo = (k) => punto(m.absPosition, normal) - punto(k.absPosition, normal) + numero((k.size || {}).y);
      const puertas = cands.filter((c) => c[2] === "puerta");
      const ref = Math.max(...(puertas.length ? puertas : cands).map((c) => fondo(c[0])));
      cands = cands.filter((c) => Math.abs(fondo(c[0]) - ref) <= 30);
    }
    const out = [];
    for (const [k, padre, tipo] of cands) {
      const propio = String(k.modelName || "").trim();
      let nombre = propio;
      const pl = propio.toLowerCase();
      if (GENERICOS.has(pl) || pl === "laca mate" || pl === "ant" || (tipo === "fijo" && pl.startsWith("laca"))) {
        if (padre !== m && String(padre.modelName || "").trim()) nombre = String(padre.modelName).trim();
        else nombre = String(m.modelName || "").toLowerCase().startsWith("regleta") ? "Regleta" : "Puerta";
      }
      if (tipo === "fijo" && nombre === propio) nombre = propio.replace(/\s*sola$/i, "") || propio;
      if (!antiguo) {
        nombre = nombre.replace(/\s+(superior|inferior|intermedi[ao])\b/gi, "").trim() || nombre;
        nombre = nombre.replace(/(-copy)+$/i, "");
      }
      if (/^legrabox/i.test(nombre)) nombre = "Cajón";
      const medio = hijos(k).find((h) => tiene(h, "GRUPOVETA")) || k;
      let acabado = texto(k.textureName);
      if (!antiguo) { // una capa de las mismas medidas dentro (p. ej. "Frente" > "Laca Mate") da el acabado visible
        const ks = k.size || {};
        for (const h of recorrer(k)) {
          const hs = h.size || {};
          if (h !== k && texto(h.textureName) && redondear(numero(hs.x)) === redondear(numero(ks.x))
              && redondear(numero(hs.z)) === redondear(numero(ks.z))) acabado = texto(h.textureName);
        }
      }
      if (antiguo) nombre = String(medio.modelName || propio);
      const p = k.absPosition, s = k.size || {};
      out.push({ _nodo: k, nombre, u: punto(p, d), w: redondear(numero(s.x)), h: redondear(numero(s.z)),
        t: redondear(numero(s.y), 1), z0: numero(p.z), tex: acabado,
        vh: entero(tiene(medio, "VH") ? parametro(medio, "VH") : parametro(k, "VH")), vhc: texto(parametro(k, "VHC")) });
    }
    return out;
  }

  // Piezas finas con el mismo acabado que los frentes aunque no lleven los datos de frente de Coohom
  function extrasDe(m, d, acabados, ya) {
    if (contiene(String(m.modelName || "").toLowerCase(), NO_FRENTE)) return [];
    const out = [];
    (function bajar(n) {
      for (const k of hijos(n)) {
        if (ya.has(k)) continue;
        if (contiene(String(k.modelName || "").toLowerCase(), EXCLUIR)) continue;
        if (k.absPosition && fino(k) && acabados.has(texto(k.textureName)) && k.deleted !== true) {
          const p = k.absPosition, s = k.size || {};
          out.push({ _nodo: k, nombre: String(k.modelName || "Pieza").trim().replace(/\s*sola$/i, ""), u: punto(p, d),
            w: redondear(numero(s.x)), h: redondear(numero(s.z)), t: redondear(numero(s.y), 1), z0: numero(p.z),
            tex: texto(k.textureName), vh: entero(parametro(k, "VH")), vhc: "", extra: true });
        } else bajar(k);
      }
    })(m);
    return out;
  }

  function nuevoMueble(m, i, k, dr, nr, fr) {
    const p = m.absPosition, s = m.size;
    return { _m: m, i, nombre: String(m.modelName), ref: texto(m.modelNumber || m.modelBrandGoodCode),
      inst: texto(m.installationCode), k, sala: String(m.roomId || ""), linea: punto(p, nr), u: punto(p, dr),
      w: numero(s.x), z0: numero(p.z), ztop: numero(p.z) + numero(s.z), fr };
  }

  function calcular(datos, nombreArchivo) {
    if (!datos || !Array.isArray(datos.paramModel)) throw new Error("El JSON no es un JSON de proyecto de Coohom (no trae paramModel).");
    const nombre = (datos.designData || {}).designName || (datos.partnerOrder || {}).orderCode || nombreArchivo || "Pedido";
    const ms0 = datos.paramModel;
    let antiguo = false;
    for (const m of ms0) { for (const n of recorrer(m)) if (tiene(n, "GRUPOVETA")) { antiguo = true; break; } if (antiguo) break; }

    let muebles = [];
    const costados = [];
    ms0.forEach((m, i) => {
      if (!m.absPosition || !m.size || m.deleted === true) return;
      const [k, dr, nr] = orientacion(m);
      if (esCostado(m)) { costados.push([i, m]); return; }
      const fr = frentesDe(m, dr, nr, antiguo);
      if (fr.length) muebles.push(nuevoMueble(m, i, k, dr, nr, fr));
    });

    if (!antiguo) {
      const acabadosFrente = new Set(muebles.flatMap((m) => m.fr.map((f) => f.tex)));
      const ya = new Set(muebles.flatMap((m) => m.fr.map((f) => f._nodo)));
      for (const m of muebles) m.fr = m.fr.concat(extrasDe(m._m, EJES[m.k], acabadosFrente, ya));
      const con = new Set(muebles.map((m) => m.i));
      ms0.forEach((m0, i) => {
        if (con.has(i) || esCostado(m0) || !m0.absPosition || !m0.size || m0.deleted === true) return;
        const [k, dr, nr] = orientacion(m0);
        const ex = extrasDe(m0, dr, acabadosFrente, ya);
        if (ex.length) muebles.push(nuevoMueble(m0, i, k, dr, nr, ex));
      });
    }

    // Paredes: misma sala, mismo giro y misma línea de fondo
    const paredes = [];
    for (const m of muebles) {
      const w = paredes.find((x) => x.sala === m.sala && x.k === m.k && Math.abs(x.linea - m.linea) < TOL_PARED);
      if (w) w.ms.push(m); else paredes.push({ sala: m.sala, k: m.k, linea: m.linea, ms: [m] });
    }

    // Costados de sobreponer: en la pared del mueble más cercano (en planta y en altura)
    const centroMueble = (m0, dw, nw) => {
      const p = m0._m.absPosition, s0 = m0._m.size;
      const px = numero(p.x), py = numero(p.y), a = numero(s0.x), b = numero(s0.y);
      return [px + 0.5 * a * dw[0] - 0.5 * b * nw[0], py + 0.5 * a * dw[1] - 0.5 * b * nw[1], numero(p.z) + 0.5 * numero(s0.z)];
    };
    for (const [i, m] of costados) {
      const [, dc, nc] = orientacion(m);
      const p = m.absPosition, s0 = m.size;
      const px = numero(p.x), py = numero(p.y);
      const t = numero(s0.x), fondo = numero(s0.y), alto = numero(s0.z);
      const cx = px + 0.5 * t * dc[0] - 0.5 * fondo * nc[0], cy = py + 0.5 * t * dc[1] - 0.5 * fondo * nc[1];
      let mejor = null;
      for (const w of paredes) {
        const dw = EJES[w.k], nw = [-dw[1], dw[0]];
        if (w.sala !== String(m.roomId || "")) continue;
        for (const m0 of w.ms) {
          if (m0.costado) continue;
          const c = centroMueble(m0, dw, nw);
          const dist = Math.hypot(cx - c[0], cy - c[1], numero(p.z) + alto / 2 - c[2]);
          if (mejor === null || dist < mejor[0]) mejor = [dist, w, dw, nw];
        }
      }
      if (!mejor) continue;
      let [, w, dw] = mejor;
      const deCanto = Math.abs(dc[0] * dw[0] + dc[1] * dw[1]) > 0.5;
      const ext = deCanto ? [px + t * dc[0], py + t * dc[1]] : [px - fondo * nc[0], py - fondo * nc[1]];
      const ua = px * dw[0] + py * dw[1], ub = ext[0] * dw[0] + ext[1] * dw[1];
      let u0c = Math.min(ua, ub), u1c = Math.max(ua, ub);
      const fr = [{ nombre: "Costado de sobreponer", u: u0c, w: redondear(u1c - u0c), ancho: redondear(fondo), h: redondear(alto),
        t: redondear(t, 1), z0: numero(p.z), tex: texto(m.textureName), vh: 0, vhc: "", costado: true }];
      const z0c = numero(p.z);
      // panel de cara tapado en más de la mitad por muebles (trasera vista de una península): pared propia
      let tapada = 0;
      for (const x of w.ms) if (!x.costado)
        tapada += Math.max(0, Math.min(u1c, x.u + x.w) - Math.max(u0c, x.u)) * Math.max(0, Math.min(z0c + alto, x.ztop) - Math.max(z0c, x.z0));
      if (!deCanto && tapada > 0.5 * (u1c - u0c) * alto) {
        let w2 = paredes.find((x) => x.traseraDe === w);
        if (!w2) { w2 = { sala: w.sala, k: (w.k + 2) % 4, linea: -w.linea, ms: [], traseraDe: w }; paredes.push(w2); }
        [u0c, u1c] = [-u1c, -u0c];
        fr[0].u = u0c;
        w = w2;
      }
      const c = { i, nombre: String(m.modelName), ref: texto(m.modelNumber || m.modelBrandGoodCode), inst: texto(m.installationCode),
        k: w.k, sala: w.sala, linea: w.linea, u: u0c, w: u1c - u0c, z0: z0c, ztop: z0c + alto, fr, costado: true };
      muebles.push(c);
      w.ms.push(c);
    }

    // Orden de paredes: 90°, 0°, -90°, 180° (se recorre la cocina girando a la derecha); las traseras al final
    const og = { 1: 0, 0: 1, 3: 2, 2: 3 };
    paredes.sort((a, b) => (a.sala < b.sala ? -1 : a.sala > b.sala ? 1 : 0)
      || (("traseraDe" in a) - ("traseraDe" in b)) || og[a.k] - og[b.k] || a.linea - b.linea);
    let cur = 0;
    const rangos = [];
    paredes.forEach((w, n) => {
      const umin = Math.min(Math.min(...w.ms.map((m) => m.u)), Math.min(...w.ms.flatMap((m) => m.fr.map((f) => f.u))));
      const fin = [];
      for (const m of w.ms) {
        m.pared = n + 1;
        for (const f of m.fr) { f.u0 = cur + f.u - umin; f.u1 = f.u0 + f.w; fin.push(f.u1); }
      }
      rangos.push([cur, Math.max(...fin)]);
      cur = Math.max(...fin) + SEPARACION_PAREDES;
    });

    // Muebles apoyados uno sobre otro (forman una pila)
    for (const a of muebles) for (const b of muebles) {
      if (a === b || a.pared !== b.pared || a.costado || b.costado) continue;
      if (Math.min(a.u + a.w, b.u + b.w) - Math.max(a.u, b.u) > 1 && b.z0 - a.ztop >= -80 && b.z0 - a.ztop <= 15) b.sobre = a;
    }
    const raiz = (m) => { const vistos = new Set(); while (m.sobre && !vistos.has(m)) { vistos.add(m); m = m.sobre; } return m.i; };
    const F = [];
    for (const m of muebles) for (const f of m.fr)
      F.push(Object.assign({}, f, { mueble: m, pila: f.extra ? "x" + F.length : String(raiz(m)), raizPila: raiz(m),
        upper: Boolean(m.sobre) || m.z0 > 1000 }));

    // Columnas: frentes que se cruzan a lo ancho dentro de un mueble o de una pila
    const cols = [];
    for (const f of F) {
      const c = cols.find((c) => c[0].pila === f.pila && Math.min(c[0].u1, f.u1) - Math.max(c[0].u0, f.u0) > 1);
      if (c) c.push(f); else cols.push([f]);
    }
    const colg = new Map(muebles.map((m) => [m.i, m.z0 > 1000]));
    const minU = (c) => Math.min(...c.map((f) => f.u0));
    cols.sort((a, b) => (colg.get(a[0].raizPila) - colg.get(b[0].raizPila)) || a[0].mueble.pared - b[0].mueble.pared || minU(a) - minU(b));

    const veta = F.filter((f) => f.vh === 20).length > F.length / 2 ? "H" : "V";
    const grupos = [];
    let ci = 0;
    cols.forEach((c, gi) => {
      c.sort((a, b) => (b.z0 + b.h) - (a.z0 + a.h));
      const multi = c.length > 1;
      const madera = esMadera(c[0].tex);
      const cont = madera && (veta === "V" ? multi : c.some((f) => !["", "0"].includes(f.vhc)));
      const color = cont ? COLORES[ci % 8] : "gray";
      ci += cont ? 1 : 0;
      const L = gi < LETRAS.length ? LETRAS[gi] : LETRAS[Math.floor(gi / LETRAS.length) - 1] + LETRAS[gi % LETRAS.length];
      const noms = c.map((f) => f.nombre);
      const piezas = c.map((f, j) => {
        let nom;
        if (noms.filter((x) => x === f.nombre).length > 1) {
          const ig = c.filter((x) => x.nombre === f.nombre), pt = POSICIONES[ig.length];
          const base = bonito(f.nombre.split(/\s+/)[0]);
          nom = pt ? `${base} ${pt[ig.indexOf(f)]}` : `${base} ${ig.indexOf(f) + 1}`;
        } else nom = bonito(f.nombre);
        return { id: L + (multi ? String(j + 1) : ""), name: nom, u0: f.u0, u1: f.u1, z0: f.z0, z1: f.z0 + f.h, w: f.w,
          ancho: f.ancho !== undefined ? f.ancho : f.w, h: f.h, t: f.t, tex: f.tex, costado: Boolean(f.costado),
          extra: Boolean(f.extra), upper: f.upper, ref: f.mueble.ref, mueble: f.mueble.nombre, mi: f.mueble.i, inst: f.mueble.inst };
      });
      // La veta solo continúa entre frentes pegados (y del mismo acabado)
      const tramos = [];
      let actual = [piezas[0]];
      for (let j = 1; j < piezas.length; j++) {
        const prev = piezas[j - 1], p = piezas[j];
        if (prev.z0 - p.z1 <= HUECO_MAX && prev.tex === p.tex) actual.push(p); else { tramos.push(actual); actual = [p]; }
      }
      tramos.push(actual);
      let lista;
      if (veta === "V") {
        ci -= cont ? 1 : 0; // el color se reparte por tramo
        lista = tramos.map((t) => {
          const tc = t.length > 1 && esMadera(t[0].tex);
          const tk = tc ? COLORES[ci % 8] : "gray";
          ci += tc ? 1 : 0;
          for (const p of t) { p.k = tk; p.cont = tc; }
          return { cont: tc, k: tk, pieces: t };
        });
      } else {
        for (const p of piezas) { p.k = color; p.cont = cont; }
        lista = [{ cont, k: color, pieces: piezas }];
      }
      for (const p of piezas) p.madera = esMadera(p.tex);
      grupos.push({ letter: L, k: color, cont: lista.some((t) => t.cont), pieces: piezas, tramos: lista, madera });
    });
    return { order: nombre, veta, formato: antiguo ? "antiguo" : "nuevo", nfrentes: F.length, nmuebles: muebles.length,
      walls: rangos.map(([a, b], i) => ({ n: i + 1, u0: a, u1: b })), groups: grupos };
  }

  // Acabados de frente del pedido: primero los de madera y después por número de piezas
  function acabados(D) {
    const cuenta = new Map();
    for (const g of D.groups) for (const p of g.pieces) {
      if (!cuenta.has(p.tex)) cuenta.set(p.tex, [p.madera, 0]);
      cuenta.get(p.tex)[1]++;
    }
    return [...cuenta.keys()].sort((a, b) => (cuenta.get(b)[0] - cuenta.get(a)[0]) || (cuenta.get(b)[1] - cuenta.get(a)[1]));
  }

  const api = { calcular, acabados, esMadera, texto, numero, LETRAS, MADERAS, version: "1.0.0" };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  global.PedidoFrentes = Object.assign(global.PedidoFrentes || {}, api);
})(typeof window !== "undefined" ? window : globalThis);
