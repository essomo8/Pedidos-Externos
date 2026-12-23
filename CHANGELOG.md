# Historial de cambios

## [1.0.0] - 2026-12-23
### Añadido
- Web estática del informe **Pedido frentes**, para GitHub Pages. El cálculo y el dibujo se hacen en el navegador, sin servidor y sin dependencias.
- **Lectura del JSON:** los dos formatos de JSON de proyecto de Coohom.
  - **Antiguo**, con GRUPOVETA.
  - **Nuevo**, con Lamina, Laca Mate, ANT, Puerta Base…
- **Frentes que se recogen:** paneles fijos delanteros, regletas desde 10 mm de ancho, piezas sin datos de frente pero con el mismo acabado que los frentes, y costados de sobreponer (de canto, de cara y la trasera vista de una península).
- **Agrupación y letras:** paredes con giros de 0°, 90°, 180° y -90°, muebles apoyados, columnas y letras (después de la Z, AA, AB…).
- **Continuación de veta:** solo en madera, solo entre frentes pegados (100 mm como máximo) y solo del mismo acabado. Veta horizontal (VH = 20) sin continuación, salvo VHC.
- **Un informe por acabado:** el croquis muestra solo ese acabado.
- **Tabla:** cantidad (siempre 1), alto, ancho, grosor, descripción, posición y referencia. Los muebles con continuación van dibujados de pie en el hueco de sus filas.
- **Salida:** imprimir o guardar PDF, descargar HTML (uno o todos).
- **Pruebas** con PRUEBA VETA V, PRUEBA VETA H, VETA VERTICAL L y dos pedidos de Coohom nuevo (con el nombre del cliente quitado), y ejecución automática en GitHub Actions.
