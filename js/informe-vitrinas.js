/*
 * Pedido frentes · informe de vitrinas: una pestaña con todas las vitrinas del JSON.
 * Para cada una: dibujo de frente, datos del pedido, cristales, perfiles del marco (a inglete), herrajes y avisos.
 * El cálculo es el del programa de vitrinas (js/vitrinas.js).
 */
(function (global) {
  "use strict";
  const PF = global.PedidoFrentes || {};
  const V = () => (global.PedidoFrentes || PF).Vitrinas;
  const esc = (t) => String(t == null ? "" : t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#x27;" }[c]));
  const fmt = (v) => {
    const r = Math.round(v * 10) / 10;
    const [e, d] = String(Math.abs(r)).split(".");
    return (r < 0 ? "-" : "") + e.replace(/\B(?=(\d{3})+(?!\d))/g, ".") + (d ? "," + d : "");
  };
  const mm = (v) => fmt(v);

  const NOMBRE_MUEBLE = { "1PV": "1 puerta", "2PV": "2 puertas", "1PA": "1 puerta abatible" };
  const LADO = { LEFT: "izquierda", RIGHT: "derecha", TOP: "arriba", BOTTOM: "abajo" };
  const PIEZA = { VI: "Vertical izquierdo", VD: "Vertical derecho", HS: "Horizontal superior", HI: "Horizontal inferior" };

  /** Dibujo de frente de la vitrina, con las puertas, las bisagras, el tirador y las baldas. */
  function dibujo(v) {
    const o = v.orden, r = v.resultado;
    const W = o.anchoMueble, H = o.altoMueble;
    const maxW = 250, maxH = 250;
    const k = Math.min(maxW / W, maxH / H);
    const m = { l: 38, r: 10, t: 10, b: 30 };
    const sw = W * k + m.l + m.r, sh = H * k + m.t + m.b;
    const X = (x) => m.l + x * k, Y = (y) => m.t + (H - y) * k;
    const marco = Math.max(2, 20 * k);
    const cPerfil = V().colorPerfil(o.acabadoVitrina), cCristal = V().colorCristal(o.acabadoCristal);
    const s = [];
    s.push(`<svg viewBox="0 0 ${sw.toFixed(1)} ${sh.toFixed(1)}" width="${sw.toFixed(0)}" height="${sh.toFixed(0)}" xmlns="http://www.w3.org/2000/svg" font-family="Lato, sans-serif">`);
    // mueble
    s.push(`<rect x="${X(0)}" y="${Y(H)}" width="${W * k}" height="${H * k}" fill="#f4f1ea" stroke="#b9b5aa" stroke-width="1"/>`);
    // baldas (detrás del cristal)
    for (const b of r.baldas) s.push(`<line x1="${X(o.espesorCostados)}" x2="${X(W - o.espesorCostados)}" y1="${Y(b.y)}" y2="${Y(b.y)}" stroke="#7a8a90" stroke-width="1" stroke-dasharray="3 2"/>`);
    for (const d of r.puertas) {
      const x = X(d.x), y = Y(d.y + d.height), w = d.width * k, h = d.height * k;
      s.push(`<rect x="${x + marco / 2}" y="${y + marco / 2}" width="${w - marco}" height="${h - marco}" fill="${cCristal}" fill-opacity=".35" stroke="${cPerfil}" stroke-width="${marco}"/>`);
      // bisagras
      const perfil = r.perfiles.find((p) => p.doorId === d.id && p.side === d.hingeSide);
      for (const at of perfil ? perfil.hinges : []) {
        let bx, by, bw = 4, bh = 10;
        if (d.hingeSide === "LEFT") { bx = x - 2; by = Y(d.y + at) - bh / 2; }
        else if (d.hingeSide === "RIGHT") { bx = x + w - 2; by = Y(d.y + at) - bh / 2; }
        else { bw = 10; bh = 4; bx = X(d.x + at) - bw / 2; by = y - 2; }
        s.push(`<rect x="${bx.toFixed(1)}" y="${by.toFixed(1)}" width="${bw}" height="${bh}" rx="1" fill="#8d8d8d" stroke="#5e5e5e" stroke-width=".6"/>`);
      }
      // tirador (70 mm)
      if (d.handle) {
        const largo = Math.max(6, 70 * k), at = d.handle.at;
        const t = d.handle.side;
        let x1, y1, x2, y2;
        if (t === "LEFT" || t === "RIGHT") { const cx = t === "LEFT" ? x + marco / 2 : x + w - marco / 2; x1 = x2 = cx; y1 = Y(d.y + at) - largo / 2; y2 = y1 + largo; }
        else { const cy = t === "TOP" ? y + marco / 2 : y + h - marco / 2; y1 = y2 = cy; x1 = X(d.x + at) - largo / 2; x2 = x1 + largo; }
        s.push(`<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="#c0392b" stroke-width="3" stroke-linecap="round"/>`);
      }
      s.push(`<text x="${(x + w / 2).toFixed(1)}" y="${(y + h / 2 + 4).toFixed(1)}" font-size="11" font-weight="700" text-anchor="middle" fill="#353535">${d.id}</text>`);
    }
    // cotas del mueble
    const yc = Y(0) + 16, xc = X(0) - 16;
    s.push(`<g stroke="#6b6a66" stroke-width=".8" fill="none"><line x1="${X(0)}" x2="${X(W)}" y1="${yc}" y2="${yc}"/><line x1="${X(0)}" x2="${X(0)}" y1="${yc - 4}" y2="${yc + 4}"/><line x1="${X(W)}" x2="${X(W)}" y1="${yc - 4}" y2="${yc + 4}"/>`
      + `<line x1="${xc}" x2="${xc}" y1="${Y(0)}" y2="${Y(H)}"/><line x1="${xc - 4}" x2="${xc + 4}" y1="${Y(0)}" y2="${Y(0)}"/><line x1="${xc - 4}" x2="${xc + 4}" y1="${Y(H)}" y2="${Y(H)}"/></g>`);
    s.push(`<text x="${(X(W / 2)).toFixed(1)}" y="${yc + 12}" font-size="10" text-anchor="middle" fill="#353535">${mm(W)}</text>`);
    s.push(`<text x="${xc - 4}" y="${(Y(H / 2)).toFixed(1)}" font-size="10" text-anchor="middle" fill="#353535" transform="rotate(-90 ${xc - 4} ${(Y(H / 2)).toFixed(1)})">${mm(H)}</text>`);
    s.push("</svg>");
    return s.join("");
  }

  function textoTirador(o) {
    if (o.tirador === "Sin tirador") return "Sin tirador";
    const centrado = o.tirador.includes("centrado");
    return `${o.tirador.replace(" centrado", "")}${centrado ? ", centrado" : `, eje a ${mm(o.distanciaTirador != null ? o.distanciaTirador : 120)} del extremo`}`;
  }

  function bloque(v) {
    const o = v.orden, r = v.resultado, med = r.medidas;
    const fila = (celdas) => `<tr>${celdas}</tr>`;
    const td = (t, cls = "") => `<td${cls ? ` class="${cls}"` : ""}>${t}</td>`;

    // datos del pedido (lo que va al programa de vitrinas)
    const datos = [
      ["Mueble", `${NOMBRE_MUEBLE[o.mueble] || o.mueble} · ${mm(o.altoMueble)} × ${mm(o.anchoMueble)} × ${mm(o.fondoMueble)} (alto × ancho × fondo)`],
      ["Costados", `${o.espesorCostados} mm`],
      ["Perfil", `${o.tipoVitrina} · ${o.acabadoVitrina}`],
      ["Apertura", o.mano],
      ["Bisagra", `${o.modeloBisagra}${o.modoBisagra ? " " + o.modoBisagra : ""} · ${med.numBisagras} por puerta`],
      ["Tirador", textoTirador(o)],
      ["Cristal puerta", `${o.acabadoCristal}${o.templado ? " · templado" : ""}`],
      ["Baldas de cristal", o.numBaldas ? `${o.numBaldas} · ${r.cristales[1].finish} ${r.cristales[1].thickness} mm${o.templadoBalda ? " · templado" : ""}` : "No lleva"],
    ];

    // piezas: una fila por pieza, como en el pedido de frentes
    const filas = [];
    for (const d of r.puertas) {
      const pf = r.perfiles.filter((p) => p.doorId === d.id && p.kind === "PUERTA");
      const bis = pf.find((p) => p.hinges.length);
      const detalle = `Bisagras a la ${LADO[d.hingeSide]}${bis ? ` (${bis.hinges.map(mm).join(" / ")})` : ""}` + (d.handle ? ` · tirador ${LADO[d.handle.side]} a ${mm(d.handle.at)}` : "");
      filas.push(fila(td("1", "n cant") + td(mm(d.height), "n") + td(mm(d.width), "n") + td("—", "n") + td(`Puerta vitrina ${d.id}`, "desc") + td(esc(detalle), "det")));
    }
    for (const c of r.cristales) for (let i = 0; i < c.qty; i++)
      filas.push(fila(td("1", "n cant") + td(mm(c.use === "PUERTA" ? c.height : c.height), "n") + td(mm(c.width), "n") + td(mm(c.thickness), "n")
        + td(c.use === "PUERTA" ? "Cristal puerta" : "Balda de cristal", "desc") + td(esc(`${c.finish}${c.tempered ? " · templado" : ""}${c.use === "BALDA" ? " · alto = fondo de la balda" : ""}`), "det")));

    const perfiles = [];
    for (const p of r.perfiles) {
      if (p.kind === "TIRADOR") continue;
      const cod = p.id.split("-")[1] || p.id;
      const det = [];
      if (p.hinges.length) det.push(`bisagras a ${p.hinges.map(mm).join(" / ")}`);
      if (p.handleAt !== null) det.push(`tirador con eje a ${mm(p.handleAt)}`);
      const pieza = p.kind === "CASCO" ? (p.side === "TOP" ? "Perfil casco superior" : "Perfil casco inferior") : `${p.doorId} · ${PIEZA[cod] || cod}`;
      perfiles.push(fila(td("1", "n cant") + td(mm(p.length), "n") + td(esc(pieza), "desc") + td(p.kind === "CASCO" ? "Recto" : "45° / 45°") + td(esc(det.join(" · ") || "—"), "det")));
    }
    const tiradores = r.perfiles.filter((p) => p.kind === "TIRADOR").length;

    const avisos = [
      ...r.avisos.map((a) => `<li class="${a.severity === "ERROR" ? "err" : "av"}"><b>${a.severity === "ERROR" ? "Error" : "Aviso"}:</b> ${esc(a.message)}</li>`),
      ...v.lecturas.map((t) => `<li class="lec"><b>Revisar:</b> ${esc(t)}</li>`),
    ];

    return `<div class="vit" data-vitrina="${esc(v.id)}">
<h2>${esc(v.id)} · ${esc(v.nombre)} <small>${v.refCoohom ? esc(v.refCoohom) + " · " : ""}a ${mm(v.alSuelo)} mm del suelo</small></h2>
<div class="vit-cuerpo"><div class="vit-dib">${dibujo(v)}</div>
<table class="vit-datos"><tbody>${datos.map(([a, b]) => `<tr><th>${a}</th><td>${esc(b)}</td></tr>`).join("")}</tbody></table></div>
${avisos.length ? `<ul class="vit-avisos">${avisos.join("")}</ul>` : ""}
<h3>Puertas y cristales</h3>
<div class="scroll"><table class="vit-tabla"><thead><tr><th class="n">Cant.</th><th class="n">Alto</th><th class="n">Ancho</th><th class="n">Grosor</th><th>Descripción</th><th>Detalle</th></tr></thead>
<tbody>${filas.join("")}</tbody></table></div>
<h3>Perfiles del marco</h3>
<div class="scroll"><table class="vit-tabla"><thead><tr><th class="n">Cant.</th><th class="n">Largo</th><th>Pieza</th><th>Corte</th><th>Detalle</th></tr></thead>
<tbody>${perfiles.join("")}</tbody></table></div>
<p class="nota">Herrajes: ${med.numBisagras * med.puertas} bisagras ${esc(o.modeloBisagra)}${tiradores ? ` · ${tiradores} tirador${tiradores > 1 ? "es" : ""} de pestaña (70 mm)` : ""}. Perfil ${esc(o.tipoVitrina)} en ${esc(o.acabadoVitrina)}.</p>
</div>`;
  }

  /** Informe de todas las vitrinas del pedido. */
  function informeVitrinas(D, lista, opciones = {}) {
    const fecha = opciones.fecha || (PF.fechaHoy ? PF.fechaHoy() : "");
    const logo = opciones.logo || "img/logo-sola.png";
    const errores = lista.filter((v) => v.resultado.avisos.some((a) => a.severity === "ERROR")).length;
    return `<section class="informe informe-vitrinas" data-acabado="Vitrinas">
<header class="cab-informe"><img alt="SOLA" src="${logo}">
<h1>Pedido vitrinas <small>· ${lista.length} vitrina${lista.length === 1 ? "" : "s"}</small></h1>
<div class="meta"><span><b>Pedido:</b> ${esc(D.order)}</span><span><b>Fecha:</b> ${esc(fecha)}</span>
<span><b>Vitrinas:</b> ${lista.map((v) => esc(v.id)).join(", ")}</span>${errores ? `<span><b>Con errores:</b> ${errores}</span>` : ""}</div></header>
${lista.map(bloque).join("\n")}
<p class="nota">Medidas en mm. Cálculo del programa de vitrinas de SOLA: puerta = mueble − 3 (con 2 puertas, (ancho − 6) / 2), cristal = puerta − 7, balda = ancho − 2 × costado − 8, bisagras a 78,5 de cada extremo. «Revisar» indica algo que se ha tenido que suponer al leer el JSON de Coohom.</p>
</section>`;
  }

  const ESTILO_VITRINAS = `
.informe .vit{margin-top:26px;padding-top:4px;border-top:3px double var(--rule2)}
.informe .vit h2{margin:14px 0 10px}
.informe .vit h2 small{font:400 13px Lato,sans-serif;color:var(--dim);margin-left:6px}
.informe .vit h3{font:700 10.5px Lato,sans-serif;text-transform:uppercase;letter-spacing:.06em;color:var(--dim);margin:16px 0 4px}
.informe .vit-cuerpo{display:flex;gap:22px;align-items:flex-start;flex-wrap:wrap}
.informe .vit-dib{border:1px solid var(--rule);border-radius:4px;padding:8px;background:#fff}
.informe .vit-dib svg{display:block;max-width:100%;height:auto}
.informe .vit-datos{flex:1;min-width:260px;width:auto}
.informe .vit-datos th{text-transform:none;letter-spacing:0;font-size:12px;color:var(--dim);font-weight:700;border-bottom:1px solid var(--rule);padding:5px 10px 5px 0;width:1%;white-space:nowrap}
.informe .vit-datos td{font-size:12.5px}
.informe .vit-tabla td.det{color:var(--dim);font-size:12px}
.informe .vit-avisos{list-style:none;margin:12px 0 0;padding:0;font-size:12.5px}
.informe .vit-avisos li{padding:5px 10px;border-radius:3px;margin-top:4px}
.informe .vit-avisos .err{background:#fbe9e7;color:#8f2d1f}
.informe .vit-avisos .av{background:#fff4dc;color:#7a5000}
.informe .vit-avisos .lec{background:#eef3f5;color:#30505e}
@media print{.informe .vit{break-inside:avoid-page}.informe .vit-cuerpo{break-inside:avoid}}`;

  const api = { informeVitrinas, ESTILO_VITRINAS, dibujoVitrina: dibujo };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  global.PedidoFrentes = Object.assign(global.PedidoFrentes || {}, api);
})(typeof window !== "undefined" ? window : globalThis);
