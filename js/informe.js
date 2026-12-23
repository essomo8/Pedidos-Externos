/*
 * Pedido frentes · dibujo del informe (croquis, tabla y dibujos de continuación) en SVG/HTML.
 * Un informe por acabado. No depende de ninguna librería.
 */
(function (global) {
  "use strict";
  const PF = global.PedidoFrentes || (typeof require !== "undefined" ? require("./calculo.js") : {});

  const C = { // relleno, línea/texto
    gray: ["#EFEFEF", "#5E5E5E"], teal: ["#E1F5EE", "#0F6E56"], purple: ["#EEEDFE", "#534AB7"],
    coral: ["#FAECE7", "#993C1D"], blue: ["#E6F1FB", "#185FA5"], pink: ["#FBEAF0", "#993556"],
    amber: ["#FAEEDA", "#854F0B"], green: ["#EAF3DE", "#3B6D11"], red: ["#FCEBEB", "#A32D2D"],
  };
  const INK = "#353535", DIM = "#8a877f";
  const FILA = 30; // alto mínimo de fila en px
  const LETRAS = "ABCDEFGJKMNPQRSTUVWXYZ";

  const esc = (t) => String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#x27;");
  const f1 = (n) => n.toFixed(1);
  function fmt(n) {
    n = Math.round(n * 10) / 10;
    const [ent, dec] = Math.abs(n).toFixed(Number.isInteger(n) ? 0 : 1).split(".");
    return (n < 0 ? "-" : "") + ent.replace(/\B(?=(\d{3})+(?!\d))/g, ".") + (dec ? "," + dec : "");
  }
  const tx = (x, y, t, an = "middle", sz = 11, wt = 400, col = INK) =>
    `<text x="${f1(x)}" y="${f1(y)}" text-anchor="${an}" dominant-baseline="central" style="fill:${col};font:${wt} ${sz}px Lato,sans-serif">${esc(t)}</text>`;
  const ln = (a, b, c, d, w = 0.6, col = DIM) =>
    `<line x1="${f1(a)}" y1="${f1(b)}" x2="${f1(c)}" y2="${f1(d)}" style="stroke:${col}" stroke-width="${w}"/>`;

  // líneas onduladas de veta; `hueco` deja libre la zona de la etiqueta
  function veta(x, y, w, h, col, vertical = true, paso = 5, amp = 1.2, op = 0.55, hueco = null) {
    const s = [];
    const linea = (pts) => s.push(`<path d="${pts}" fill="none" style="stroke:${col}" stroke-width="0.7" opacity="${op}"/>`);
    if (vertical) {
      for (let g = x + paso * 0.7; g < x + w - 1.2; g += paso) {
        let tramos = [[y, y + h]];
        if (hueco && hueco[0] <= g && g <= hueco[1]) tramos = [[y, hueco[2]], [hueco[3], y + h]];
        for (const [a, b] of tramos) {
          if (b - a < 3) continue;
          const n = Math.max(2, Math.round((b - a) / 12));
          let d = `M${f1(g)} ${f1(a)}`;
          for (let k = 1; k <= n; k++) { const yy = a + (b - a) * k / n; d += ` L${f1(g + Math.sin((yy + g * 5) / 17) * amp)} ${f1(yy)}`; }
          linea(d);
        }
      }
    } else {
      for (let g = y + paso * 0.7; g < y + h - 1.2; g += paso) {
        let tramos = [[x, x + w]];
        if (hueco && hueco[2] <= g && g <= hueco[3]) tramos = [[x, hueco[0]], [hueco[1], x + w]];
        for (const [a, b] of tramos) {
          if (b - a < 3) continue;
          const n = Math.max(2, Math.round((b - a) / 12));
          let d = `M${f1(a)} ${f1(g)}`;
          for (let k = 1; k <= n; k++) { const xx = a + (b - a) * k / n; d += ` L${f1(xx)} ${f1(g + Math.sin((xx + g * 5) / 17) * amp)}`; }
          linea(d);
        }
      }
    }
    return s.join("");
  }
  const cotaH = (x0, x1, y, t, e = 3) => ln(x0, y, x1, y) + ln(x0, y - e, x0, y + e) + ln(x1, y - e, x1, y + e) + tx((x0 + x1) / 2, y + 9, t, "middle", 9);
  const cotaV = (x, y0, y1, t, lado = "izq", e = 3) => ln(x, y0, x, y1) + ln(x - e, y0, x + e, y0) + ln(x - e, y1, x + e, y1)
    + tx(lado === "izq" ? x - 4 : x + 4, (y0 + y1) / 2, t, lado === "izq" ? "end" : "start", 9);
  const max = (a) => Math.max(...a), min = (a) => Math.min(...a);

  // ---------- croquis: alzado con los frentes de un solo acabado ----------
  function croquis(D, acabado) {
    let piezas = [];
    for (const g of D.groups) for (const p of g.pieces) if (p.tex === acabado) piezas.push(Object.assign({}, p, { g }));
    const dentro = (w, u) => w.u0 - 1 <= u && u <= w.u1 + 1;
    let paredes = D.walls.filter((w) => piezas.some((p) => dentro(w, p.u0))).map((w) => {
      const ps = piezas.filter((p) => dentro(w, p.u0));
      return Object.assign({}, w, { u0: min(ps.map((p) => p.u0)), u1: max(ps.map((p) => p.u1)), _a: w.u0, _b: w.u1 });
    });
    const desplaza = {}; let cur = 0; // cada pared se recorta a sus piezas y se juntan
    for (const w of paredes) { desplaza[w.n] = cur - w.u0; cur += (w.u1 - w.u0) + 260; }
    for (const p of piezas) {
      const w = paredes.find((w) => w._a - 1 <= p.u0 && p.u0 <= w._b + 1);
      p.u0 += desplaza[w.n]; p.u1 += desplaza[w.n];
    }
    paredes = paredes.map((w) => Object.assign({}, w, { u0: w.u0 + desplaza[w.n], u1: w.u1 + desplaza[w.n] }));
    const umin = min(piezas.map((p) => p.u0));
    for (const p of piezas) { p.u0 -= umin; p.u1 -= umin; }
    paredes = paredes.map((w) => Object.assign({}, w, { u0: Math.max(0, w.u0 - umin), u1: w.u1 - umin }));
    const umax = max(piezas.map((p) => p.u1));
    const zmin = min(piezas.map((p) => p.z0)), zmax = max(piezas.map((p) => p.z1));
    const izq = 52, der = 52, top = 40;
    const S = Math.min((680 - izq - der) / umax, 0.16);
    const X = (u) => izq + u * S;
    const Yb = top + 24 + (zmax - zmin) * S;
    const Y = (z) => Yb - (z - zmin) * S;
    const s = [];
    if (D.walls.length > 1) {
      for (const w of paredes) s.push(tx((X(w.u0) + X(w.u1)) / 2, 12, `Pared ${w.n}`, "middle", 11, 700, DIM));
      for (let i = 0; i < paredes.length - 1; i++) {
        const xm = (X(paredes[i].u1) + X(paredes[i + 1].u0)) / 2;
        s.push(`<line x1="${f1(xm)}" y1="${top - 8}" x2="${f1(xm)}" y2="${f1(Yb + 4)}" style="stroke:${DIM}" stroke-width="0.8" stroke-dasharray="4 3"/>`
          + tx(xm, Yb + 34, "Rincón", "middle", 9, 400, DIM));
      }
    }
    const vertical = D.veta !== "H";
    const etiquetas = [], ocupadas = [];
    for (const p of piezas) {
      const [f, c] = C[p.k];
      let x = X(p.u0) + 0.4, w = p.w * S - 0.8;
      const y = Y(p.z1) + 0.4, h = p.h * S - 0.8;
      const cx = x + w / 2, cy = y + h / 2;
      const sz = Math.min(w, h) < 26 ? 9 : 11;
      if (w < 3) { x = x + w / 2 - 1.5; w = 3; } // costado de canto: una tira
      s.push(`<rect x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}" rx="1" style="fill:${f};stroke:${c}" stroke-width="0.8"/>`);
      if (p.madera) s.push(veta(x, y, w, h, c, vertical, 3.2, 0.8, 0.6, [cx - 9, cx + 9, cy - 6, cy + 6]));
      if (w > 9 && h >= 7) etiquetas.push(tx(cx, cy, p.id, "middle", Math.min(sz, Math.max(7, h - 1)), 700, c));
      else if (h < 7) etiquetas.push(tx(x - 4, cy, p.id, "end", 9, 700, c));
      else {
        let ly = y - 7;
        while (ocupadas.some(([ox, oy]) => Math.abs(cx - ox) < 14 && Math.abs(ly - oy) < 10)) ly -= 10;
        ocupadas.push([cx, ly]);
        etiquetas.push(tx(cx, ly, p.id, "middle", 9, 700, c));
      }
    }
    s.push(...etiquetas);
    // cotas de ancho por columna: abajo los bajos, arriba los colgados (no encima de un apoyado)
    const cols = new Map();
    for (const p of piezas) { const k = p.g.letter + "|" + p.upper; if (!cols.has(k)) cols.set(k, []); cols.get(k).push(p); }
    const hechas = [];
    for (const [k, ps] of cols) {
      const [L, upS] = k.split("|"); const up = upS === "true";
      if (up && (cols.get(L + "|false") || []).some((q) => !q.upper)) continue;
      const a0 = min(ps.map((q) => q.u0)), b0 = max(ps.map((q) => q.u1));
      if (hechas.some(([ha, hb, u]) => u === up && Math.min(b0, hb) - Math.max(a0, ha) > 0.5 * (b0 - a0))) continue;
      hechas.push([a0, b0, up]);
      if (ps.every((q) => q.costado && q.w < q.ancho)) continue; // costado de canto: sin cota de ancho
      const a = X(a0), b = X(b0);
      if (up) {
        const yy = Y(max(ps.map((q) => q.z1))) - 8;
        s.push(ln(a, yy, b, yy) + ln(a, yy - 3, a, yy + 3) + ln(b, yy - 3, b, yy + 3) + tx((a + b) / 2, yy - 7, fmt(ps[0].w), "middle", 9));
      } else s.push(cotaH(a, b, Yb + 9, fmt(ps[0].w)));
    }
    const bajos = piezas.filter((p) => !p.upper);
    const bases = bajos.filter((p) => p.z1 <= 1200).length ? bajos.filter((p) => p.z1 <= 1200) : bajos;
    const ups = piezas.filter((p) => p.upper);
    if (bases.length) {
      const z0 = min(bases.map((p) => p.z0)), z1 = max(bases.map((p) => p.z1));
      s.push(cotaV(izq - 10, Y(z1), Y(z0), fmt(z1 - z0)), cotaV(X(umax) + 10, Y(z1), Y(z0), fmt(z1 - z0), "der"));
    }
    if (ups.length) {
      const z0 = min(ups.map((p) => p.z0)), z1 = max(ups.map((p) => p.z1));
      s.push(cotaV(X(umax) + 10, Y(z1), Y(z0), fmt(z1 - z0), "der"));
    }
    return `<svg viewBox="0 0 680 ${(Yb + 44).toFixed(0)}" role="img" aria-label="Croquis de frentes">${s.join("")}</svg>`;
  }

  // ---------- mueble con continuación, dibujado de pie en el hueco de sus filas ----------
  function dibujo(t, vertical, altoPx) {
    const ps = t.pieces, [f, c] = C[t.k];
    const u0 = min(ps.map((p) => p.u0)), u1 = max(ps.map((p) => p.u1));
    const z0 = min(ps.map((p) => p.z0)), z1 = max(ps.map((p) => p.z1));
    const S = Math.min(0.16, (altoPx - 26) / (z1 - z0), 110 / (u1 - u0));
    const W = (u1 - u0) * S, H = (z1 - z0) * S, ox = 46, oy = 6;
    const s = [`<rect x="${f1(ox - 2)}" y="${f1(oy - 2)}" width="${f1(W + 4)}" height="${f1(H + 4)}" rx="2" style="fill:none;stroke:${DIM}" stroke-width="0.6" stroke-dasharray="3 2"/>`];
    for (const p of ps) {
      const x = ox + (p.u0 - u0) * S, y = oy + (z1 - p.z1) * S, w = p.w * S - 0.6, h = p.h * S - 0.6;
      const cx = x + w / 2, cy = y + h / 2;
      s.push(`<rect x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}" rx="1" style="fill:${f};stroke:${c}" stroke-width="0.9"/>`);
      s.push(veta(x, y, w, h, c, vertical, 3.4, 0.9, 0.6, [cx - 10, cx + 10, cy - 6, cy + 6]));
      if (h > 10) s.push(tx(cx, cy, p.id, "middle", h < 18 ? 9 : 10, 700, c));
      s.push(cotaV(ox - 8, y, y + h, fmt(p.h)));
    }
    s.push(cotaH(ox, ox + W, oy + H + 8, fmt(ps[0].w)));
    return `<svg width="${(ox + W + 8).toFixed(0)}" height="${(oy + H + 24).toFixed(0)}" viewBox="0 0 ${f1(ox + W + 8)} ${f1(oy + H + 24)}" role="img" aria-label="Mueble ${esc(t.letter)}">${s.join("")}</svg>`;
  }

  // ---------- tabla ----------
  function ordenPos(id) {
    const letras = id.replace(/[^A-Z]/g, ""), num = parseInt(id.replace(/\D/g, "") || "0", 10);
    return [letras.length, ...[...letras].map((ch) => LETRAS.indexOf(ch)), num];
  }
  const compara = (a, b) => { for (let i = 0; i < Math.max(a.length, b.length); i++) { const d = (a[i] ?? -1) - (b[i] ?? -1); if (d) return d; } return 0; };

  function tabla(D, acabado, conDibujo) {
    const vertical = D.veta !== "H";
    const out = [];
    const gs = D.groups.map((g) => Object.assign({}, g, {
      tramos: g.tramos.map((t) => Object.assign({}, t, { pieces: t.pieces.filter((p) => p.tex === acabado) })).filter((t) => t.pieces.length),
    })).filter((g) => g.tramos.length);
    // sin continuación: una fila por pieza, por posición
    const sueltas = gs.flatMap((g) => g.tramos.filter((t) => !t.cont).flatMap((t) => t.pieces))
      .sort((a, b) => compara(ordenPos(a.id), ordenPos(b.id)));
    if (sueltas.length) {
      out.push('<tbody class="sueltas">' + sueltas.map((p) =>
        `<tr><td class="n cant">1</td><td class="n">${fmt(p.h)}</td><td class="n">${fmt(p.ancho)}</td><td class="n">${fmt(p.t)}</td>`
        + `<td>${esc(p.name)}</td><td class="pos">${esc(p.id)}</td><td class="ref">${esc(p.ref || "—")}</td>`
        + (conDibujo ? '<td class="dib"></td>' : "") + "</tr>").join("") + "</tbody>");
    }
    // con continuación: una fila por frente y el mueble dibujado en el hueco de sus filas
    for (const g of gs) for (const t0 of g.tramos) {
      if (!t0.cont) continue;
      const t = Object.assign({}, t0, { letter: g.letter }), ps = t.pieces;
      const span = max(ps.map((p) => p.z1)) - min(ps.map((p) => p.z0));
      const alto = Math.max(FILA * ps.length, 110, Math.min(250, span * 0.1));
      const [f, c] = C[t.k];
      out.push('<tbody class="grp">' + ps.map((p, j) =>
        `<tr style="height:${(alto / ps.length).toFixed(0)}px"><td class="n cant">1</td><td class="n">${fmt(p.h)}</td>`
        + `<td class="n">${fmt(p.ancho)}</td><td class="n">${fmt(p.t)}</td><td>${esc(p.name)}</td>`
        + `<td class="pos"><span class="chip" style="background:${f};color:${c};border-color:${c}">${esc(p.id)}</span></td>`
        + `<td class="ref">${esc(p.ref || "—")}</td>`
        + (j === 0 ? `<td class="dib" rowspan="${ps.length}">${dibujo(t, vertical, alto)}</td>` : "") + "</tr>").join("") + "</tbody>");
    }
    return out.join("");
  }

  function fechaHoy(f = new Date()) {
    return String(f.getDate()).padStart(2, "0") + "/" + String(f.getMonth() + 1).padStart(2, "0") + "/" + f.getFullYear();
  }

  // Un informe independiente para un acabado
  function informe(D, acabado, opciones = {}) {
    const fecha = opciones.fecha || fechaHoy();
    const logo = opciones.logo || (PF.LOGO ? "data:image/png;base64," + PF.LOGO : "img/logo-sola.png");
    const ps = D.groups.flatMap((g) => g.pieces.filter((p) => p.tex === acabado));
    const madera = ps[0].madera;
    const nMuebles = new Set(ps.map((p) => p.mi)).size;
    const tramosCont = D.groups.flatMap((g) => g.tramos.filter((t) => t.cont && t.pieces[0].tex === acabado));
    const conDibujo = tramosCont.length > 0;
    const usados = [...new Set(tramosCont.map((t) => t.k))];
    const leyenda = [];
    if (usados.length) leyenda.push(usados.map((k) => `<i style="background:${C[k][1]}"></i>`).join("") + " Con continuación de veta");
    leyenda.push(`<i style="background:${C.gray[1]}"></i> ` + (madera ? "Sin continuación" : "Acabado liso, sin veta"));
    leyenda.push("Cotas en mm");
    const vetaTxt = madera ? (D.veta === "H" ? "horizontal" : "vertical") : "sin veta (acabado liso)";
    const nota = "Medidas en mm. Una fila por pieza."
      + (conDibujo ? " Los muebles con continuación de veta se dibujan de pie (alto en vertical), en el hueco de las filas de sus frentes." : "")
      + (madera ? "" : " Acabado liso: no lleva veta ni continuación.");
    return `<section class="informe" data-acabado="${esc(acabado)}">
<header class="cab-informe"><img alt="SOLA" src="${logo}">
<h1>Pedido frentes <small>· ${esc(acabado)}</small></h1>
<div class="meta"><span><b>Pedido:</b> ${esc(D.order)}</span><span><b>Fecha:</b> ${esc(fecha)}</span>
<span><b>Acabado:</b> ${esc(acabado)}</span><span><b>Veta:</b> ${vetaTxt}</span>
<span><b>Piezas:</b> ${ps.length} frentes en ${nMuebles} muebles</span></div></header>
<h2>Croquis de frentes</h2>
<div class="croq">${croquis(D, acabado)}
<div class="key">${leyenda.map((x) => `<span>${x}</span>`).join("")}</div></div>
<h2>Piezas</h2>
<div class="scroll"><table>
<thead><tr><th class="n">Cant.</th><th class="n">Alto</th><th class="n">Ancho</th><th class="n">Grosor</th>
<th>Descripción</th><th>Posición</th><th>Referencia</th>${conDibujo ? '<th style="text-align:center">Continuación de veta</th>' : ""}</tr></thead>
${tabla(D, acabado, conDibujo)}
</table></div>
<p class="nota">${nota}</p>
</section>`;
  }

  // Estilos del informe (los usa la web y el HTML descargado)
  const ESTILO_INFORME = `
.informe{--ink:#353535;--dim:#6b6a66;--rule:#dcd9d0;--rule2:#9c998f;--beige:#c4c0b3;--paper:#faf9f6;color:var(--ink);font:14px/1.45 Lato,sans-serif;background:#fff}
.informe *{box-sizing:border-box}
.informe .cab-informe{background:var(--beige);border-radius:4px;padding:18px 22px 20px}
.informe .cab-informe img{height:30px;display:block}
.informe h1{font:600 30px/1.1 'Cormorant Garamond',serif;margin:12px 0 10px}
.informe h1 small{font-size:22px;font-weight:500}
.informe .meta{display:flex;flex-wrap:wrap;gap:6px 26px;font-size:12.5px}
.informe h2{font:600 22px/1.2 'Cormorant Garamond',serif;margin:28px 0 10px}
.informe .croq{border:1px solid var(--rule);border-radius:4px;padding:12px 10px 6px;background:#fff}
.informe .croq svg{width:100%;height:auto;display:block}
.informe .key{display:flex;flex-wrap:wrap;gap:6px 22px;font-size:11.5px;color:var(--dim);padding:6px 4px 2px}
.informe .key i{display:inline-block;width:10px;height:10px;border-radius:2px;margin-right:2px;vertical-align:-1px}
.informe .scroll{overflow-x:auto}
.informe table{width:100%;border-collapse:collapse;font-size:12.5px}
.informe th{font-size:10.5px;text-transform:uppercase;letter-spacing:.06em;color:var(--dim);font-weight:700;text-align:left;padding:8px;border-bottom:1.5px solid var(--ink);white-space:nowrap}
.informe th.n{text-align:right}
.informe td{padding:5px 8px;border-bottom:1px solid var(--rule);vertical-align:middle}
.informe td.n{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
.informe td.cant{font-weight:700}
.informe td.pos{white-space:nowrap}
.informe td.ref{color:var(--dim);white-space:nowrap;font-size:12px}
.informe td.dib{width:170px;text-align:center;padding:6px 4px;border-left:1px solid var(--rule)}
.informe td.dib svg{display:inline-block;vertical-align:middle}
.informe .chip{display:inline-block;min-width:28px;text-align:center;font-weight:700;font-size:11.5px;border:1px solid;border-radius:3px;padding:0 5px}
.informe tbody.grp tr:first-child td,.informe tbody.sueltas tr:first-child td{border-top:3px double var(--rule2)}
.informe .nota{font-size:11.5px;color:var(--dim);margin-top:8px}
@media print{.informe tbody.grp{break-inside:avoid}.informe tr{break-inside:avoid}.informe h2{break-after:avoid}}`;

  // Página HTML completa y autónoma de un informe (para descargar o archivar)
  function paginaInforme(D, acabado, opciones = {}) {
    return `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Pedido frentes · ${esc(D.order)} · ${esc(acabado)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@500;600&family=Lato:wght@400;700&display=swap" rel="stylesheet">
<style>body{margin:0;background:#fff}.wrap{max-width:900px;margin:0 auto;padding:24px 20px 48px}
@page{size:A4;margin:12mm}@media print{html{zoom:.85}.wrap{max-width:none;padding:0}}${ESTILO_INFORME}</style>
</head><body><div class="wrap">${informe(D, acabado, Object.assign({}, opciones, { logo: "data:image/png;base64," + PF.LOGO }))}</div></body></html>`;
  }

  // Página autónoma a partir del HTML de un informe ya mostrado (por ejemplo, después de editarlo)
  function paginaDesdeSeccion(seccionHTML, titulo) {
    return `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(titulo)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@500;600&family=Lato:wght@400;700&display=swap" rel="stylesheet">
<style>body{margin:0;background:#fff}.wrap{max-width:900px;margin:0 auto;padding:24px 20px 48px}
@page{size:A4;margin:12mm}@media print{html{zoom:.85}.wrap{max-width:none;padding:0}}${ESTILO_INFORME}</style>
</head><body><div class="wrap">${seccionHTML}</div></body></html>`;
  }

  const api = { informe, paginaInforme, paginaDesdeSeccion, croquis, tabla, ESTILO_INFORME, fmt, fechaHoy };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  global.PedidoFrentes = Object.assign(global.PedidoFrentes || {}, api);
})(typeof window !== "undefined" ? window : globalThis);
