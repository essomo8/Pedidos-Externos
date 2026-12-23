# Vitrinas · cómo se leen del JSON de Coohom

Si el JSON de proyecto lleva vitrinas, la web saca la pestaña **Vitrinas** y deja descargar un `.vitrina.json` por vitrina para el programa de vitrinas de SOLA («Abrir proyecto…»).

El cálculo (`js/vitrinas.js`, primera parte) es copia del programa de vitrinas. **No se cambian fórmulas, nombres de campos ni textos de las listas.**

## Qué es una vitrina en el JSON
- **Mueble:** cualquier mueble de primer nivel (`paramModel`) que tenga dentro una puerta cuyo `modelBrandGoodName` contenga «Puerta vitrina» (por ejemplo, «1.1 Puerta vitrina 20 bat/abat 2.0»).
- **Perfil:** dentro de cada puerta, el nodo con `modelProductNumber` «VITRINA 20…» (por ejemplo, «VITRINA 20 IZQUIERDA»). Contiene los cuatro perfiles, el cristal y, si lo lleva, el tirador.

## De dónde sale cada campo del pedido
| Campo | Se lee de |
|---|---|
| `altoMueble`, `anchoMueble`, `fondoMueble` | Parámetros `H`, `W` y `D` del mueble |
| `espesorCostados` | Ancho del costado del casco (18, 19 o 20; si no, 19 con aviso) |
| `mueble` | Nº de puertas de vitrina: 1 → `1PV`, 2 → `2PV`; con apertura arriba → `1PA` |
| `mano` | `openDirection` de cada puerta (0 izquierda, 1 derecha, 2 arriba). Dos puertas a lados distintos → «Una de cada» |
| `tipoVitrina` | `MODELO` de la puerta o el nº de producto del perfil: 20 → «20 x 20», 45 → «45 x 20» |
| `acabadoVitrina` | Textura del perfil (CARBON, CHAMPAN…) |
| `modeloBisagra` | `BISAGRA` del mueble: BAIR → Salice Air; BV20 → BluMotion (BluMotionOnix en carbón). Otra (por ejemplo, B110) → la de Blum, con aviso «Revisar» |
| `tirador` | Hijo «Tirador…» del perfil. Vertical → Lateral; horizontal → Arriba o Abajo según la altura. «centrado» si el tirador está a media puerta; si no, `distanciaTirador` desde abajo |
| `acabadoCristal` | Parámetro `Cristal` del perfil, con el nombre de su opción: FLOAT COLOR GRIS → «Parsol gris 4mm», FLOAT COLOR BRONCE → «Parsol bronce 4mm», IMPRESO FLUTES → «Impreso Flutes 4mm»… Si no está en la lista, aviso |
| `numBaldas`, `fondoBalda`, `espesorBalda` | Solo con `BCRIS` = 1: baldas con textura «Cristal», su fondo y su grueso |
| `acabadoBalda` | El que marca el cristal de la puerta; si no lo marca, «Transparente» con aviso |
| `referencia` | Nombre del pedido (`designName`) |
| `vitrina` | 1, 2, 3… ordenadas por estancia y de izquierda a derecha |
| `observaciones` | «Coohom: » y el nombre del mueble |
| `tienda`, `fechaSalida` | Vacíos: se rellenan en el programa de vitrinas |

Después se aplica `cambiar()` del programa para corregir lo que no sea compatible. Cada cambio sale como aviso.

## Comprobaciones
- **Medidas:** se compara la puerta y la balda dibujadas en Coohom con lo que calcula el programa. Si difieren más de 1 mm, sale «Revisar».
- **Errores y avisos del programa:** los de `calcularVitrina()` salen en el informe. Con errores, la web pregunta antes de descargar el `.vitrina.json`.

## Por confirmar
1. B110 en una vitrina de perfil 20: ¿siempre Blum?
2. El cristal IMPRESO ESTRIADILLO no está en la lista del programa.
3. El cristal de las baldas cuando la puerta no lo marca (Reflex, Lacobel…): en el JSON solo viene como «Cristal».
4. Tirador horizontal no centrado: falta un ejemplo para leer bien la distancia.
5. Vitrinas de perfil 45 x 20 y abatibles: falta un JSON de ejemplo.
