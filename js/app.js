/* Pedido frentes · interfaz: cargar el JSON, mostrar un informe por acabado, editarlo, imprimir y descargar. */
(function () {
  "use strict";
  const PF = window.PedidoFrentes;
  const $ = (id) => document.getElementById(id);
  let D = null, acabados = [], activo = 0, editando = false;
  const editados = new Set(); // acabados con cambios a mano

  // estilos del informe dentro de la página
  const estilo = document.createElement("style");
  estilo.textContent = PF.ESTILO_INFORME;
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
        D = PF.calcular(datos, archivo.name.replace(/\.json$/i, ""));
      } catch (e) { error(e.message || "No se ha podido leer el JSON."); mostrarCarga(); return; }
      if (!D.nfrentes) { error("No se ha encontrado ningún frente en este JSON. ¿Es el JSON de proyecto (no el del applet)?"); mostrarCarga(); return; }
      mostrar();
    };
    r.onerror = () => { error("No se ha podido leer el archivo."); mostrarCarga(); };
    r.readAsText(archivo);
  }

  function mostrarCarga() { $("carga").hidden = false; $("resultado").hidden = true; }

  function mostrar() {
    acabados = PF.acabados(D);
    activo = 0;
    editados.clear();
    ponerEdicion(false);
    $("pedido").textContent = D.order;
    $("datos").textContent = `${D.nfrentes} frentes en ${D.nmuebles} muebles · ${acabados.length} `
      + (acabados.length === 1 ? "acabado" : "acabados, un informe por acabado") + ` · Coohom formato ${D.formato}`;
    const fecha = PF.fechaHoy();
    $("informes").innerHTML = acabados.map((a) => PF.informe(D, a, { fecha })).join("");
    $("pestanas").innerHTML = acabados.map((a, i) => {
      const n = D.groups.reduce((s, g) => s + g.pieces.filter((p) => p.tex === a).length, 0);
      return `<button type="button" class="pestana" role="tab" data-i="${i}" aria-selected="${i === 0}">${escapar(a)}<small>${n} piezas</small><span class="marca" hidden> · editado</span></button>`;
    }).join("");
    $("pestanas").querySelectorAll(".pestana").forEach((b) => b.addEventListener("click", () => elegir(+b.dataset.i)));
    $("descargar-todos").hidden = acabados.length < 2;
    $("carga").hidden = true;
    $("resultado").hidden = false;
    elegir(0);
    window.scrollTo(0, 0);
  }

  const seccion = (i = activo) => $("informes").querySelectorAll(".informe")[i];

  function elegir(i) {
    activo = i;
    $("pestanas").querySelectorAll(".pestana").forEach((b, j) => b.setAttribute("aria-selected", String(j === i)));
    $("informes").querySelectorAll(".informe").forEach((s, j) => { s.hidden = j !== i; });
    document.title = `Pedido frentes · ${D.order} · ${acabados[i]}`;
    if (editando) prepararEdicion(seccion());
  }

  // ---------- edición a mano ----------
  // Se puede cambiar el texto de las celdas de la tabla, los datos de la cabecera y la nota,
  // quitar filas y añadir filas nuevas. El croquis y los dibujos no cambian.
  const EDITABLES = ".cab-informe h1 small, .cab-informe .meta span, tbody td:not(.dib), .nota";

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
    s.querySelectorAll("tbody tr").forEach(ponerBotonQuitar);
  }

  function limpiarEdicion(s) {
    s.querySelectorAll("[contenteditable]").forEach((c) => c.removeAttribute("contenteditable"));
    s.querySelectorAll(".quitar-fila").forEach((b) => b.remove());
  }

  function ponerBotonQuitar(tr) {
    if (tr.querySelector(".quitar-fila")) return;
    const b = document.createElement("button");
    b.type = "button"; b.className = "quitar-fila"; b.title = "Quitar esta fila"; b.setAttribute("aria-label", "Quitar esta fila");
    b.textContent = "×";
    b.addEventListener("click", () => quitarFila(tr));
    const primera = tr.querySelector("td");
    if (primera) primera.prepend(b);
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
    const s = seccion(), tabla = s.querySelector("table");
    const conDibujo = !!tabla.querySelector("thead th:nth-child(8)");
    let tbody = tabla.querySelector("tbody.sueltas");
    if (!tbody) { tbody = document.createElement("tbody"); tbody.className = "sueltas"; tabla.querySelector("thead").after(tbody); }
    const tr = document.createElement("tr");
    tr.innerHTML = '<td class="n cant">1</td><td class="n"></td><td class="n"></td><td class="n"></td><td></td><td class="pos"></td><td class="ref"></td>'
      + (conDibujo ? '<td class="dib"></td>' : "");
    tbody.appendChild(tr);
    tr.querySelectorAll("td:not(.dib)").forEach((c) => { c.contentEditable = "true"; c.spellcheck = false; });
    ponerBotonQuitar(tr);
    tr.cells[1].focus();
    marcarEditado();
  }

  function restaurar() {
    if (!confirm(`¿Deshacer todos los cambios hechos a mano en el informe de ${acabados[activo]}?`)) return;
    const nuevo = document.createElement("div");
    nuevo.innerHTML = PF.informe(D, acabados[activo], { fecha: PF.fechaHoy() });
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
  // pegar solo texto, y Intro pasa a la celda de abajo en vez de crear otra línea
  $("informes").addEventListener("paste", (ev) => {
    if (!ev.target.closest("[contenteditable]")) return;
    ev.preventDefault();
    document.execCommand("insertText", false, (ev.clipboardData.getData("text/plain") || "").replace(/\s*\n\s*/g, " "));
  });
  $("informes").addEventListener("keydown", (ev) => {
    const c = ev.target.closest("[contenteditable]");
    if (!c || ev.key !== "Enter") return;
    ev.preventDefault();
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
  $("restaurar").addEventListener("click", restaurar);

  // ---------- imprimir y descargar (con los cambios hechos a mano) ----------
  const escapar = (t) => String(t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#x27;" }[c]));
  const nombreArchivo = (a) => `Pedido frentes - ${D.order} - ${a}`.replace(/[<>:"/\\|?*\x00-\x1f]/g, "_").trim() + ".html";

  function htmlLimpio(s) {
    const copia = s.cloneNode(true);
    copia.hidden = false;
    copia.removeAttribute("hidden");
    copia.querySelectorAll("[contenteditable]").forEach((c) => c.removeAttribute("contenteditable"));
    copia.querySelectorAll("[spellcheck]").forEach((c) => c.removeAttribute("spellcheck"));
    copia.querySelectorAll(".quitar-fila").forEach((b) => b.remove());
    return copia.outerHTML;
  }

  function descargar(i) {
    const html = PF.paginaDesdeSeccion(htmlLimpio(seccion(i)), `Pedido frentes · ${D.order} · ${acabados[i]}`);
    const url = URL.createObjectURL(new Blob([html], { type: "text/html;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url; a.download = nombreArchivo(acabados[i]);
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  $("imprimir").addEventListener("click", () => window.print()); // solo se imprime el informe que se ve, con sus cambios
  window.addEventListener("beforeprint", () => { if (editando) limpiarEdicion(seccion()); });
  window.addEventListener("afterprint", () => { if (editando) prepararEdicion(seccion()); });
  $("descargar").addEventListener("click", () => descargar(activo));
  $("descargar-todos").addEventListener("click", () => acabados.forEach((a, i) => setTimeout(() => descargar(i), i * 400)));
})();
