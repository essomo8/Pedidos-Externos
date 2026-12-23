/* Pedido frentes · interfaz: cargar el JSON, mostrar un informe por acabado, imprimir y descargar. */
(function () {
  "use strict";
  const PF = window.PedidoFrentes;
  const $ = (id) => document.getElementById(id);
  let D = null, acabados = [], activo = 0;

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
  $("otro").addEventListener("click", () => entrada.click());

  function error(msg) { $("error").textContent = msg || ""; }

  function leer(archivo) {
    error("");
    if (!/\.json$/i.test(archivo.name)) { error("Elige un archivo .json exportado de Coohom."); return; }
    const r = new FileReader();
    r.onload = () => {
      let datos;
      try { datos = JSON.parse(String(r.result).replace(/^\uFEFF/, "")); }
      catch (e) { error("El archivo no es un JSON válido."); return; }
      try {
        D = PF.calcular(datos, archivo.name.replace(/\.json$/i, ""));
      } catch (e) { error(e.message || "No se ha podido leer el JSON."); return; }
      if (!D.nfrentes) { error("No se ha encontrado ningún frente en este JSON. ¿Es el JSON de proyecto (no el del applet)?"); return; }
      mostrar();
    };
    r.onerror = () => error("No se ha podido leer el archivo.");
    r.readAsText(archivo);
  }

  function mostrar() {
    acabados = PF.acabados(D);
    activo = 0;
    $("pedido").textContent = D.order;
    $("datos").textContent = `${D.nfrentes} frentes en ${D.nmuebles} muebles · ${acabados.length} `
      + (acabados.length === 1 ? "acabado" : "acabados, un informe por acabado") + ` · Coohom formato ${D.formato}`;
    const fecha = PF.fechaHoy();
    $("informes").innerHTML = acabados.map((a) => PF.informe(D, a, { fecha })).join("");
    $("pestanas").innerHTML = acabados.map((a, i) => {
      const n = D.groups.reduce((s, g) => s + g.pieces.filter((p) => p.tex === a).length, 0);
      return `<button type="button" class="pestana" role="tab" data-i="${i}" aria-selected="${i === 0}">${escapar(a)}<small>${n} piezas</small></button>`;
    }).join("");
    $("pestanas").querySelectorAll(".pestana").forEach((b) => b.addEventListener("click", () => elegir(+b.dataset.i)));
    $("descargar-todos").hidden = acabados.length < 2;
    $("carga").hidden = true;
    $("resultado").hidden = false;
    elegir(0);
    window.scrollTo(0, 0);
  }

  function elegir(i) {
    activo = i;
    $("pestanas").querySelectorAll(".pestana").forEach((b, j) => b.setAttribute("aria-selected", String(j === i)));
    $("informes").querySelectorAll(".informe").forEach((s, j) => { s.hidden = j !== i; });
    document.title = `Pedido frentes · ${D.order} · ${acabados[i]}`;
  }

  const escapar = (t) => String(t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#x27;" }[c]));
  const nombreArchivo = (a) => `Pedido frentes - ${D.order} - ${a}`.replace(/[<>:"/\\|?*\x00-\x1f]/g, "_").trim() + ".html";

  function descargar(acabado) {
    const html = PF.paginaInforme(D, acabado, { fecha: PF.fechaHoy() });
    const url = URL.createObjectURL(new Blob([html], { type: "text/html;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url; a.download = nombreArchivo(acabado);
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  $("imprimir").addEventListener("click", () => window.print()); // solo se imprime el informe que se ve
  $("descargar").addEventListener("click", () => descargar(acabados[activo]));
  $("descargar-todos").addEventListener("click", () => acabados.forEach((a, i) => setTimeout(() => descargar(a), i * 400)));
})();
