# Informe "Pedido frentes" (continuación de veta): especificación para generarlo

SOLA Cocinas · Proyecto Cauce / Fabbro · 23/12/2026

Este documento explica cómo generar el informe de frentes con la continuación de veta **solo con el JSON de proyecto que exporta Coohom**. Las posiciones de los muebles salen de las coordenadas. Ya no hace falta rellenar a mano GRUPOVETA y PARTEVETA.

Informes de referencia aprobados:

---

## 1. Entrada

**Archivo:** el JSON de proyecto de Coohom (el "PROYECTO", no el "APPLET"). Con él basta; el applet no hace falta para este informe.

| Dato | Dónde está |
|---|---|
| Nombre del pedido | `designData.designName` (si viene vacío: `partnerOrder.orderCode`) |
| Muebles | `paramModel[]`, uno por mueble |
| Posición del mueble | `paramModel[].absPosition` {x, y, z} en mm |
| Giro del mueble en planta | `paramModel[].absRotation.z` en radianes (0 = 0°, 1,5708 = 90°) |
| Medidas del mueble | `paramModel[].size` {x = ancho, y = fondo, z = alto} en mm |
| Nombre del mueble | `paramModel[].modelName` |
| Referencia del mueble | `paramModel[].modelNumber` (o `modelBrandGoodCode`) |
| Número de instalación | `paramModel[].installationCode` (020, 028…) |
| Piezas de dentro | `subModels[]`, en árbol (cada pieza tiene a su vez `absPosition`, `size`, `parameters`, `modelName`, `textureName`) |
| Parámetros | `parameters[]` de cada nodo, con `name` y `value` |

**Cuidado con los valores:**
- Llegan como texto y a veces con comillas: `"20"`, `"2.0"`, `"\"0\""`. Hay que quitar las comillas y convertirlos a número.
- `absPosition` es **una esquina** del mueble, no el centro.
- El alto (`size.z`) de los bajos **incluye las patas**: un bajo con `z` = 70 y alto 910 acaba a 910 mm del suelo, no a 980.

---

## 2. Encontrar los frentes

Hay dos versiones del JSON de Coohom. La app las distingue sola: si algún nodo trae `GRUPOVETA`, es el formato **antiguo**; si no, el **nuevo** (desde diciembre de 2026).

**Formato antiguo.** Un frente es un nodo del árbol de `subModels` que cumple las tres condiciones:
1. Tiene el parámetro `GRUPOVETA` (da igual el valor; normalmente viene a 0).
2. Alguno de sus hijos también tiene `GRUPOVETA`. Ese hijo es la "pieza intermedia".
3. Tiene `textureName` con texto (el acabado).

**Formato nuevo** (sin GRUPOVETA). Un frente es un nodo que no es el propio mueble y que cumple:
1. Es un panel fino: `size.y` ≤ 40 mm, y ancho y alto ≥ 10 mm. Las regletas de laca miden 27 mm de ancho, así que el mínimo no puede ser mayor.
2. Tiene acabado (`textureName`).
3. Además, una de estas dos cosas:
   - **Es una puerta o un frente de cajón:** lleva los parámetros de puerta de Coohom (`doorType`) o `VH`. Según el material se llama "Lamina" (laminado), "Laca Mate" (laca), "ANT" (antihuellas), "Puerta Base" o "Puerta Base Sola".
   - **Es un panel fijo delantero:** lleva otro acabado que el casco y no es trasera, dintel, barra, gola ni pieza del casco. Por ejemplo, el panel fijo de un portafregadero ciego, o la tira "Frente" de 40 mm sobre el horno.
4. **Está en el plano delantero del mueble:** a menos de 30 mm del frente más adelantado del mueble. Así se quedan fuera los frentes de los cajones interiores.

**Piezas con el mismo acabado (decidido el 23/12/2026):** algunas piezas visibles no llevan los datos de frente de Coohom. Por ejemplo, la "Regleta Ciego Izq Sola" de un portafregadero ciego, que además va 70 mm por detrás del plano de los frentes. Si una pieza fina tiene **el mismo acabado que algún frente del pedido**, también sale en el informe.
- **Columna:** va siempre en su propia columna, con su letra.
- **No cuentan:** las piezas que están dentro de un frente (sus capas), los perfiles de gola, las traseras, dinteles, barras y piezas del casco, ni los zócalos, molduras, encimeras, forrados, esterillas, baldas, bandejas y cuberteros, aunque sean del mismo color.

