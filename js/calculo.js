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
  const GENERICOS = new Set(["lamina", "panel", "completa", "natura"]);
  const REGLETA_ANCHO = 147;    // mm: se piden siempre a esta medida y las corta el montador
  // nombres de modelo (modelProductNumber de la puerta) y categorías de Coohom que no son un modelo
  const MODELOS = { LAMINA: "Lámina", NATURA: "Natura", LACA: "Laca", ANT: "ANT" };
  const NO_MODELO = /^(regletas|costados|decorativos|accesorios|complementos|integraciones|legrabox|forrado|vitrina.*)$|[^\x00-\x7F]/i;
  // lo que no es tablero o no se pide con los frentes, aunque lleve el mismo acabado
  const NO_DESPIECE = /tirador|pesta|z[oó]calo|moldura|toekick|encimera|countertop|tablero de mesa|side table|forrado|esterilla|bandeja|cubertero|gola|patas?\b|legrabox|costilla|base cajon|base drawer|cajon_|minidrawer|perfil|bisagra|campana ti|virgola|flat panel\b.*metal/i;
  // Acabados de madera (con veta). Coohom no trae ningún dato que lo diga: se decide por el nombre.
  const MADERAS = ["NOGAL", "ROBLE", "CASTAÑO", "CASTANO", "FRESNO", "OLMO", "PINO", "CEREZO", "HAYA", "TECA",
    "WENGUE", "WENGE", "MADERA", "ARCE", "ABEDUL", "ACACIA", "IROKO", "SAPELLY", "ZEBRANO", "CHOPO", "LEÑO", "LENO"];
  const HUECO_MAX = 100;        // mm entre frentes seguidos para que la veta continúe (gola ≈ 33 mm)
  const TOL_PARED = 400;        // mm de diferencia en la línea de fondo para estar en la misma pared
  const SEPARACION_PAREDES = 260;
  const POSICIONES = { 2: ["superior", "inferior"], 3: ["superior", "central", "inferior"] };
  const EXCLUIR = ["trasera", "dintel", "barra", "gola", "flat panel", "casco", "zócalo", "zocalo", "s/c", "sin ranura", "costilla"];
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
  const maderaPorNombre = (acabado) => { const t = texto(acabado).toUpperCase(); return MADERAS.some((m) => t.includes(m)); };
  const esCostado = (m) => { const n = String(m.modelName || "").toLowerCase(); return n.includes("sobreponer") && n.startsWith("cost"); };
  const esTumbada = (m) => { const r = m.absRotation || {}; return Math.abs(Math.sin(numero(r.x))) > 0.5 || Math.abs(Math.sin(numero(r.y))) > 0.5; };
  const contiene = (t, lista) => lista.some((x) => t.includes(x));

  // Coohom escribe algunas letras como entidades HTML ("Pesta&ntilde;a")
  const ENT = { ntilde: "ñ", Ntilde: "Ñ", aacute: "á", eacute: "é", iacute: "í", oacute: "ó", uacute: "ú", Aacute: "Á", Eacute: "É",
    Iacute: "Í", Oacute: "Ó", Uacute: "Ú", uuml: "ü", Uuml: "Ü", ordm: "º", ordf: "ª", amp: "&", quot: '"', deg: "°" };
  const sinEntidades = (t) => String(t).replace(/&([A-Za-z]+);/g, (m, e) => (e in ENT ? ENT[e] : m));
  // Puerta de vitrina (marco de aluminio y cristal): no es un frente; va al informe de vitrinas
  const esVitrina = (n) => /^VITRINA\s*\d/i.test(String(n.modelProductNumber || "")) || /puerta vitrina/i.test(String(n.modelBrandGoodName || ""))
    || /^vitrina\s*\d/i.test(String(n.modelBrandGoodName || ""));

  function fino(n) {
    const s = n.size || {};
    return numero(s.y, 99) <= 40 && numero(s.x) >= 10 && numero(s.z) >= 10;
  }

  const producto = (n) => texto(n.modelProductNumber);
  function modeloDe(nodos) {
    for (const n of nodos) { const p = producto(n); if (p && !NO_MODELO.test(p)) return MODELOS[p.toUpperCase()] || bonito(p); }
    return "";
  }
  // Regleta: producto de la categoría "regletas". En esa categoría hay también alguna puerta ancha, que no lo es.
  const esRegleta = (m, ancho) => producto(m).toLowerCase() === "regletas" && ancho <= REGLETA_ANCHO + 3;

  // Tipo de panel: "puerta" (frente que abre), "fijo" (panel delantero del color del frente) o null
  function candidato(n, m, antiguo) {
    if (!fino(n) || !texto(n.textureName) || n.deleted === true) return null;
    if (numero((n.size || {}).y) < 3) return null; // sin grosor (costillas de cajón y otras piezas de dibujo)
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
        if (esVitrina(k)) continue;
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
      if (/^(legrabox|drawer|caj[oó]n extra)/i.test(nombre)) nombre = "Cajón";
      const regleta = esRegleta(m, Math.min(numero((k.size || {}).x), numero((k.size || {}).z)));
      if (regleta) nombre = "Regleta";
      nombre = nombre.replace(/^(cacerolero|caj[oó]n|gaveta|puerta)e?s\b/i, "$1");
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
        vh: entero(tiene(medio, "VH") ? parametro(medio, "VH") : parametro(k, "VH")), vhc: texto(parametro(k, "VHC")),
        regleta, modelo: modeloDe([k, ...recorrer(k), padre]) });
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
        // solo lo que se ve de frente; el resto de tableros va al despiece
        if (k.absPosition && fino(k) && /regleta|frontal|frente|tirador|pesta/i.test(String(k.modelName || "")) && acabados.has(texto(k.textureName)) && k.deleted !== true) {
          const p = k.absPosition, s = k.size || {};
          const nom = sinEntidades(k.modelName || "Pieza").trim().replace(/\s*sola$/i, "");
          out.push({ _nodo: k, nombre: /pestañ/i.test(nom) ? "Tirador pestaña" : nom, u: punto(p, d),
            w: redondear(numero(s.x)), h: redondear(numero(s.z)), t: redondear(numero(s.y), 1), z0: numero(p.z),
            tex: texto(k.textureName), vh: entero(parametro(k, "VH")), vhc: "", extra: true });
        } else bajar(k);
      }
    })(m);
    return out;
  }

  // Tableros del pedido que no son frentes: interiores vistos, baldas, decorativos… (uno por tablero de Coohom)
  function tablerosDe(m, ya) {
    const out = [];
    (function bajar(n, padre) {
      for (const k of hijos(n)) {
        if (ya.has(k) || k.deleted === true || esVitrina(k) || NO_DESPIECE.test(sinEntidades(k.modelName || ""))) continue;
        const tex = texto(k.textureName);
        if (numero(k.modelTypeId) === 3 && tex && !hijos(k).length) {
          const s = k.size || {}, d = [numero(s.x), numero(s.y), numero(s.z)].sort((a, b) => a - b);
          if (d[0] >= 3 && d[0] <= 100 && d[1] >= 30) out.push({ nombre: nombreTablero(n, m), t: redondear(d[0], 1), ancho: redondear(d[1]),
            h: redondear(d[2]), tex, modelo: modeloDe([n, padre || n]) });
        } else bajar(k, n);
      }
    })(m, null);
    return out;
  }
  function nombreTablero(n, m) {
    const t = sinEntidades(n.modelName || "").replace(/(-copy)+$/i, "").trim(), b = t.toLowerCase();
    if (/atamborada/.test(b)) return "Balda atamborada";
    if (/trasera/.test(b)) return "Trasera";
    if (/costado/.test(b) || (/panel vertical/.test(b) && producto(m).toLowerCase() === "decorativos")) return "Costado";
    if (/balda/.test(b)) return "Balda";
    if (/techo|tapa/.test(b)) return "Techo";
    if (/^base\b/.test(b)) return "Base";
    return bonito(t.replace(/\s*sola(-precio)?$/i, "") || "Tablero");
  }

  function nuevoMueble(m, i, k, dr, nr, fr) {
    const p = m.absPosition, s = m.size;
    return { _m: m, i, nombre: String(m.modelName), ref: texto(m.modelNumber || m.modelBrandGoodCode),
      inst: texto(m.installationCode), k, sala: String(m.roomId || ""), linea: punto(p, nr), u: punto(p, dr),
      w: numero(s.x), z0: numero(p.z), ztop: numero(p.z) + numero(s.z), fr };
  }

  // opciones.materiales: acabados que se piden (si falta, los propuestos). opciones.madera: { acabado: true | false }, elegido a mano
  function calcular(datos, nombreArchivo, opciones = {}) {
    const esMadera = (a) => (opciones.madera && a in opciones.madera ? opciones.madera[a] : maderaPorNombre(a));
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
      const yaF = new Set(muebles.flatMap((m) => m.fr.map((f) => f._nodo)));
      for (const m of muebles) m.fr = m.fr.concat(extrasDe(m._m, EJES[m.k], acabadosFrente, yaF));
      const con = new Set(muebles.map((m) => m.i));
      ms0.forEach((m0, i) => {
        if (con.has(i) || esCostado(m0) || !m0.absPosition || !m0.size || m0.deleted === true) return;
        const [k, dr, nr] = orientacion(m0);
        const ex = extrasDe(m0, dr, acabadosFrente, yaF);
        if (ex.length) muebles.push(nuevoMueble(m0, i, k, dr, nr, ex));
      });
    }

    // Materiales que hay en el pedido y cuáles se piden
    const ya = new Set(muebles.flatMap((m) => m.fr.map((f) => f._nodo)));
    const cuentaMat = new Map();
    const apunta = (tex, propuesto) => {
      const c = cuentaMat.get(tex) || { nombre: tex, piezas: 0, propuesto: false };
      c.piezas++; c.propuesto = c.propuesto || propuesto; cuentaMat.set(tex, c);
    };
    for (const m of muebles) for (const f of m.fr) apunta(f.tex, true);
    for (const [, m] of costados) apunta(texto(m.textureName), true);
    const tableros = new Map(); // índice de mueble → tableros
    ms0.forEach((m, i) => {
      if (!m.absPosition || !m.size || m.deleted === true || esCostado(m) || esVitrina(m) || NO_DESPIECE.test(sinEntidades(m.modelName || ""))) return;
      const ts = tablerosDe(m, ya);
      if (ts.length) tableros.set(i, ts);
      for (const t of ts) apunta(t.tex, Boolean(t.modelo));
    });
    const pedidos = new Set(opciones.materiales || [...cuentaMat.values()].filter((c) => c.propuesto).map((c) => c.nombre));
    const materiales = [...cuentaMat.values()].map((c) => ({ nombre: c.nombre, piezas: c.piezas, propuesto: c.propuesto, pedido: pedidos.has(c.nombre), madera: esMadera(c.nombre) }))
      .sort((a, b) => b.propuesto - a.propuesto || b.piezas - a.piezas || a.nombre.localeCompare(b.nombre, "es")); // orden fijo: no cambia al marcar
    for (const m of muebles) m.fr = m.fr.filter((f) => pedidos.has(f.tex));
    muebles = muebles.filter((m) => m.fr.length);
    for (const [i, ts] of [...tableros]) {
      const t2 = ts.filter((t) => pedidos.has(t.tex));
      if (!t2.length) { tableros.delete(i); continue; }
      tableros.set(i, t2);
      if (muebles.some((m) => m.i === i)) continue;
      // mueble sin frentes (decorativo, balda suelta, casco visto): en el croquis va como una caja con su letra
      const m = ms0[i], [k, dr, nr] = orientacion(m), s = m.size;
      const f = { nombre: String(m.modelName), u: punto(m.absPosition, dr), w: redondear(numero(s.x)), h: redondear(numero(s.z)), t: 0,
        z0: numero(m.absPosition.z), tex: t2[0].tex, texs: [...new Set(t2.map((t) => t.tex))], vh: 0, vhc: "", extra: true, caja: true, modelo: "" };
      muebles.push(nuevoMueble(m, i, k, dr, nr, [f]));
    }

    // Paredes: misma sala, mismo giro y misma línea de fondo. Solo las forman los muebles con frentes
    const paredes = [];
    const aPared = (m) => {
      const w = paredes.find((x) => x.sala === m.sala && x.k === m.k && Math.abs(x.linea - m.linea) < TOL_PARED);
      if (w) w.ms.push(m); else paredes.push({ sala: m.sala, k: m.k, linea: m.linea, ms: [m] });
    };
    const conFrente = (m) => m.fr.some((f) => !f.extra && !f.costado);
    muebles.filter(conFrente).forEach(aPared);

    // Caja real de una pieza en la sala (tal como está colocada, también si está tumbada)
    const cajaDe = (m) => {
      const bb = m.absBoundingBox;
      if (bb && bb.min && bb.max) return { x: [numero(bb.min.x), numero(bb.max.x)], y: [numero(bb.min.y), numero(bb.max.y)], z: [numero(bb.min.z), numero(bb.max.z)] };
      const p = m.absPosition, s = m.size, [, d, n] = orientacion(m);
      const px = numero(p.x), py = numero(p.y), pz = numero(p.z), a = numero(s.x), b = numero(s.y);
      const ord = (u, v) => [Math.min(u, v), Math.max(u, v)];
      return { x: ord(px, px + a * d[0] - b * n[0]), y: ord(py, py + a * d[1] - b * n[1]), z: [pz, pz + numero(s.z)] };
    };
    // Costados, tapas, tiradores, decorativos y baldas sueltas: se dibujan en la pared con frentes más cercana,
    // en su sitio y vistos desde ella. No se desdoblan ni abren una pared nueva.
    const sueltos = muebles.filter((m) => !conFrente(m));
    for (const [i, m] of costados) {
      if (!pedidos.has(texto(m.textureName))) continue;
      const [k, dr, nr] = orientacion(m), s = m.size;
      const c = nuevoMueble(m, i, k, dr, nr, [{ nombre: esTumbada(m) ? "Tapa" : "Costado", modelo: "", u: 0, w: 0, ancho: redondear(numero(s.y)),
        h: redondear(numero(s.z)), t: redondear(numero(s.x), 1), z0: 0, tex: texto(m.textureName), vh: 0, vhc: "", costado: true }]);
      muebles.push(c); sueltos.push(c);
    }
    const basePared = paredes.map((w) => [w, w.ms.map((m) => cajaDe(m._m))]);
    const separa = (a, b) => Math.max(0, a[0] - b[1], b[0] - a[1]);
    for (const m of sueltos) {
      const c = cajaDe(m._m), centro = (q) => (q[0] + q[1]) / 2;
      let mejor = null;
      for (const [w, cajas] of basePared) {
        if (w.sala !== m.sala) continue;
        for (const q of cajas) {
          const hueco = Math.hypot(separa(c.x, q.x), separa(c.y, q.y), separa(c.z, q.z));
          const dist = hueco * 10 + Math.hypot(centro(c.x) - centro(q.x), centro(c.y) - centro(q.y), centro(c.z) - centro(q.z)) / 10;
          if (!mejor || dist < mejor[0]) mejor = [dist, w];
        }
      }
      let w = mejor && mejor[1];
      if (!w) { w = { sala: m.sala, k: m.k, linea: m.linea, ms: [] }; paredes.push(w); basePared.push([w, [c]]); }
      const d = EJES[w.k], e = d[0] ? c.x.map((v) => v * d[0]) : c.y.map((v) => v * d[1]);
      m.k = w.k; m.linea = w.linea; m.u = Math.min(...e); m.w = Math.abs(e[1] - e[0]); m.z0 = c.z[0]; m.ztop = c.z[1]; m.suelto = true;
      for (const f of m.fr) {
        if (f.ancho === undefined) f.ancho = f.w;
        f.u = m.u; f.w = redondear(m.w); f.z0 = m.z0; f.hc = redondear(m.ztop - m.z0);
      }
      w.ms.push(m);
    }

    // Orden de paredes: 90°, 0°, -90°, 180° (se recorre la cocina girando a la derecha)
    const og = { 1: 0, 0: 1, 3: 2, 2: 3 };
    paredes.sort((a, b) => (a.sala < b.sala ? -1 : a.sala > b.sala ? 1 : 0)
      || og[a.k] - og[b.k] || a.linea - b.linea);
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
      if (a === b || a.pared !== b.pared || a.suelto || b.suelto) continue;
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
          // dos puertas a la misma altura, una al lado de la otra: izquierda y derecha
          const alLado = ig.length === 2 && Math.abs(ig[0].z0 - ig[1].z0) < 50 && Math.abs(ig[0].u0 - ig[1].u0) > 50;
          if (alLado) nom = `${base} ${f.u0 === Math.min(ig[0].u0, ig[1].u0) ? "izquierda" : "derecha"}`;
          else nom = pt ? `${base} ${pt[ig.indexOf(f)]}` : `${base} ${ig.indexOf(f) + 1}`;
        } else nom = bonito(f.nombre);
        return { id: L + (multi ? String(j + 1) : ""), name: sinEntidades(nom), u0: f.u0, u1: f.u1, z0: f.z0, z1: f.z0 + (f.hc !== undefined ? f.hc : f.h), w: f.w,
          ancho: f.regleta && f.w <= f.h ? REGLETA_ANCHO : f.ancho !== undefined ? f.ancho : f.w, h: f.h, t: f.t, tex: f.tex, costado: Boolean(f.costado),
          altoPieza: f.regleta && f.w > f.h ? REGLETA_ANCHO : f.h, modelo: f.modelo || "", regleta: Boolean(f.regleta),
          caja: Boolean(f.caja), texs: f.texs || [f.tex],
          suelta: Boolean(f.mueble.suelto), extra: Boolean(f.extra), upper: f.upper, ref: f.mueble.ref, mueble: f.mueble.nombre, mi: f.mueble.i, inst: f.mueble.inst };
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
    // Despiece: cada tablero lleva la letra de su mueble (D1, D2… si no tiene frentes; "C int. 1" si es el interior visto de C)
    const despiece = [];
    const letraDe = new Map();
    for (const g of grupos) for (const p of g.pieces) if (!letraDe.has(p.mi)) letraDe.set(p.mi, { id: g.letter, caja: p.caja });
    for (const [i, ts] of tableros) {
      const L = letraDe.get(i), m = muebles.find((x) => x.i === i);
      if (!L) continue;
      const rep = new Map();
      ts.forEach((t, j) => {
        const n = (rep.get(t.nombre) || 0) + 1; rep.set(t.nombre, n);
        const id = !L.caja ? `${L.id} int. ${j + 1}` : ts.length > 1 ? L.id + (j + 1) : L.id;
        despiece.push(Object.assign({}, t, { id, name: t.nombre, altoPieza: t.h, madera: esMadera(t.tex), mi: i, ref: m.ref, mueble: m.nombre, inst: m.inst }));
      });
      for (const [nom, n] of rep) if (n > 1) despiece.filter((d) => d.mi === i && d.nombre === nom).forEach((d, j) => { d.name = `${nom} ${j + 1}`; });
    }
    const nfrentes = F.filter((f) => !f.caja).length;
    return { materiales, despiece, npiezas: nfrentes + despiece.length, order: nombre, veta, formato: antiguo ? "antiguo" : "nuevo", nfrentes, nmuebles: muebles.length,
      walls: rangos.map(([a, b], i) => ({ n: i + 1, u0: a, u1: b })), groups: grupos };
  }

  // Todas las piezas que se piden: frentes, costados, regletas y tableros del despiece (las cajas del croquis no son piezas)
  const piezas = (D) => D.groups.flatMap((g) => g.pieces.filter((p) => !p.caja)).concat(D.despiece);

  // Acabados de frente del pedido: primero los de madera y después por número de piezas
  function acabados(D) {
    const cuenta = new Map();
    for (const p of piezas(D)) {
      if (!cuenta.has(p.tex)) cuenta.set(p.tex, [p.madera, 0]);
      cuenta.get(p.tex)[1]++;
    }
    return [...cuenta.keys()].sort((a, b) => (cuenta.get(b)[0] - cuenta.get(a)[0]) || (cuenta.get(b)[1] - cuenta.get(a)[1]));
  }

  const api = { calcular, acabados, piezas, esMadera: maderaPorNombre, texto, numero, LETRAS, MADERAS, REGLETA_ANCHO, version: "1.4.1" };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  global.PedidoFrentes = Object.assign(global.PedidoFrentes || {}, api);
})(typeof window !== "undefined" ? window : globalThis);
