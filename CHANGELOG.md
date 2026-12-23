# Historial de cambios

## [1.4.1] - 2026-12-23
### Cambiado
- **Croquis sin desdoblar:** tapas, costados, tiradores, decorativos y baldas sueltas se dibujan en su posición real (`absBoundingBox`), en la pared con frentes más cercana. Ya no abren paredes propias, tampoco la trasera de una península, que va a trazos.
- **Letras fuera con flecha** cuando no caben dentro de la pieza.
- Un costado colocado tumbado se llama "Tapa".

## [1.4.0] - 2026-12-23
### Añadido
- **Materiales del pedido:** se marca qué materiales se piden, si son madera o laca (a mano) y el distribuidor (Portasur o Dossia), que sale detrás del nombre del material y del modelo.
- **Despiece completo de cada material:** baldas atamboradas, traseras y baldas de los decorativos, e interiores vistos ("C int. 1" = interior del mueble C).
- **Columna Modelo** (Lámina, Natura, Laca, ANT).
### Cambiado
- **Tabla** ordenada por grosor, después por modelo y después por posición.
- **Regletas:** se identifican por `modelProductNumber` = regletas y salen a 147 mm de ancho. Una pieza más ancha de 150 mm con esa marca no se toca.
- **Costados** salen como "Costado". Las piezas "Natura" salen como Puerta, Cajón o Cacerolero.
- Un decorativo es una sola letra en el croquis, con sus tableros numerados.

## [1.3.1] - 2026-12-23
### Corregido
- **Leño natural** cuenta como madera (lleva veta y continuación).
- **Vitrinas en Coohom nuevo:** se detectan cuando el perfil «Vitrina 20» cuelga directamente del mueble, y sus puertas ya no salen en el pedido de frentes (salía una pestaña «CARBON»).
- **Costillas de cajón** y otras piezas sin grosor ya no entran como frentes.
- **Nombres con entidades HTML** de Coohom («Pesta&ntilde;a») salen bien escritos.
- Dos puertas iguales a la misma altura en una columna se llaman izquierda y derecha, no superior e inferior.

## [1.3.0] - 2026-12-23
### Añadido
- **Vitrinas:** si el JSON de proyecto lleva vitrinas (puertas «Puerta vitrina» con perfil «VITRINA 20…»), sale la pestaña **Vitrinas**.
  - Se leen del JSON: medidas, costado, perfil, acabado del marco, apertura, bisagra, tirador, cristal y baldas de cristal. Detalle en `docs/vitrinas.md`.
  - Cálculo del programa de vitrinas de SOLA, sin cambios: puertas, cristales, baldas, perfiles a inglete, posición de bisagras y tirador, errores y avisos.
  - Informe por vitrina con dibujo de frente, datos, tablas de piezas y perfiles, herrajes y avisos. Lo que se ha tenido que suponer al leer el JSON sale marcado como «Revisar».
  - **Descargar .vitrina.json:** un archivo por vitrina para abrirlo en el programa de vitrinas con «Abrir proyecto…».
  - El informe de vitrinas también se puede editar, comentar, imprimir y descargar.
- **Pruebas:** las del documento del programa de vitrinas, y GOLA PURA VITRINAS y TEST 17 12 como datos.

## [1.2.0] - 2026-12-23
### Añadido
- **Comentarios por pieza:** en modo edición, cada fila tiene el botón **+ Comentario**. El comentario sale debajo de la descripción, en cursiva y con "Comentario:" delante.
- **Observaciones del pedido:** el botón **Observaciones** añade un recuadro al final del informe para notas generales, que admite varias líneas.
- Los comentarios y observaciones salen al imprimir, en el PDF y en el HTML descargado. Si se dejan vacíos, no salen.
### Cambiado
- `index.html` carga los archivos con el número de versión (`?v=1.2.0`), para que los navegadores no usen copias antiguas guardadas.

## [1.1.0] - 2026-12-23
### Añadido
- **Botón Editar:** antes de imprimir o descargar se pueden cambiar a mano los datos del informe.
  - Se puede cambiar cualquier celda de la tabla, los datos de la cabecera y la nota.
  - Se pueden quitar filas con ×; si la fila llevaba el dibujo del mueble, el dibujo pasa a la siguiente.
  - Se pueden añadir filas nuevas.
  - El croquis y los dibujos no cambian.
- **Imprimir y descargar** usan el informe con los cambios.
- **Deshacer cambios:** vuelve el informe de la pestaña abierta a como salió del JSON.
- **Pestañas:** las editadas muestran "· editado".
- **Avisos:** la web avisa antes de cerrarla o de abrir otro JSON si hay cambios sin guardar.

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