**Acabado visible:** si dentro del frente hay una capa de las mismas medidas con otro acabado (por ejemplo "Frente" > "Laca Mate"), se toma el de esa capa.

Las traseras de cajón, que llevan `WG` pero no `doorType` ni `VH`, no cuentan.

### 2 bis Costados de sobreponer (decidido el 23/12/2026)
Los muebles cuyo nombre empieza por "Cost." y contiene "sobreponer" ("Cost. sobreponer P:60", "Cost. sobreponer por m2", "Cost. sobreponer P:35"…) salen en el informe de frentes como **"Costado de sobreponer"**.
- **Medidas:** alto = `size.z`, ancho = `size.y` (el fondo), grosor = `size.x`. La referencia es la del mueble (CFS60.90, CSM2…).
- **Pared:** la del mueble con frentes más cercano, midiendo la distancia en planta y en altura.
- **De canto:** si su grueso va a lo largo de la pared, en el croquis es un costado lateral y se ve como una tira, con la etiqueta encima y sin cota de ancho.
- **De cara:** si su grueso va hacia la pared, es un panel sobre la pared (por ejemplo, detrás de unas baldas) y se ve con su ancho.
- **Trasera vista:** si más de la mitad de un panel de cara queda detrás de muebles de esa pared (la trasera de una península), se ve desde el otro lado y va en una pared propia, al final, leída desde detrás.
- **Veta:** no llevan continuación con los frentes. Si son de madera, se dibuja su veta.

En los dos formatos, al encontrar un frente no se sigue bajando por esa rama.

De cada frente se guarda:

| Campo | De dónde |
|---|---|
| Nombre (descripción) | `modelName` de la pieza intermedia (ver abajo) |
| Ancho | `size.x` del frente, redondeado |
| Alto | `size.z` del frente, redondeado |
| Grosor | `size.y` del frente |
| Altura desde el suelo (z0) | `absPosition.z` del frente |
| Posición a lo largo de la pared | producto escalar de `absPosition` con el eje del mueble (punto 3) |
| Acabado | `textureName` del frente |
| Referencia | la del mueble al que pertenece |
| Veta horizontal | parámetro `VH` de la pieza intermedia (o del frente): 20 = Sí, 0 = No |
| Continuación horizontal | parámetro `VHC` (si existe) |
| Valores a mano | `GRUPOVETA` y `PARTEVETA` del frente, solo para el aviso del punto 9 |

**No se usa `textureDirection`:** viene siempre "HORIZONTAL" o vacío y no indica la veta real.

**Nombre de los frentes:**
- Se pone en mayúscula la primera letra y "cajon" pasa a "cajón" ("FRENTE CAJON" → "Frente cajón").
- **Formato nuevo:** si el panel se llama "Lamina" o "Panel", se usa el nombre de su padre ("cacerolero", "Gaveta Superior", "Puerta Base"). Si el padre es el propio mueble, se llama "Puerta", o "Regleta" si el mueble es una regleta. Se quitan las palabras superior, inferior e intermedia del nombre de Coohom, porque no siempre coinciden con la posición real.
- **Nombres repetidos dentro de un grupo:** primera palabra + posición por altura: "superior" e "inferior" si son dos, y "superior", "central" e "inferior" si son tres. Por ejemplo, Puerta superior / Puerta inferior, o Cacerolero superior / Cacerolero inferior.

---

## 3. Paredes

**Giro:** se redondea `absRotation.z` a cuartos de vuelta: k = 0 (0°), 1 (90°), 2 (180°) o 3 (-90°).

**Ejes del mueble:**
- **Eje de izquierda a derecha** (el eje x propio del mueble, como lo ve quien está delante): (1, 0), (0, 1), (-1, 0) y (0, -1) para k = 0, 1, 2 y 3.
- **Normal:** (−dy, dx).

Dos muebles están en la misma pared si son de la **misma sala** (`roomId`), tienen el **mismo giro** y la **misma línea de fondo**: el producto escalar de su posición con la normal, con menos de 400 mm de diferencia.

