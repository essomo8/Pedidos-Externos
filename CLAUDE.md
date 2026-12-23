# CLAUDE.md · Pedido frentes (web)

Web estática (HTML + JS sin librerías ni compilación) que genera el informe de frentes de SOLA a partir del JSON de proyecto de Coohom. Se publica con GitHub Pages.

## Reglas para cambiar algo
1. **Las reglas del informe** están en `docs/especificacion.md`. Si cambia una regla, se actualiza ese documento en el mismo cambio.
2. **Cálculo y dibujo van separados.**
   - `js/calculo.js`: solo datos, sin HTML. Funciona en el navegador y en Node.
   - `js/informe.js`: solo dibujo, a partir de lo que devuelve `calcular()`.
   - `js/app.js`: solo interfaz.
3. **Sin dependencias ni compilación.** Todo tiene que funcionar abriendo `index.html` con doble clic y en GitHub Pages.
4. **El JSON no sale del navegador.** No se añaden llamadas a servidores ni analítica.
5. **Pruebas:** cada cambio pasa `npm test`.
   - Si un cambio de reglas aprobado por Esteban cambia los resultados, se regeneran con `node herramientas/actualizar-esperado.js` y se revisa la diferencia en Git.
   - Si sale un caso nuevo, se añade su JSON reducido a `tests/datos/`.
6. **Textos en español** y con la identidad SOLA: Lato y Cormorant Garamond, beige #c4c0b3, texto #353535.
7. **Cada cambio se anota en `CHANGELOG.md`**, y se sube la versión en `js/calculo.js` (`version`) y en `package.json`.
