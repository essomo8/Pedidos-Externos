# Pedido frentes · SOLA Cocinas

Web para generar el informe **Pedido frentes** a partir del JSON de proyecto que exporta Coohom. El informe incluye el croquis de los frentes, la tabla de piezas y la continuación de veta. Si el proyecto lleva vitrinas, sale además el informe **Pedido vitrinas** y se puede descargar el `.vitrina.json` de cada una para el programa de vitrinas.

- **Sin servidor:** todo se calcula en el navegador y el JSON no se sube a ningún sitio.
- **Sin instalación:** se abre la página, se arrastra el JSON y sale el informe.
- **Un informe por acabado:** si la cocina lleva dos acabados, salen dos.
- **Salida:** se imprime o se guarda en PDF desde el navegador, o se descarga como HTML.

## Publicarla en GitHub Pages
1. Crea un repositorio en GitHub, por ejemplo `pedido-frentes`, y sube todo el contenido de esta carpeta, con la carpeta `.github` incluida. Puedes hacerlo con *Add file → Upload files* o con Git:
   ```
   git remote add origin https://github.com/USUARIO/pedido-frentes.git
   git push -u origin main
   ```
2. En el repositorio, entra en **Settings → Pages**.
3. En *Build and deployment*, elige **Source: Deploy from a branch**, la rama **main** y la carpeta **/ (root)**, y guarda.
4. Al cabo de uno o dos minutos la web estará en `https://USUARIO.github.io/pedido-frentes/`.

> **Repositorio privado:** GitHub Pages en repositorios privados solo funciona con algunos planes de pago de GitHub. Con un repositorio público, el código queda visible, pero no los JSON: esos nunca salen del ordenador de quien usa la web.

## Uso
1. Abre la web y arrastra el **JSON de proyecto** de Coohom (no el del applet), o pulsa para elegirlo.
2. Si hay varios acabados, cada informe sale en su pestaña.
3. **Editar** (opcional) deja cambiar a mano cualquier dato de la tabla o de la cabecera, quitar filas con ×, añadir filas nuevas, poner un comentario a cada pieza (**+ Comentario**) y añadir **Observaciones** generales al final del informe. El croquis y los dibujos no cambian. **Deshacer cambios** vuelve el informe a como salió del JSON.
4. **Imprimir o guardar PDF** imprime el informe de la pestaña abierta, con los cambios; en el diálogo del navegador elige "Guardar como PDF".
5. **Descargar HTML** guarda el informe, con los cambios, como una página autónoma. **Descargar todos** guarda uno por acabado.
6. **Vitrinas:** si el JSON lleva vitrinas, sale la pestaña **Vitrinas** con el dibujo, los datos, los cristales, los perfiles del marco y los avisos de cada una. **Descargar .vitrina.json** guarda un archivo por vitrina, que se abre en el programa de vitrinas con «Abrir proyecto…». El archivo sale de los datos del JSON de Coohom; lo que se cambie a mano en el informe no pasa al archivo.

Para probarla sin publicarla, abre `index.html` con doble clic: funciona igual.

## Estructura
| Ruta | Contenido |
|---|---|
| `index.html`, `css/app.css`, `js/app.js` | Interfaz: carga del JSON, pestañas, imprimir y descargar |
| `js/calculo.js` | Cálculo: frentes, paredes, apoyados, columnas, letras, continuación |
| `js/informe.js` | Dibujo del informe: croquis, tabla y muebles con continuación (SVG) |
| `js/vitrinas.js` | Cálculo del programa de vitrinas y lectura de las vitrinas del JSON de Coohom |
| `js/informe-vitrinas.js` | Dibujo del informe de vitrinas |
| `js/logo.js`, `img/logo-sola.png` | Logo SOLA |
| `docs/especificacion.md` | Reglas completas del informe de frentes |
| `docs/vitrinas.md` | Cómo se leen las vitrinas del JSON y qué se calcula |
| `tests/` | Pruebas automáticas con JSON reducidos de pedidos reales |
| `herramientas/` | Reducir un JSON para pruebas y regenerar los resultados de referencia |

## Pruebas
Hace falta Node 18 o superior; no hay que instalar dependencias.
```
npm test
```
GitHub las ejecuta solo en cada subida (pestaña *Actions*).

## Añadir un pedido de prueba
```
node herramientas/reducir-json.js PEDIDO.json tests/datos/nombre.json
node herramientas/actualizar-esperado.js
```
Revisa el informe de ese pedido en la web antes de guardar el resultado como referencia.