**Orden de las paredes:** 90°, 0°, -90° y 180°, que es recorrer la cocina girando a la derecha, como en la cocina en L. Con el mismo giro, por línea.

**Posición de cada frente a lo largo de la pared:** el producto escalar de la posición del propio frente con el eje de izquierda a derecha, menos el mínimo de la pared. Funciona con cualquier ancho de mueble y con muebles girados 180° (penínsulas).

**Alzado desplegado:** las paredes se dibujan una a continuación de otra, con 260 mm de separación y una línea discontinua de "Rincón" entre ellas. Si solo hay una pared, no se rotula "Pared 1".

---

## 4. Muebles apoyados uno sobre otro

El mueble B está **apoyado** sobre el mueble A si se cumplen las tres cosas:
1. Están en la misma pared.
2. Se cruzan a lo ancho: el tramo [u, u + ancho] de uno se solapa con el del otro, aunque sea en parte.
3. La base de B toca el techo de A: `−80 ≤ zB − (zA + altoA) ≤ 15` mm. El margen de −80 cubre las patas que van incluidas en el alto.

Un mueble apoyado sobre otro forma **una pila** con él. La pila se nombra como si fuera un solo mueble.

Los altos colgados (con 470–540 mm de hueco sobre los bajos) **no** están apoyados.

> Pendiente de comprobar con un mueble sin patas o con un zócalo de otra altura.

---

## 5. Agrupar los frentes y nombrarlos

### 5.1 Columnas
Dentro de cada mueble o pila, los frentes que se cruzan a lo ancho forman una **columna**. Las puertas lado a lado (por ejemplo, un alto de 2 puertas) son **dos columnas distintas**, y cada una lleva su letra.

### 5.2 Letras y números
- **Una letra por columna:** primero lo que va al suelo y después los altos colgados; en cada caso, por pared y de izquierda a derecha. Los costados de sobreponer llevan su propia letra, en el mismo orden.
- **Más de 22 columnas:** después de la Z se sigue con AA, AB, AC…
- **Letras que se saltan:** H, I, L y O, para no confundirlas con las cotas (H y L) ni con números. La secuencia es `A B C D E F G J K M N P Q R S T U V W X Y Z`.
- **Número de cada frente:** se numeran de arriba abajo, de mayor a menor z de su borde superior.
- **Columnas con más de un frente:** letra + número (B1, B2, B3).
- **Columnas con un solo frente:** solo la letra (A).

Es el mismo sistema para la veta vertical y para la horizontal.

### 5.3 Tipo de veta del pedido
- **Horizontal:** si más de la mitad de los frentes tiene `VH` = 20.
- **Vertical:** en cualquier otro caso.

### 5.4 Continuación de veta
| Veta | Llevan continuación |
|---|---|
| **Vertical** | Los frentes **pegados** de la misma columna (mismo mueble o misma pila). Si entre dos frentes seguidos hay más de 100 mm (un electrodoméstico, un hueco abierto), la continuación se corta ahí y cada tramo va por separado. Un tramo de un solo frente no lleva continuación. |
| **Horizontal** | **Ninguno**, salvo que los frentes lleven la variable `VHC`, lo que pasa muy pocas veces. |

**Pegados (decidido el 23/12/2026):** hasta 100 mm entre el borde inferior de un frente y el superior del siguiente.
- **Entre cajones:** hay de 3 a 33 mm; el hueco de la gola ronda los 33 mm.
- **Ejemplo, Coohom nuevo 1:** entre la puerta del portahorno (K1) y el primer cajón (K2) hay 873 mm, el hueco del horno y el microondas. K1 va sin continuación y K2–K4 con ella. Con los costados, esta columna pasó de llamarse G a K.
- **Nombres:** la letra y el número no cambian; siguen siendo los de la columna.

**Tablero máximo:** 2.800 mm. Un tramo con continuación no puede pasar de esa medida.

> VHC aún no ha salido en ningún proyecto. Falta definir con un caso real qué frentes se juntan cuando la llevan.

### 5.4 bis Acabados lisos (decidido el 23/12/2026)
Solo la madera tiene veta. Un frente con acabado liso (laca, unicolor: PERLA, ARENA, GRIS PARDO, ANGORA…) **no lleva veta ni continuación**: sale en gris, sin líneas de veta, y su informe no tiene columna de dibujo.

