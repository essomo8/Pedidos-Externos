/*
 * Pedido frentes · Vitrinas
 *
 * 1. Cálculo del programa de vitrinas de SOLA (copia fiel de vitrina.ts del documento «SOLA · Vitrinas — incorporar el
 *    configurador a una web»). Las fórmulas, los nombres de los campos y los textos de las listas NO se cambian: el
 *    archivo .vitrina.json que sale de aquí lo abre el programa de fábrica tal cual.
 * 2. Lectura de las vitrinas del JSON de proyecto de Coohom y paso a ese formato (Order).
 *
 * Medidas en mm. Sin dependencias; funciona en el navegador y en Node (pruebas).
 */
(function (global) {
  "use strict";

  // ======================================================================================
  // 1. Cálculo (vitrina.ts)
  // ======================================================================================

  const LISTAS = {
    mueble: ["1PV", "2PV", "1PA"],
    espesorCostados: [18, 19, 20],
    tipoVitrina: ["20 x 20", "45 x 20"],
    acabadoVitrina: ["CARBON", "CHAMPAN", "CRUDO", "PE54", "PE58", "T3601", "T4602", "D4603", "D4601", "D1036 (ACERO CORTEN)", "D4602 (DORADO)"],
    mano: ["Puerta dcha", "Puerta izqda", "Una de cada", "Abatible"],
    tirador: ["Sin tirador", "Arriba", "Lateral", "Abajo", "Arriba centrado", "Lateral centrado", "Abajo centrado"],
    bisagra20: ["Salice Air", "Salice Air Push", "BluMotion", "BluMotionOnix", "BluMotion PUSH"],
    bisagra45: ["Cazoleta", "Abatible", "Pegable"],
    modoBisagra: ["", "Freno", "Push"],
    cristalPuerta: ["Impreso Flutes 4mm", "Lacobel Negro 4mm", "Patterned 5mm", "Plata 4mm", "Transparente 4mm", "Parsol bronce 4mm",
      "Parsol gris 4mm", "Mate seda satinado bronce 4mm", "Mate seda satinado gris 4mm", "Raywall 45 4mm", "Reflex bronce 4mm", "Reflex gris 4mm", "Reflex fume 4mm"],
    cristalBalda: ["Transparente", "Float", "Parsol bronce", "Parsol gris", "Mate seda satinado bronce", "Mate seda satinado gris", "Reflex fume"],
    espesorBalda: [6, 8],
  };

  const es45 = (o) => o.tipoVitrina.replace(/\s/g, "") === "45x20";
  const esSalice = (o) => /salice/i.test(o.modeloBisagra);

  /** Opciones que se deben ofrecer según lo ya elegido. */
  function opciones(o) {
    const p45 = es45(o);
    const acabado = o.acabadoVitrina.toUpperCase();
    return Object.assign({}, LISTAS, {
      mueble: p45 ? LISTAS.mueble : LISTAS.mueble.filter((x) => x !== "1PA"),
      mano: o.mueble === "1PA" ? ["Abatible"] : o.mueble === "2PV" ? ["Una de cada", "Puerta dcha", "Puerta izqda"] : ["Puerta dcha", "Puerta izqda"],
      acabadoVitrina: p45 ? ["CARBON", "CHAMPAN"] : LISTAS.acabadoVitrina,
      bisagra: p45 ? (o.mueble === "1PA" ? ["Abatible"] : ["Cazoleta", "Pegable"])
        : LISTAS.bisagra20.filter((b) => !(acabado.includes("CARB") && b === "BluMotion") && !(acabado.includes("CHAMP") && b === "BluMotionOnix")),
    });
  }

  /** Aplica un cambio y corrige lo que deja de ser compatible. */
  function cambiar(o, cambio) {
    const n = Object.assign({}, o, cambio);
    const ajusta = (k, lista) => { if (!lista.includes(n[k])) n[k] = lista[0]; };
    ajusta("mueble", opciones(n).mueble);
    ajusta("mano", opciones(n).mano);
    ajusta("acabadoVitrina", opciones(n).acabadoVitrina);
    ajusta("modeloBisagra", opciones(n).bisagra);
    const b = baldaSegunPuerta(n.acabadoCristal);
    if (b) { n.acabadoBalda = b.finish; n.espesorBalda = b.thickness; }
    return n;
  }

  const ordenInicial = () => ({
    schema: 1, tienda: "", referencia: "", fechaSalida: "", observaciones: "", vitrina: 1,
    mueble: "2PV", cantidad: 1, altoMueble: 1020, anchoMueble: 940, fondoMueble: 350, espesorCostados: 19,
    tipoVitrina: "20 x 20", acabadoVitrina: "CHAMPAN", mano: "Una de cada", tirador: "Lateral", distanciaTirador: null,
    modeloBisagra: "BluMotion", modoBisagra: "", numBisagras: null, acabadoCristal: "Parsol bronce 4mm", templado: true,
    numBaldas: 2, acabadoBalda: "Parsol bronce", espesorBalda: 8, templadoBalda: true, fondoBalda: 290,
  });

  const r1 = (v) => Math.round(v * 10) / 10;
  const TIRADOR_REBAJE = 70.9;

  const bisagrasPorAlto = (mm) => (mm <= 900 ? 2 : mm <= 1600 ? 3 : mm <= 2000 ? 4 : mm <= 2400 ? 5 : 6);

  /** 78,5 mm desde cada extremo y el resto repartidas por igual. */
  function posicionesBisagra(largo, n) {
    if (n <= 1) return [largo / 2];
    const paso = (largo - 157) / (n - 1);
    return Array.from({ length: n }, (_, i) => r1(78.5 + i * paso));
  }

  /** El cristal de la balda lo marca el de la puerta. null = el que elija el cliente. */
  function baldaSegunPuerta(puerta) {
    const f = puerta.toLowerCase();
    if (f.includes("flute") || f.startsWith("transparente")) return { finish: "Transparente", thickness: 8 };
    if ((f.includes("mate") && f.includes("bronce")) || f.startsWith("parsol bronce")) return { finish: "Parsol bronce", thickness: 8 };
    if ((f.includes("mate") && f.includes("gris")) || f.startsWith("parsol gris")) return { finish: "Parsol gris", thickness: 8 };
    return null;
  }

  /** Tirador: `at` = eje, desde abajo (verticales) o desde la izquierda (horizontales), mirando de frente. */
  function situarTirador(o, bis, w, h) {
    if (o.tirador === "Sin tirador") return null;
    const d = o.distanciaTirador != null ? o.distanciaTirador : 120;
    const centrado = o.tirador.includes("centrado");
    if (o.tirador.startsWith("Lateral")) return { side: bis === "RIGHT" ? "LEFT" : "RIGHT", at: centrado ? h / 2 : d };
    const side = o.tirador.startsWith("Arriba") ? "TOP" : "BOTTOM";
    if (side === bis) return { side: "BOTTOM", at: centrado ? w / 2 : d }; // abatible: las bisagras ya van arriba
    return { side, at: centrado ? w / 2 : bis === "LEFT" ? w - d : d };
  }

  function calcularVitrina(o) {
    const avisos = [];
    const error = (message) => avisos.push({ severity: "ERROR", message });
    const aviso = (message) => avisos.push({ severity: "AVISO", message });
    const p45 = es45(o), salice = esSalice(o);
    const abatible = o.mueble === "1PA" || o.mano === "Abatible";

    // Medidas
    const n = o.mueble === "2PV" ? 2 : 1;
    const alto = o.altoMueble - 3;
    const ancho = n === 2 ? (o.anchoMueble - 6) / 2 : o.anchoMueble - 3;
    const altoCristal = alto - 7, anchoCristal = ancho - 7;
    const largoBalda = o.anchoMueble - 2 * o.espesorCostados - 8;
    const numBisagras = salice ? 2 : o.numBisagras && o.numBisagras > 0 ? o.numBisagras : bisagrasPorAlto(abatible ? ancho : alto);

    // Puertas (x, y = esquina inferior izquierda, mirando de frente)
    const hueco = (o.anchoMueble - n * ancho) / (n + 1);
    const puertas = Array.from({ length: n }, (_, i) => {
      const hingeSide = abatible ? "TOP" : o.mano === "Una de cada" ? (i === 0 ? "LEFT" : "RIGHT") : o.mano === "Puerta izqda" ? "LEFT" : "RIGHT";
      return { id: `P${i + 1}`, x: hueco + i * (ancho + hueco), y: 1.5, width: ancho, height: alto, hingeSide,
        handle: situarTirador(o, hingeSide, ancho, alto),
        label: hingeSide === "TOP" ? "Puerta abatible" : hingeSide === "LEFT" ? "Puerta izquierdas" : "Puerta derechas" };
    });

    // Perfiles: marco a inglete, trozo de tirador y, con Salice Air, perfil casco arriba y abajo
    const perfiles = [];
    const COD = { LEFT: "VI", RIGHT: "VD", TOP: "HS", BOTTOM: "HI" };
    for (const d of puertas) {
      for (const side of ["LEFT", "RIGHT", "TOP", "BOTTOM"]) {
        const length = side === "LEFT" || side === "RIGHT" ? d.height : d.width;
        const hinges = side !== d.hingeSide ? [] : salice ? [21.05, r1(length - 21.05)] : posicionesBisagra(length, numBisagras);
        perfiles.push({ id: `${d.id}-${COD[side]}`, doorId: d.id, side, kind: "PUERTA", length, hinges, handleAt: d.handle && d.handle.side === side ? d.handle.at : null });
      }
      if (d.handle) perfiles.push({ id: `${d.id}-T`, doorId: d.id, side: d.handle.side, kind: "TIRADOR", length: 70, hinges: [], handleAt: null });
    }
    if (salice && !abatible) for (const [id, side] of [["CS", "TOP"], ["CI", "BOTTOM"]])
      perfiles.push({ id, doorId: "", side, kind: "CASCO", length: o.anchoMueble - 2 * o.espesorCostados, hinges: [], handleAt: null });

    // Cristales
    const cristales = [{ use: "PUERTA", finish: o.acabadoCristal, thickness: /5\s*mm/i.test(o.acabadoCristal) ? 5 : 4,
      tempered: o.templado, width: anchoCristal, height: altoCristal, qty: n * o.cantidad }];
    if (o.numBaldas > 0) {
      const b = baldaSegunPuerta(o.acabadoCristal);
      cristales.push({ use: "BALDA", finish: b ? b.finish : o.acabadoBalda, thickness: b ? b.thickness : o.espesorBalda, tempered: o.templadoBalda,
        width: largoBalda, height: o.fondoBalda, qty: o.numBaldas * o.cantidad });
    }
    const interior = o.altoMueble - 2 * o.espesorCostados;
    const baldas = Array.from({ length: o.numBaldas }, (_, i) => ({ id: `BALDA ${i + 1}`, y: o.espesorCostados + ((i + 1) * interior) / (o.numBaldas + 1) }));

    // Validación
    const acabado = o.acabadoVitrina.toUpperCase();
    if (!LISTAS.mueble.includes(o.mueble)) error("Tipo de mueble desconocido.");
    if (!LISTAS.tipoVitrina.includes(o.tipoVitrina)) error("Tipo de perfil desconocido.");
    if (alto <= 0 || ancho <= 0) error("Las medidas del mueble no son válidas.");
    if (abatible && !p45) error("La puerta abatible solo se hace con el perfil 45 x 20.");
    if (abatible && salice) error("La bisagra Salice Air no vale para puerta abatible.");
    if (p45 && !["CARBON", "CHAMPAN"].includes(acabado)) error("El perfil 45 x 20 solo se hace en champán o carbón.");
    if (!(p45 ? LISTAS.bisagra45 : LISTAS.bisagra20).includes(o.modeloBisagra)) error("Esa bisagra no vale para el perfil elegido.");
    if (o.modeloBisagra === "BluMotion" && acabado.includes("CARB")) error("En carbón la bisagra es BluMotionOnix.");
    if (o.modeloBisagra === "BluMotionOnix" && acabado.includes("CHAMP")) error("En champán la bisagra es BluMotion.");
    if (!salice && numBisagras > 6) error("Máximo 6 bisagras por puerta.");
    for (const p of perfiles) {
      if (p.hinges.some((h, i) => i > 0 && h - p.hinges[i - 1] < 60)) error("Las bisagras quedan demasiado juntas.");
      if (p.handleAt !== null && (p.handleAt < TIRADOR_REBAJE / 2 || p.handleAt + TIRADOR_REBAJE / 2 > p.length)) error("El tirador se sale de la puerta.");
      if (p.kind === "PUERTA" && !p45 && p.length > 5000) error("La puerta es más larga que la barra de perfil (5000 mm).");
      if (p.kind === "CASCO" && p.length > 6000) error("El mueble es más ancho que la barra de perfil (6000 mm).");
      if (p.handleAt !== null) {
        const esquina = p.side === "LEFT" || p.side === "RIGHT" ? 47.6 : 69.6;
        if ([esquina, p.length - esquina].some((x) => Math.abs(x - p.handleAt) < TIRADOR_REBAJE / 2 + 5)) aviso("El tirador pisa la escuadra de la esquina: sepáralo del extremo.");
      }
    }
    if (o.fondoBalda > o.fondoMueble) aviso("La balda es más profunda que el mueble.");

    return { medidas: { altoVitrina: alto, anchoVitrina: ancho, altoCristal, anchoCristal, largoBalda, numBisagras, puertas: n },
      puertas, perfiles, cristales, baldas, avisos };
  }

  /** Colores aproximados para el dibujo (no son colores de carta). */
  function colorPerfil(a) {
    const f = a.toUpperCase();
    return f.includes("CARB") ? "#2b2b2b" : f.includes("CHAMP") ? "#b8a27a" : f.includes("CORTEN") ? "#8a4b2a" : f.includes("DORADO") ? "#c9a646" : "#c9c9c9";
  }
  function colorCristal(a) {
    const f = a.toLowerCase();
    return f.includes("bronce") ? "#9c7a55" : f.includes("gris") || f.includes("fume") ? "#5b6166" : f.includes("negro") ? "#151515"
      : f.includes("plata") || f.includes("reflex") ? "#b9c2c8" : "#cfe3e6";
  }

  // ======================================================================================
  // 2. Lectura de las vitrinas del JSON de proyecto de Coohom
  // ======================================================================================

  const nombre = (n) => n.modelName || n.name || "";
  const params = (n) => {
    const r = {};
    for (const p of n.parameters || []) if (p && p.name != null) r[p.name] = p;
    return r;
  };
  const valor = (n, k) => { const p = params(n)[k]; return p ? String(p.value == null ? "" : p.value).replace(/^"|"$/g, "") : null; };
  const num = (v) => { const x = parseFloat(v); return Number.isFinite(x) ? x : null; };
  const sinTildes = (t) => String(t).normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const norm = (t) => sinTildes(t).toUpperCase().replace(/\s+/g, " ").trim();

  function buscar(n, cond, out = []) {
    if (cond(n)) out.push(n);
    for (const c of n.subModels || []) buscar(c, cond, out);
    return out;
  }

  // Una puerta de vitrina de Coohom: «1.1 Puerta vitrina 20 bat/abat 2.0», con dentro el perfil «VITRINA 20 …»
  const esPuertaVitrina = (n) => /puerta vitrina/i.test(n.modelBrandGoodName || "") || /^puerta vitrina/i.test(nombre(n));
  const esPerfilVitrina = (n) => /^VITRINA\s*\d/i.test(n.modelProductNumber || "") || /^VITRINA\s*\d/i.test(nombre(n)) || /^vitrina\s*\d/i.test(n.modelBrandGoodName || "");
  // puertas de vitrina de un mueble: la más exterior de cada una (en Coohom nuevo el perfil cuelga directamente del mueble)
  function puertasVitrina(n, out = []) {
    for (const c of n.subModels || []) {
      if (c.deleted) continue;
      if (esPuertaVitrina(c) || esPerfilVitrina(c)) out.push(c); else puertasVitrina(c, out);
    }
    return out;
  }

  /** Cristal de Coohom (FLOAT COLOR GRIS, IMPRESO FLUTES…) → texto de la lista del programa de vitrinas. */
  function cristalDeCoohom(texto) {
    const t = norm(texto).replace(/^FLOAT COLOR /, "PARSOL ").replace(/^FLOAT$/, "TRANSPARENTE");
    const lista = LISTAS.cristalPuerta.find((c) => norm(c).replace(/ \d MM$/, "").replace(/ \dMM$/, "") === t);
    if (lista) return { valor: lista, exacto: true };
    const bonito = t.charAt(0) + t.slice(1).toLowerCase();
    return { valor: `${bonito} 4mm`, exacto: false };
  }

  /** Texto del cristal elegido en Coohom: el parámetro «Cristal» del perfil, con el nombre de su opción. */
  function cristalPuerta(perfil) {
    const p = params(perfil).Cristal;
    if (!p) return null;
    const op = (p.optionValues || []).find((o) => String(o.value) === String(p.value));
    return op ? op.name : null;
  }

  function acabadoDe(perfil) {
    const t = norm(perfil.textureName || "");
    if (!t) return { valor: "", exacto: false };
    const lista = LISTAS.acabadoVitrina.find((a) => norm(a) === t || norm(a).startsWith(t + " ") || t.startsWith(norm(a)));
    return lista ? { valor: lista, exacto: true } : { valor: t, exacto: false };
  }

  /** Lado de las bisagras de una puerta: openDirection (0 izquierda, 1 derecha, 2 arriba) o el nombre del perfil. */
  function ladoBisagra(puerta, perfil, mueble, lecturas) {
    const od = valor(puerta, "openDirection"), dp = valor(puerta, "DP") != null ? valor(puerta, "DP") : valor(mueble, "DP");
    if (od === "2" || dp === "3") return "TOP";
    if (od === "0") return "LEFT";
    if (od === "1") return "RIGHT";
    if (/IZQ/i.test(nombre(perfil))) return "LEFT";
    if (/DER|DCH/i.test(nombre(perfil))) return "RIGHT";
    if (dp === "1") return "RIGHT";
    if (dp !== "0") lecturas.push("El JSON no dice a qué lado abre la puerta: se ha puesto a izquierdas.");
    return "LEFT";
  }

  /** Posición a lo largo de un eje horizontal de la pared, según el giro del mueble. */
  function aLoLargo(p, rot) { return p.x * Math.cos(rot) + p.y * Math.sin(rot); }

  /** Tirador de la vitrina: tipo de la lista del programa y distancia (null = 120 o centrado). */
  function leerTirador(puerta, perfil, rot, lecturas) {
    const t = (perfil.subModels || []).find((c) => /tirador/i.test(nombre(c)));
    if (!t) return { tirador: "Sin tirador", distancia: null };
    const P = puerta.absPosition || perfil.absPosition, T = t.absPosition, S = puerta.size || perfil.size;
    const vertical = /vertical/i.test(nombre(t)) || (!/horizontal|superior|inferior/i.test(nombre(t)) && (t.size || {}).z >= (t.size || {}).x);
    if (vertical) {
      const eje = T.z - P.z + 35;           // eje del tirador desde abajo
      const h = S.z;
      if (Math.abs(eje - h / 2) <= 40 || Math.abs(T.z - P.z - h / 2) <= 40) return { tirador: "Lateral centrado", distancia: null };
      return { tirador: "Lateral", distancia: Math.round(eje) };
    }
    const arriba = T.z - P.z > S.z / 2;
    const tipo = arriba ? "Arriba" : "Abajo";
    const desde = aLoLargo(T, rot) - aLoLargo(P, rot) + 35;
    if (Math.abs(desde - S.x / 2) <= 40) return { tirador: `${tipo} centrado`, distancia: null };
    lecturas.push("Tirador horizontal no centrado: revisa la distancia en el programa de vitrinas.");
    return { tirador: tipo, distancia: null };
  }

  /** Lee todas las vitrinas del JSON de proyecto. `referencia` = nombre del pedido. */
  function leerVitrinas(datos, referencia = "") {
    const lista = [];
    for (const m of (datos && datos.paramModel) || []) {
      if (m.deleted) continue;
      const puertas = puertasVitrina(m);
      if (!puertas.length) continue;
      const lecturas = [];        // lo que se ha tenido que suponer al leer el JSON
      const perfiles = puertas.map((p) => buscar(p, esPerfilVitrina)[0] || p);
      const perfil = perfiles[0];
      const rot = (m.absRotation || {}).z || 0;

      // medidas del mueble
      const W = num(valor(m, "W")) || (m.size || {}).x, H = num(valor(m, "H")) || (m.size || {}).z, D = num(valor(m, "D")) || (m.size || {}).y;
      const grueso = (n) => Math.min(...["x", "y"].map((k) => (n.size || {})[k]).filter((x) => x > 0));
      const costado = buscar(m, (n) => /costado/i.test(nombre(n)) && grueso(n) < 30)[0];
      let espesor = costado ? Math.round(grueso(costado)) : 19;
      if (!LISTAS.espesorCostados.includes(espesor)) { lecturas.push(`Costado de ${espesor} mm: el programa solo admite 18, 19 o 20; se ha puesto 19.`); espesor = 19; }

      // perfil y acabado
      const modelo = valor(puertas[0], "MODELO") || perfil.modelProductNumber || nombre(perfil);
      const tipoVitrina = /45/.test(modelo) ? "45 x 20" : "20 x 20";
      const acab = acabadoDe(perfil);
      if (!acab.exacto) lecturas.push(`El acabado del marco «${acab.valor || "sin acabado"}» no está en la lista del programa de vitrinas.`);

      // puertas y apertura
      const lados = puertas.map((p, i) => ladoBisagra(p, perfiles[i], m, lecturas));
      let mueble = puertas.length >= 2 ? "2PV" : lados[0] === "TOP" ? "1PA" : "1PV";
      if (puertas.length > 2) lecturas.push(`El mueble lleva ${puertas.length} puertas de vitrina; el programa hace como mucho 2. Se han tomado las dos primeras.`);
      const mano = mueble === "1PA" ? "Abatible" : mueble === "2PV"
        ? (lados[0] !== lados[1] ? "Una de cada" : lados[0] === "LEFT" ? "Puerta izqda" : "Puerta dcha")
        : lados[0] === "LEFT" ? "Puerta izqda" : "Puerta dcha";

      // bisagra
      const bisJSON = valor(m, "BISAGRA") || valor(puertas[0], "BISAGRA") || "";
      const carbon = acab.valor.includes("CARB");
      let modeloBisagra;
      if (tipoVitrina === "45 x 20") modeloBisagra = mueble === "1PA" ? "Abatible" : "Cazoleta";
      else if (/AIR/i.test(bisJSON)) modeloBisagra = /PUSH/i.test(bisJSON) ? "Salice Air Push" : "Salice Air";
      else {
        modeloBisagra = carbon ? "BluMotionOnix" : "BluMotion";
        if (!bisJSON) lecturas.push(`El JSON no indica la bisagra: se ha puesto ${modeloBisagra}.`);
        else if (!/^BV/i.test(bisJSON)) lecturas.push(`La bisagra del JSON (${bisJSON || "sin indicar"}) no es de vitrina: se ha puesto ${modeloBisagra}.`);
      }

      // tirador (el de la primera puerta que lo lleve)
      let tir = { tirador: "Sin tirador", distancia: null };
      for (let i = 0; i < puertas.length && tir.tirador === "Sin tirador"; i++) tir = leerTirador(puertas[i], perfiles[i], rot, lecturas);

      // cristal de la puerta
      const crisTxt = cristalPuerta(perfil);
      let acabadoCristal = "Transparente 4mm";
      if (crisTxt) {
        const c = cristalDeCoohom(crisTxt);
        acabadoCristal = c.valor;
        if (!c.exacto) lecturas.push(`El cristal «${crisTxt}» no está en la lista del programa de vitrinas.`);
      } else lecturas.push("No se ha encontrado el cristal de la puerta: se ha puesto Transparente 4mm.");

      // baldas de cristal
      const conCristal = valor(m, "BCRIS") === "1";
      // la balda de cristal sale anidada (BALDA > Balda): se cuenta solo la de más dentro
      const esBaldaCristal = (n) => /^balda$/i.test(nombre(n)) && /cristal/i.test(n.textureName || "");
      const baldasCristal = conCristal ? buscar(m, esBaldaCristal).filter((n) => !(n.subModels || []).some((c) => buscar(c, esBaldaCristal).length)) : [];
      const b0 = baldasCristal[0];
      const espesorBalda = b0 ? Math.round(b0.size.z) : 8;
      const fondoBalda = b0 ? Math.round(b0.size.y) : 290;

      let orden = Object.assign(ordenInicial(), {
        tienda: "", referencia, fechaSalida: "", observaciones: `Coohom: ${nombre(m)}`,
        vitrina: lista.length + 1, mueble, cantidad: 1,
        altoMueble: Math.round(H), anchoMueble: Math.round(W), fondoMueble: Math.round(D), espesorCostados: espesor,
        tipoVitrina, acabadoVitrina: acab.valor || "CARBON", mano, tirador: tir.tirador, distanciaTirador: tir.distancia,
        modeloBisagra, modoBisagra: "", numBisagras: null, acabadoCristal, templado: true,
        numBaldas: baldasCristal.length, acabadoBalda: "Transparente", espesorBalda: LISTAS.espesorBalda.includes(espesorBalda) ? espesorBalda : 8,
        templadoBalda: true, fondoBalda,
      });
      if (baldasCristal.length && !baldaSegunPuerta(acabadoCristal)) lecturas.push("El cristal de las baldas no viene en el JSON: se ha puesto Transparente.");
      const antes = Object.assign({}, orden);
      orden = cambiar(orden, {});
      for (const k of ["mueble", "mano", "acabadoVitrina", "modeloBisagra"]) if (antes[k] !== orden[k]) lecturas.push(`${k}: «${antes[k]}» no es compatible y se ha cambiado a «${orden[k]}».`);

      // comparar con lo dibujado en Coohom
      const r = calcularVitrina(orden);
      const pz = puertas[0].size || {};
      if (pz.z && Math.abs(pz.z - r.medidas.altoVitrina) > 1) lecturas.push(`En Coohom la puerta mide ${pz.z} de alto; el programa calcula ${r.medidas.altoVitrina}.`);
      if (pz.x && Math.abs(pz.x - r.medidas.anchoVitrina) > 1) lecturas.push(`En Coohom la puerta mide ${pz.x} de ancho; el programa calcula ${r.medidas.anchoVitrina}.`);
      if (b0 && Math.abs(b0.size.x - r.medidas.largoBalda) > 1) lecturas.push(`En Coohom la balda de cristal mide ${Math.round(b0.size.x)} de largo; el programa calcula ${r.medidas.largoBalda}.`);

      lista.push({
        nombre: nombre(m), alSuelo: Math.round((m.absPosition || {}).z || 0),
        posicion: m.absPosition || { x: 0, y: 0, z: 0 }, rot, roomId: m.roomId,
        refCoohom: valor(m, "REF") || "", orden, resultado: r, lecturas,
      });
    }
    // de izquierda a derecha y de abajo arriba, para numerarlas siempre igual
    lista.sort((a, b) => (a.roomId || 0) - (b.roomId || 0) || a.posicion.x - b.posicion.x || a.posicion.y - b.posicion.y || a.alSuelo - b.alSuelo);
    lista.forEach((v, i) => { v.orden.vitrina = i + 1; v.id = `V${i + 1}`; });
    return lista;
  }

  /** Contenido del archivo .vitrina.json de una vitrina (el objeto Order entero, sin cambiar nombres ni valores). */
  const archivoVitrina = (orden) => JSON.stringify(orden, null, 2);

  const api = {
    LISTAS, es45, opciones, cambiar, ordenInicial, bisagrasPorAlto, posicionesBisagra, baldaSegunPuerta, calcularVitrina,
    colorPerfil, colorCristal, leerVitrinas, archivoVitrina, cristalDeCoohom,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  global.PedidoFrentes = Object.assign(global.PedidoFrentes || {}, { Vitrinas: api });
})(typeof window !== "undefined" ? window : globalThis);
