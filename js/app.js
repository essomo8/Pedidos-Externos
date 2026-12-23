/* Pedido frentes · interfaz: cargar el JSON, mostrar un informe por acabado, editarlo, imprimir y descargar. */
(function () {
  "use strict";
  const PF = window.PedidoFrentes;
  const $ = (id) => document.getElementById(id);
  let D = null, acabados = [], activo = 0, editando = false, vitrinas = [];
  const VIT = "\u0000vitrinas";                 // clave interna de la pestaña de vitrinas
  const etiqueta = (a) => (a === VIT ? "Vitrinas" : a);
  const DISTRIBUIDORES = ["Portasur", "Dossia"];
  let datosJSON = null, nombreJSON = "", eleccion = { madera: {} }, distribuidor = {}; // lo elegido a mano en «Materiales del pedido»
  let ultimaTabla = null;                        // última tabla en la que se ha escrito (para Añadir fila)
  const editados = new Set(); // acabados con cambios a mano

  // estilos del informe dentro de la página
  const estilo = document.createElement("style");
  estilo.textContent = PF.ESTILO_INFORME + (PF.ESTILO_VITRINAS || "");
  document.head.appendChild(estilo);
  $("version").textContent = "v" + PF.version;

  const zona = $("zona"), entrada = $("archivo");
  ["dragenter", "dragover"].forEach((e) => zona.addEventListener(e, (ev) => { ev.preventDefault(); zona.classList.add("encima"); }));
  ["dragleave", "drop"].forEach((e) => zona.addEventListener(e, (ev) => { ev.preventDefault(); zona.classList.remove("encima"); }));
  zona.addEventListener("drop", (ev) => { const f = ev.dataTransfer.files[0]; if (f) leer(f); });
  zona.addEventListener("keydown", (ev) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); entrada.click(); } });
  entrada.addEventListener("change", () => { if (entrada.files[0]) leer(entrada.files[0]); entrada.value = ""; });
  $("otro").addEventListener("click", () => {
    if (editados.size && !confirm("Hay cambios hechos a mano en el informe. Si abres otro JSON se perderán. ¿Seguir?")) return;
    entrada.click();
  });

  function error(msg) { $("error").textContent = msg || ""; }

  function leer(archivo) {
    error("");
    if (!/\.json$/i.test(archivo.name)) { error("Elige un archivo .json exportado de Coohom."); mostrarCarga(); return; }
    const r = new FileReader();
    r.onload = () => {
      let datos;
      try { datos = JSON.parse(String(r.result).replace(/^\uFEFF/, "")); }
      catch (e) { error("El archivo no es un JSON válido."); mostrarCarga(); return; }
      try {
        datosJSON = datos; nombreJSON = archivo.name.replace(/\.json$/i, ""); eleccion = { madera: {} }; distribuidor = {};
        D = PF.calcular(datos, nombreJSON);
        vitrinas = PF.Vitrinas ? PF.Vitrinas.leerVitrinas(datos, D.order) : [];
      } catch (e) { error(e.message || "No se ha podido leer el JSON."); mostrarCarga(); return; }
      if (!D.npiezas && !vitrinas.length) { error("No se ha encontrado ningún frente ni ninguna vitrina en este JSON. ¿Es el JSON de proyecto (no el del applet)?"); mostrarCarga(); return; }
      mostrar();
    };
    r.onerror = () => { error("No se ha podido leer el archivo."); mostrarCarga(); };
    r.readAsText(archivo);
  }

  function mostrarCarga() { $("carga").hidden = false; $("resultado").hidden = true; }

  function mostrar() {
    acabados = (D.npiezas ? PF.acabados(D) : []).concat(vitrinas.length ? [VIT] : []);
    activo = 0;
    editados.clear();
    ponerEdicion(false);
    $("pedido").textContent = D.order;
    const nAcab = acabados.filter((a) => a !== VIT).length;
    $("datos").textContent = (D.npiezas ? `${D.npiezas} piezas en ${D.nmuebles} muebles · ${nAcab} `
      + (nAcab === 1 ? "acabado" : "acabados, un informe por acabado") : "Sin piezas para pedir")
      + (vitrinas.length ? ` · ${vitrinas.length} vitrina${vitrinas.length === 1 ? "" : "s"}` : "") + ` · Coohom formato ${D.formato}`;
    const fecha = PF.fechaHoy();
    $("informes").innerHTML = acabados.map((a) => htmlInforme(a, fecha)).join("");
    $("pestanas").innerHTML = acabados.map((a, i) => {
      const n = a === VIT ? vitrinas.length : PF.piezas(D).filter((p) => p.tex === a).length;
      const unidad = a === VIT ? (n === 1 ? "vitrina" : "vitrinas") : "piezas";
      return `<button type="button" class="pestana" role="tab" data-i="${i}" aria-selected="${i === 0}">${escapar(etiqueta(a))}<small>${n} ${unidad}</small><span class="marca" hidden> · editado</span></button>`;
    }).join("");
    $("pestanas").querySelectorAll(".pestana").forEach((b) => b.addEventListener("click", () => elegir(+b.dataset.i)));
    $("descargar-todos").hidden = acabados.length < 2;
    $("carga").hidden = true;
    $("resultado").hidden = false;
    pintarMateriales();
    if (acabados.length) elegir(0);
    $("editar").disabled = $("imprimir").disabled = $("descargar").disabled = !acabados.length;
    window.scrollTo(0, 0);
  }

  // ---------- materiales: cuáles se piden, madera o laca, y distribuidor ----------
  function pintarMateriales() {
    $("lista-materiales").innerHTML = D.materiales.map((m, i) => {
      const d = distribuidor[m.nombre] || "", n = escapar(m.nombre);
      return `<tr data-i="${i}"${m.pedido ? "" : ' class="no"'}><td><input type="checkbox" class="m-pide" aria-label="Pedir ${n}"${m.pedido ? " checked" : ""}></td><td>${n}</td><td>${m.piezas}</td>`
        + (m.pedido ? `<td><select class="m-tipo" aria-label="Tipo de ${n}"><option value="1"${m.madera ? " selected" : ""}>Madera (con veta)</option><option value="0"${m.madera ? "" : " selected"}>Laca o liso</option></select></td>`
          + `<td><select class="m-dist${d ? "" : " falta"}" aria-label="Distribuidor de ${n}"><option value="">Elige…</option>${DISTRIBUIDORES.map((x) => `<option${x === d ? " selected" : ""}>${x}</option>`).join("")}</select></td>` : "<td>—</td><td>—</td>") + "</tr>";
    }).join("");
  }
  $("lista-materiales").addEventListener("change", (ev) => {
    const m = D.materiales[+ev.target.closest("tr").dataset.i];
    if (ev.target.classList.contains("m-dist")) { // solo cambia los nombres: lo editado a mano se conserva
      distribuidor[m.nombre] = ev.target.value;
      ev.target.classList.toggle("falta", !ev.target.value);
      const s = seccion(acabados.indexOf(m.nombre));
      if (s) s.querySelectorAll(".dist").forEach((x) => { x.textContent = PF.conDist(x.dataset.base, ev.target.value); });
      return;
    }
    if (editados.size && !confirm("Al cambiar esto se vuelven a calcular los informes y se pierden los cambios hechos a mano. ¿Seguir?")) { pintarMateriales(); return; }
    if (ev.target.classList.contains("m-tipo")) eleccion.madera[m.nombre] = ev.target.value === "1";
    else eleccion.materiales = D.materiales.filter((x) => (x === m ? ev.target.checked : x.pedido)).map((x) => x.nombre);
    const antes = acabados[activo], y = window.scrollY;
    D = PF.calcular(datosJSON, nombreJSON, eleccion);
    mostrar();
    if (acabados.includes(antes)) elegir(acabados.indexOf(antes));
    window.scrollTo(0, y);
  });

  const seccion = (i = activo) => $("informes").querySelectorAll(".informe")[i];
  const htmlInforme = (a, fecha) => (a === VIT ? PF.informeVitrinas(D, vitrinas, { fecha }) : PF.informe(D, a, { fecha, distribuidor: distribuidor[a] || "" }));

  function elegir(i) {
    activo = i;
    $("pestanas").querySelectorAll(".pestana").forEach((b, j) => b.setAttribute("aria-selected", String(j === i)));
    $("informes").querySelectorAll(".informe").forEach((s, j) => { s.hidden = j !== i; });
    document.title = `Pedido ${acabados[i] === VIT ? "vitrinas" : "frentes"} · ${D.order} · ${etiqueta(acabados[i])}`;
    $("descargar-vitrinas").hidden = acabados[i] !== VIT;
    $("nota-vitrinas").hidden = acabados[i] !== VIT;
    ultimaTabla = null;
    if (editando) prepararEdicion(seccion());
  }

  // ---------- edición a mano ----------
  // Se puede cambiar el texto de las celdas de la tabla, los datos de la cabecera y la nota,
  // quitar filas y añadir filas nuevas. El croquis y los dibujos no cambian.
  const EDITABLES = ".cab-informe h1 small, .cab-informe .meta span, tbody td:not(.dib), .nota, .obs-texto";

  function ponerEdicion(si) {
    editando = si;
    document.body.classList.toggle("editando", si);
    $("editar").setAttribute("aria-pressed", String(si));
    $("editar").textContent = si ? "Terminar de editar" : "Editar";
    $("barra-edicion").hidden = !si;
    $("informes").querySelectorAll(".informe").forEach((s) => (si && s === seccion() ? prepararEdicion(s) : limpiarEdicion(s)));
  }

  function prepararEdicion(s) {
    $("informes").querySelectorAll(".informe").forEach((x) => { if (x !== s) limpiarEdicion(x); });
    s.querySelectorAll(EDITABLES).forEach((c) => { c.contentEditable = "true"; c.spellcheck = false; });
    s.querySelectorAll("tbody tr").forEach(ponerBotones);
  }

  function limpiarEdicion(s) {
    s.querySelectorAll("[contenteditable]").forEach((c) => c.removeAttribute("contenteditable"));
    s.querySelectorAll(".quitar-fila, .comentar-fila").forEach((b) => b.remove());
    quitarVacios(s);
  }

  // comentarios y observaciones vacíos no se guardan ni se imprimen
  function quitarVacios(s) {
    s.querySelectorAll(".coment").forEach((c) => { if (!c.textContent.trim()) c.remove(); });
    s.querySelectorAll(".observaciones").forEach((o) => { if (!o.querySelector(".obs-texto").textContent.trim()) o.remove(); });
  }

  function boton(clase, texto, titulo, alPulsar) {
    const b = document.createElement("button");
    b.type = "button"; b.className = clase; b.title = titulo; b.setAttribute("aria-label", titulo);
    b.contentEditable = "false"; b.textContent = texto;
    b.addEventListener("click", (ev) => { ev.preventDefault(); ev.stopPropagation(); alPulsar(); });
    return b;
  }

  function ponerBotones(tr) {
    if (tr.closest("table.vit-datos")) return;
    const primera = tr.cells[0], desc = tr.querySelector("td.desc") || (tr.closest("table.vit-tabla") ? null : tr.cells[4]);
    if (primera && !primera.querySelector(".quitar-fila")) primera.prepend(boton("quitar-fila", "×", "Quitar esta fila", () => quitarFila(tr)));
    if (desc && !desc.querySelector(".comentar-fila")) desc.prepend(boton("comentar-fila", "+ Comentario", "Añadir un comentario a esta pieza", () => comentar(tr)));
  }

  // el comentario va debajo de la descripción de la pieza
  function comentar(tr) {
    const desc = tr.querySelector("td.desc") || tr.cells[4];
    let c = desc.querySelector(".coment");
    if (!c) { c = document.createElement("span"); c.className = "coment"; desc.appendChild(c); }
    ponerCursor(c);
  }

  function ponerCursor(el) {
    const host = el.closest("[contenteditable='true']") || el;
    host.focus();
    const r = document.createRange(); r.selectNodeContents(el); r.collapse(false);
    const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r);
  }

  function observaciones() {
    const s = seccion();
    let o = s.querySelector(".observaciones");
    if (!o) {
      o = document.createElement("div");
      o.className = "observaciones";
      o.innerHTML = '<h3>Observaciones</h3><div class="obs-texto"></div>';
      s.appendChild(o);
    }
    const t = o.querySelector(".obs-texto");
    t.contentEditable = "true"; t.spellcheck = false;
    ponerCursor(t);
  }

  function quitarFila(tr) {
    const tbody = tr.parentElement;
    // si la fila lleva el dibujo del mueble (casilla que ocupa varias filas), el dibujo pasa a la siguiente
    for (const fila of tbody.rows) {
      const dib = fila.querySelector("td.dib[rowspan]");
      if (!dib) continue;
      const n = +dib.rowSpan;
      const filas = [...tbody.rows];
      const desde = filas.indexOf(fila), hasta = desde + n - 1, idx = filas.indexOf(tr);
      if (idx < desde || idx > hasta) continue;
      if (n === 1) break; // última fila del tramo: el dibujo se va con ella
      dib.rowSpan = n - 1;
      if (fila === tr) filas[desde + 1].appendChild(dib);
    }
    tr.remove();
    if (!tbody.rows.length) tbody.remove();
    marcarEditado();
  }

  function anadirFila() {
    const s = seccion();
    if (acabados[activo] === VIT) return anadirFilaVitrina(s);
    const tabla = s.querySelector("table");
    const conDibujo = !!tabla.querySelector("thead th:nth-child(9)");
    let tbody = [...tabla.querySelectorAll("tbody.sueltas")].pop();
    if (!tbody) { tbody = document.createElement("tbody"); tbody.className = "sueltas"; tabla.querySelector("thead").after(tbody); }
    const tr = document.createElement("tr");
    tr.innerHTML = '<td class="n cant">1</td><td class="n"></td><td class="n"></td><td class="n"></td><td class="desc"></td><td class="mod"></td><td class="pos"></td><td class="ref"></td>'
      + (conDibujo ? '<td class="dib"></td>' : "");
    tbody.appendChild(tr);
    tr.querySelectorAll("td:not(.dib)").forEach((c) => { c.contentEditable = "true"; c.spellcheck = false; });
    ponerBotones(tr);
    tr.cells[1].focus();
    marcarEditado();
  }

  // en vitrinas, la fila nueva va a la tabla de piezas en la que se esté escribiendo (o a la primera)
  function anadirFilaVitrina(s) {
    const tabla = (ultimaTabla && s.contains(ultimaTabla)) ? ultimaTabla : s.querySelector("table.vit-tabla");
    if (!tabla) return;
    const tr = document.createElement("tr");
    tr.innerHTML = [...tabla.querySelectorAll("thead th")].map((th, i) =>
      `<td class="${i === 0 ? "n cant" : th.classList.contains("n") ? "n" : th.textContent === "Descripción" || th.textContent === "Pieza" ? "desc" : ""}">${i === 0 ? "1" : ""}</td>`).join("");
    tabla.tBodies[0].appendChild(tr);
    tr.querySelectorAll("td").forEach((c) => { c.contentEditable = "true"; c.spellcheck = false; });
    ponerBotones(tr);
    tr.cells[1].focus();
    marcarEditado();
  }

  function restaurar() {
    if (!confirm(`¿Deshacer todos los cambios hechos a mano en el informe de ${etiqueta(acabados[activo])}?`)) return;
    const nuevo = document.createElement("div");
    nuevo.innerHTML = htmlInforme(acabados[activo], PF.fechaHoy());
    seccion().replaceWith(nuevo.firstElementChild);
    editados.delete(acabados[activo]);
    actualizarMarcas();
    elegir(activo);
  }

  function marcarEditado() { editados.add(acabados[activo]); actualizarMarcas(); }
  function actualizarMarcas() {
    $("pestanas").querySelectorAll(".pestana").forEach((b, i) => { b.querySelector(".marca").hidden = !editados.has(acabados[i]); });
    $("restaurar").disabled = !editados.has(acabados[activo]);
  }

  $("informes").addEventListener("input", (ev) => { if (ev.target.closest(".informe")) marcarEditado(); });
  $("informes").addEventListener("focusin", (ev) => { const t = ev.target.closest("table.vit-tabla"); if (t) ultimaTabla = t; });
  // pegar solo texto, y Intro pasa a la celda de abajo en vez de crear otra línea
  $("informes").addEventListener("paste", (ev) => {
    if (!ev.target.closest("[contenteditable]")) return;
    ev.preventDefault();
    const texto = ev.clipboardData.getData("text/plain") || "";
    document.execCommand("insertText", false, ev.target.closest(".obs-texto") ? texto : texto.replace(/\s*\n\s*/g, " "));
  });
  $("informes").addEventListener("keydown", (ev) => {
    const c = ev.target.closest("[contenteditable]");
    if (!c || ev.key !== "Enter") return;
    if (c.classList.contains("obs-texto")) { ev.preventDefault(); document.execCommand("insertLineBreak"); return; }
    ev.preventDefault();
    const sel = getSelection();
    if (sel.anchorNode && sel.anchorNode.parentElement && (sel.anchorNode.nodeType === 3 ? sel.anchorNode.parentElement : sel.anchorNode).closest(".coment")) { c.blur(); return; }
    const td = c.closest("td");
    if (td) {
      const tr = td.parentElement, col = [...tr.cells].indexOf(td);
      const sig = tr.nextElementSibling || (tr.parentElement.nextElementSibling && tr.parentElement.nextElementSibling.rows[0]);
      const destino = sig && sig.cells[col];
      if (destino && destino.isContentEditable) { destino.focus(); return; }
    }
    c.blur();
  });
  window.addEventListener("beforeunload", (ev) => { if (editados.size) { ev.preventDefault(); ev.returnValue = ""; } });

  $("editar").addEventListener("click", () => ponerEdicion(!editando));
  $("anadir").addEventListener("click", anadirFila);
  $("observaciones").addEventListener("click", observaciones);
  $("restaurar").addEventListener("click", restaurar);

  // ---------- imprimir y descargar (con los cambios hechos a mano) ----------
  const escapar = (t) => String(t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#x27;" }[c]));
  const limpio = (t) => t.replace(/[<>:"/\\|?*\x00-\x1f]/g, "_").trim();
  const nombreArchivo = (a) => limpio(a === VIT ? `Pedido vitrinas - ${D.order}` : `Pedido frentes - ${D.order} - ${a}`) + ".html";

  function htmlLimpio(s) {
    const copia = s.cloneNode(true);
    copia.hidden = false;
    copia.removeAttribute("hidden");
    copia.querySelectorAll("[contenteditable]").forEach((c) => c.removeAttribute("contenteditable"));
    copia.querySelectorAll("[spellcheck]").forEach((c) => c.removeAttribute("spellcheck"));
    copia.querySelectorAll(".quitar-fila, .comentar-fila").forEach((b) => b.remove());
    quitarVacios(copia);
    return copia.outerHTML;
  }

  function descargar(i) {
    const html = PF.paginaDesdeSeccion(htmlLimpio(seccion(i)), `Pedido ${acabados[i] === VIT ? "vitrinas" : "frentes"} · ${D.order} · ${etiqueta(acabados[i])}`);
    guardar(html, "text/html;charset=utf-8", nombreArchivo(acabados[i]));
  }

  function guardar(texto, tipo, nombre) {
    const url = URL.createObjectURL(new Blob([texto], { type: tipo }));
    const a = document.createElement("a");
    a.href = url; a.download = nombre;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  // un archivo .vitrina.json por vitrina, para el programa de vitrinas («Abrir proyecto…»)
  function descargarVitrinas() {
    const conError = vitrinas.filter((v) => v.resultado.avisos.some((a) => a.severity === "ERROR")).map((v) => v.id);
    if (conError.length && !confirm(`${conError.join(", ")} ${conError.length === 1 ? "tiene" : "tienen"} errores: el programa de vitrinas no ${conError.length === 1 ? "la" : "las"} dejará guardar hasta corregirlos. ¿Descargar igualmente?`)) return;
    vitrinas.forEach((v, i) => setTimeout(() => {
      const nombre = limpio(`${D.order}${vitrinas.length > 1 ? ` - ${v.id}` : ""}`) + ".vitrina.json";
      guardar(PF.Vitrinas.archivoVitrina(v.orden), "application/json;charset=utf-8", nombre);
    }, i * 400));
  }

  $("imprimir").addEventListener("click", () => window.print()); // solo se imprime el informe que se ve, con sus cambios
  window.addEventListener("beforeprint", () => { if (editando) limpiarEdicion(seccion()); else quitarVacios(seccion()); });
  window.addEventListener("afterprint", () => { if (editando) prepararEdicion(seccion()); });
  $("descargar").addEventListener("click", () => descargar(activo));
  $("descargar-vitrinas").addEventListener("click", descargarVitrinas);
  $("descargar-todos").addEventListener("click", () => acabados.forEach((a, i) => setTimeout(() => descargar(i), i * 400)));
})();