Coohom no trae ningún dato que diga si un acabado es madera. Se decide por el nombre: es madera si contiene NOGAL, ROBLE, CASTAÑO/CASTANO, FRESNO, OLMO, PINO, CEREZO, HAYA, TECA, WENGUE/WENGE, MADERA, ARCE, ABEDUL, ACACIA, IROKO, SAPELLY, ZEBRANO o CHOPO. En la aplicación esta lista tiene que poder completarse en la configuración.

Un tramo con continuación también se corta si cambia el acabado entre dos frentes.

### 5.5 Colores
- **Tramos con continuación:** cada uno lleva un color, por este orden: verde azulado, morado, coral, azul, rosa, ámbar, verde, rojo (y se vuelve a empezar).
- **Frentes sin continuación:** gris.

| Color | Relleno | Línea / texto |
|---|---|---|
| Gris | #EFEFEF | #5E5E5E |
| Verde azulado | #E1F5EE | #0F6E56 |
| Morado | #EEEDFE | #534AB7 |
| Coral | #FAECE7 | #993C1D |
| Azul | #E6F1FB | #185FA5 |
| Rosa | #FBEAF0 | #993556 |
| Ámbar | #FAEEDA | #854F0B |
| Verde | #EAF3DE | #3B6D11 |
| Rojo | #FCEBEB | #A32D2D |

---

## 6. Datos que salen del cálculo

Estructura que usa el generador (JSON):
```json
{
  "order": "PEDIDO PRUEBA COOHOM NUEVO 1",
  "veta": "V",
  "formato": "nuevo",
  "nfrentes": 32,
  "nmuebles": 19,
  "walls": [{"n": 1, "u0": 0, "u1": 300}],
  "groups": [
    {
      "letter": "G", "cont": true,
      "pieces": [
        {"id": "G1", "name": "Puerta base sola", "w": 597, "h": 577, "t": 22,
         "z0": 1752, "z1": 2329, "tex": "CASTANO ZENZERO IN02", "ref": "",
         "upper": true, "k": "gray", "cont": false},
        {"id": "G2", "name": "Cajón", "w": 597, "h": 137, "t": 20,
         "z0": 742, "z1": 879, "tex": "CASTANO ZENZERO IN02", "ref": "B3CG.60.84",
         "upper": false, "k": "coral", "cont": true}
      ],
      "tramos": [
        {"cont": false, "k": "gray", "pieces": ["G1"]},
        {"cont": true, "k": "coral", "pieces": ["G2", "G3", "G4"]}
      ]
    }
  ]
}
```
- `tramos`: los trozos de la columna con veta seguida (punto 5.4).
- `upper`: el frente es de un mueble apoyado o de un alto colgado (z del mueble > 1.000). Se usa para colocar las cotas.

---

## 7. Diseño del informe

### 7.1 Identidad
- **Letra:** Lato para el texto y Cormorant Garamond para los títulos.
- **Colores:** cabecera beige #c4c0b3 y texto gris oscuro #353535.
- **Cabecera:** solo el logo SOLA, sin "Oficina técnica".

### 7.2 Cabecera
- Título: **Pedido frentes**.
- Datos: **Pedido** (nombre), **Fecha** (la del día en que se genera), **Veta** (vertical u horizontal) y **Piezas** ("32 frentes en 19 muebles").

### 7.3 Croquis de frentes
- **Qué se dibuja:** el alzado frontal de todos los frentes, sin el hueco de las patas.
- **Veta:** se dibuja en su sentido real, con líneas onduladas: verticales en veta vertical y horizontales en veta horizontal.
- **Cada frente:** su rectángulo con el color de su tramo y la etiqueta (A, B1…) en el centro. No lleva medidas dentro.
- **Cotas de ancho:** una por mueble. Va debajo de los bajos y encima de los altos colgados. Encima de un mueble apoyado no se pone, porque ya está la de abajo.
- **Cotas de alto:** el alto de los bajos a los dos lados (sin contar regletas ni columnas de suelo a techo) y el de los altos o apoyados a la derecha.
- **Sin** número de pedido ni letras debajo.
- **Leyenda:** "Con continuación de veta" (los colores usados; no sale si no hay ninguno), "Sin continuación" y "Cotas en mm".
- **Números:** con punto de miles (1.397).

### 7.3 bis Un informe por acabado (decidido el 23/12/2026)
Si la cocina lleva varios acabados de frente, sale **un informe independiente por acabado**: un archivo cada uno, primero los de madera.
- **Cabecera:** título "Pedido frentes · ACABADO", el dato **Acabado** y el dato **Veta** ("vertical", "horizontal" o "sin veta (acabado liso)").
- **Piezas:** se cuentan solo los frentes y muebles de ese acabado.
- **Croquis:** solo se dibujan los frentes de ese acabado; los de otro acabado no aparecen. Cada pared se recorta a sus piezas de ese acabado, y las paredes sin ninguna no salen.
- **Tabla:** solo los frentes de ese acabado. Si no hay ningún tramo con continuación (por ejemplo, un acabado liso), la columna de dibujo no aparece.
- **Letras:** son las mismas en todos los informes del pedido, porque salen del pedido entero.

En Coohom nuevo 1 salen dos informes: CASTANO ZENZERO IN02 (30 frentes en 18 muebles) y 161-PERLA (8 frentes en 7 muebles, liso), con los costados de sobreponer incluidos.

### 7.4 Tabla de piezas (formato del 23/12/2026)

Columnas, en este orden: **Cant. · Alto · Ancho · Grosor · Descripción · Posición · Referencia · Continuación de veta**.
- **Cantidad:** siempre 1. Una fila por pieza; si hay piezas iguales, se repite la fila.
- **Grosor:** `size.y` del frente (19, 20 o 22 mm).
- **Descripción:** el nombre del frente (punto 2).
- **Posición:** la etiqueta del croquis (A, G2…). En los tramos con continuación va en una etiqueta del color del tramo.
- **Referencia:** el código del mueble en Coohom (`modelNumber` o `modelBrandGoodCode`, por ejemplo B3CG.60.84). Si no lo trae, "—".
- **Orden:** primero las piezas sin continuación, por posición (A, B1, B2…), y después los tramos con continuación, en orden de letra. Doble línea entre bloques y entre tramos.
- **Última columna:** solo la tienen los tramos con continuación. El mueble se dibuja **de pie** (alto en vertical), en una casilla que ocupa el hueco de las filas de sus frentes.
  - **Qué lleva el dibujo:** el contorno discontinuo, los frentes con su color y su veta, la etiqueta de cada uno, el alto de cada frente a la izquierda y el ancho debajo.
  - **Tramos muy altos:** las filas crecen para que el dibujo se lea.
- **Pendiente de confirmar con Esteban:**
  - Si la posición debe ser el número de instalación de Coohom (`installationCode`, 020…) en vez de la etiqueta.
  - Si se mantiene el croquis encima de la tabla (la muestra lo mantiene).

#### Formato anterior (22/12/2026, sustituido)
Columnas: Pieza · Nombre · Dibujo · Alto · Ancho · Continuación · Acabado.
- **Medidas:** primero el alto y luego el ancho, con la letra pegada al número ("H 837", "L 597").
- **Minidibujo:** en cada fila, girado para que la veta quede en horizontal.
- **Opción 1:** con un dibujo grande acotado después de cada mueble.
- **Opción 2:** sin los dibujos grandes.

### 7.5 PDF (A4)
- **Márgenes:** 12 mm, con todo el contenido impreso al 85 %.
- **Página 1:** cabecera y croquis.
- **Saltos de página:**
  - Una fila nunca se parte, y las filas de un tramo con continuación y su dibujo quedan en la misma página.
  - Ningún título se queda solo al final de una página.
- **Fuentes:** van incrustadas en el PDF.

---

## 8. Resultados de referencia para probar el lector

### PRUEBA VETA V (veta vertical, una pared)
| Grupo | Mueble | Frentes (alto × ancho) | Continuación |
|---|---|---|---|
| A | 01.1 B. con baldas 1P | A puerta 837 × 597 | No |
| B | 3. B. Cajonero 2C | B1 cace superior 417, B2 cace 417 | Sí |
| C | 4. B. Cajonero 3C | C1 cajón 147, C2 semi 267, C3 cace 417 | Sí |
| D | Despensa apoyada sobre 01.1 B. con baldas 1P | D1 puerta superior 1.397, D2 puerta inferior 837 | Sí (están pegadas) |

### PRUEBA VETA H (veta horizontal, mismo mueble)
Mismos nombres (A, B1–B2, C1–C3, D1–D2), todos **sin continuación** y en gris. Ningún frente lleva VHC.

### Coohom nuevo 1 (`tests/datos/coohom-nuevo-1.json`: formato nuevo, cuatro paredes)
- **Total:** 38 frentes en 25 muebles (32 frentes en 19 muebles y 6 costados de sobreponer).
- **Puertas de integración:** las de lavadora y lavavajillas salen como B y D (807 × 597).
- **Pila:** el portahorno está apoyado sobre el cajonero de 600 y juntos forman la columna K1–K4. Entre K1 y K2 está el electrodoméstico (873 mm), así que K1 va sin continuación y K2–K4 con ella.
- **Península girada 180°:** grupos K, M y N, leídos de izquierda a derecha.
- **Alto de campana de 2 puertas:** dos columnas, T y U.
- **Gavetas:** se nombran por su altura real (Gaveta superior, central e inferior).
- **Costados de sobreponer:** con ellos suben a 38 frentes. La trasera vista de la península (1.838 × 900) va en una pared propia, al final.
- **Letras:** con los costados hay 25 columnas, y las últimas son AA, AB y AC.

### Coohom nuevo 2 (`tests/datos/coohom-nuevo-2.json`: formato nuevo, frentes de laca, dos acabados lisos)
- **Total:** 26 frentes en 15 muebles; 425-MENTA MATE (19) y 279-VISON R1007-ANT (7). Los dos son lisos: sin veta ni continuación.
- **Frentes de laca:** son "Laca Mate", sin VH, y se reconocen por `doorType`.
- **Portafregadero ciego:** el panel fijo de 50 mm sale como "Panel frontal fijo izq", y la regleta del ciego, que no lleva datos de frente, como "Regleta ciego izq" (por tener el mismo acabado).
- **Regletas de 27 mm:** 3 en total. Dos son de bajos, en el rincón entre el portahorno y la placa (1.442 y 887 de alto), y una de altos, de 997.
- **Costados de sobreponer:** 5 en total.
  - Dos laterales de bajos (1.445 y 890 de alto).
  - Un panel por m² de 650 × 603 en la pared del portahorno.
  - Un costado P:35 y un panel por m² de 550 × 1.000, detrás de las baldas.

### VETA VERTICAL L (dos paredes)
- **Altos colgados, no apoyados:** 006 está sobre 004, y 003 sobre 005 y 001.
- **Hueco** entre bajos y altos: 540 mm (de 910 a 1.450).
- **Puertas de 003:** las dos puertas lado a lado salen como **K** y **M**, dos grupos sin continuación (la L se salta).

---

## 9. Aviso de diferencias con lo rellenado a mano

El lector compara lo que calcula con el GRUPOVETA y el PARTEVETA que vengan en Coohom y lista las diferencias: frente, mueble, valores a mano y valores calculados. Sirve para revisar mientras se rellenen a mano; cuando el lector esté en marcha, ya no hará falta rellenarlos.

En las pruebas venían GRUPOVETA a 0 en todo y el cajonero 3C numerado de abajo arriba (3, 2, 1), al revés de la regla.

---

## 10. Pendiente
1. **VHC:** definir con un proyecto real qué frentes continúan con veta horizontal, respetando el tablero máximo de 2.800 mm.
2. **"Apoyado":** comprobar el criterio con muebles sin patas o con un zócalo de otra altura.
3. **Orden de las paredes en cocinas en U, con penínsulas o islas:** confirmar el sentido de lectura con Esteban.
4. **Regletas y puertas sueltas del formato nuevo:** confirmar si deben salir en el informe (ahora salen como frentes sin continuación).
5. **Tabla nueva:** confirmar qué va en Posición (etiqueta o número de instalación) y si se mantiene el croquis.
6. **Aplicación Informes Coohom:** pasar al informe `pedido_frentes` (versión 1.2.0) el formato de tabla nuevo, el corte de continuación por huecos, los acabados lisos y un informe por acabado.
7. **Lista de maderas:** confirmar con Esteban los nombres de acabados de madera que usa SOLA.
