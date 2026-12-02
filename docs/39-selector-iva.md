# 39 · Selector «Agregar IVA / Sin agregar IVA» en la cotización (#37, D-7)

**Fecha:** 02-12-2026 (hora de Chile) · **Estado:** **PROPUESTA para aprobación del propietario.** Solo documentación.
**Retoma:** [#16](https://github.com/ratatecuala/calculadora-de-costos-log/issues/16), [#37](https://github.com/ratatecuala/calculadora-de-costos-log/issues/37), [16](16-iva-cotizaciones.md), [18](18-encargo-deep-research-iva.md), A-51, A-54, D-7, [D-MR-6](37-plan-modo-ruta.md#8-decisiones-pendientes-del-propietario) y el contrato A-89 ([32](32-diseno-modalidades-a89.md), `src/shared/campo/tipos.ts`).
**No autoriza:** programar, cambiar `data/tax-rules.json`, textos de la interfaz, fórmulas, márgenes, migraciones ni Supabase; intervenir A1 (PR #67); iniciar MR1; desplegar.

> **Advertencia.** No es asesoría tributaria ni legal. La app no emite documentos tributarios ni decide si un servicio lleva IVA: presenta el precio según lo que elige el transportista.

> **Informe de Deep Research (A-54): pendiente de cotejo.** El informe pedido en [18](18-encargo-deep-research-iva.md) no está en los archivos del proyecto, en GitHub (#16, #34, #43) ni en Drive. Esta propuesta se apoya en [16](16-iva-cotizaciones.md), en las tres fuentes primarias que ChatGPT abrió el 18-11 (catálogo de actividades del SII, FAQ 001_130_1204 y art. 30 de la Ley 19.496) y en el código. Los puntos marcados **[DR]** se confirman o corrigen con el informe antes de pedir la aprobación final. Nada de esta propuesta depende de que el informe diga algo distinto de lo ya verificado; si lo hace, se ajusta §9.

---

## 1. Resumen

1. **Un solo control por cotización, con dos opciones:** **«Agregar IVA (19 %)»** y **«Sin agregar IVA»**. Sin perfil tributario, sin tipo de cliente y sin opción «exento». Es la versión más simple de la opción B de [16 §7](16-iva-cotizaciones.md#7-propuesta-fundamentada-no-implementar-sin-aprobación-del-propietario).
2. **El número que escribe el transportista no cambia de significado para el motor:** es «tu precio», el que se compara con el costo (A-50 intacta). El selector solo decide **qué ve el cliente**.
3. **Agregar IVA:** valor neto = tu precio; IVA = 19 % redondeado al peso, mitad hacia arriba, con aritmética entera; total = neto + IVA. El **total** es la cifra destacada.
4. **Sin agregar IVA:** el cliente ve exactamente lo de hoy (A-51): **«Precio total»**, sin desglose, con la leyenda «Esta cotización no es factura ni boleta.». Nunca aparecen «sin IVA», «exento», «no afecto» ni «neto».
5. **Se guarda en el registro** el modo, la tasa y la versión de la regla. Las cotizaciones anteriores (todas con `tax: null`) se siguen mostrando idénticas; nunca se recalculan.
6. **Destino:** la función compartida (`src/shared/clientQuote.ts` y `src/engine/tax.ts`) sirve a la cotización de Modo Ruta (MR7) y, si se reabre, a la web. La columna nueva en la nube espera a MR9 o a una autorización de migración aparte.

---

## 2. Contraste: lo decidido, lo investigado y el código actual

| Tema | Estado documental | Código actual (punta de `claude/determined-volta-q9xvli`, sin cambios en `claude/modo-ruta-plan`) | Brecha |
|---|---|---|---|
| ¿Se suma IVA solo? | A-28: nunca automático | `data/tax-rules.json`: regla `iva-afecto-19` con `verified: false`; `jobs.ts:245` emite siempre `tax: null` | Ninguna: se conserva |
| Presentación sin IVA | A-51: «Precio total» + leyenda | `QuoteDocument` y `whatsappText` muestran «Precio total» y `QUOTE_LEGAL_NOTICE` | Ninguna: es la rama «Sin agregar IVA» |
| Presentación con IVA | #37 (20-11): base, IVA (19 %) y total | Rama ya escrita pero inalcanzable: «Neto / IVA / Total» en documento y «Neto $X + IVA $Y = Total $Z» en WhatsApp | Falta la tasa en la etiqueta y destacar el total (art. 30 Ley 19.496) |
| Opciones | D-7: literal «Sin IVA» / «Agregar IVA (19 %)», textos y redondeo según el informe | Selector inexistente | **Tomas ahora propone «Sin agregar IVA»** (ver D-IVA-A) |
| Redondeo | [16 §7.4](16-iva-cotizaciones.md): al peso, mitad hacia arriba, sobre el neto del documento **[DR: P5]** | `applyTax`: `Math.round(net * rate)` | Pasar a aritmética entera (§4.3) |
| Reproducibilidad | #37: la cotización conserva la regla | `JobRecord.tax = { ruleId, amount }` sin tasa ni versión | Agregar modo, tasa y versión (§5) |
| Historial | A-81: mismo precio en todos los canales | `History.tsx:70` muestra `job.netPrice` | Con IVA debe mostrar el total y el neto aparte |
| Nube y enlace público | Migraciones bloqueadas | `client_quotes`: `net_price`, `tax_amount`, `total` con `total = net_price + coalesce(tax_amount, 0)`; `get_public_quote` devuelve esos tres; no hay tasa ni modo | La restricción ya sirve; falta la tasa (§6.4) |
| Contrato A-89 | `Base = 'neto' \| 'con_iva' \| null` para los montos de costo y lo cobrado en el campo; [38](38-contrato-modo-ruta.md) §6.2 exige la misma base para comparar | La calculadora comercial no tiene base | Mapear el modo a la base del precio (§6.5) |
| Modo Ruta | D-MR-6: mantener A-51; T-6 del diseño: «$46.500 + IVA · Total con IVA $55.335» | — | El ejemplo del diseño coincide exactamente con la regla de §4.3 (46.500 → 8.835 → 55.335) |

**Hallazgos del código que la propuesta corrige:**

- **H-1.** Con IVA, el documento diría «IVA» sin tasa y el total iría en la misma jerarquía que el neto.
- **H-2.** El historial mostraría el neto, no lo que paga el cliente.
- **H-3.** Sin tasa ni versión guardadas, una cotización con IVA no se puede reconstruir si la regla cambia.
- **H-4.** El enlace público no puede rotular «IVA (19 %)» porque `get_public_quote` no devuelve la tasa.
- **H-5.** `Calculator.tsx:525` dice «hasta que se verifiquen las reglas tributarias (#16)»: ese texto cambia cuando exista el selector.

---

## 3. Qué ve y hace el transportista

### 3.1 El control

Al final de la cotización, junto al precio, un control segmentado de dos opciones, **sin opción preseleccionada la primera vez**:

```
¿Cómo le muestras el precio a tu cliente?
[ Agregar IVA (19 %) ]   [ Sin agregar IVA ]
```

- **No se puede emitir sin elegir** (bloqueo con el mensaje «Elige si agregas IVA»). Así nadie emite con IVA por accidente ni cree que la app lo decidió.
- **Desde la segunda cotización** queda marcada la última elección del dispositivo, a la vista. Cambiarla es un toque. (Alternativa en D-IVA-C.)
- El rótulo del campo de precio pasa a **«Tu precio por el servicio»** y su ayuda cambia según la opción (§3.2).

### 3.2 Textos solo para el transportista (nunca llegan al cliente)

| Opción | Ayuda bajo el control | Vista previa |
|---|---|---|
| Agregar IVA | «Tu cliente verá tu precio como valor neto, más el IVA (19 %), y el total a pagar. El IVA no es ganancia tuya: lo pagas al SII cuando emites la factura o boleta.» | «Valor neto $50.000 · IVA (19 %) $9.500 · **Total $59.500**» |
| Sin agregar IVA | «Tu cliente verá este monto como precio total. Si emites factura o boleta con IVA, ese IVA sale de este monto. Elegir esta opción no significa que tu servicio esté exento de IVA.» | «**Precio total $50.000**» |

Siempre, en letra menor: «Esta app no emite facturas ni boletas ni declara impuestos. Si tienes dudas, consulta al SII o a tu contador.» (Enlace al SII: D-IVA-10 de [16](16-iva-cotizaciones.md), pendiente.)

Los textos son **borradores**: son textos legales y requieren aprobación (AGENTS §5, D-IVA-B).

### 3.3 Los resultados económicos no cambian

«Te queda después de pagar el viaje», «después de todos los costos» y «sobre lo que querías ganar» siguen usando **tu precio**. Con «Agregar IVA» ese precio es neto y el resultado es correcto. Con «Sin agregar IVA» la app **no sabe** si ese monto incluye un IVA que el transportista tendrá que pagar; por eso solo agrega el aviso de §3.2 y **no** recalcula nada. Mostrar «si incluye IVA, tu parte sería $42.017» sería un cálculo nuevo sobre el resultado y queda como decisión aparte (D-IVA-E, no recomendada ahora).

---

## 4. Tratamiento de neto, IVA y total

### 4.1 Definiciones

| Símbolo | Significado | Origen |
|---|---|---|
| `P` | Tu precio (entero, A-81) | Lo escribe el transportista |
| `t` | Tasa en puntos básicos: `1900` = 19 % | `data/tax-rules.json`, versión `dataVersion` |
| `N` | Valor neto mostrado al cliente | `P` |
| `I` | IVA mostrado | §4.3 |
| `T` | Total mostrado | `N + I` |

### 4.2 Por opción

| | Agregar IVA (19 %) | Sin agregar IVA | Histórico (`tax: null`, sin modo) |
|---|---|---|---|
| `N` | `P` | — (no se muestra) | — |
| `I` | `redondeo(P × t)` | `null` | `null` |
| `T` | `P + I` | `P` | `netPrice` |
| Cliente ve | Valor neto, IVA (19 %), **Total** | **Precio total** | **Precio total** (como hoy) |
| `client_quotes` | `net_price = P`, `tax_amount = I`, `total = P + I` | `net_price = P`, `tax_amount = null`, `total = P` | sin cambios |

La restricción `client_quotes_total_check` (`total = net_price + coalesce(tax_amount, 0)`) y el disparador de pesos enteros (`20261125130000_precio_entero.sql`) **ya cubren los dos casos sin migración**.

### 4.3 Redondeo al peso

```
I = floor((P × t + 5000) / 10000)      // t en puntos básicos (1900); P entero ≥ 0
T = P + I
```

- Es el redondeo **al peso más cercano, mitad hacia arriba**, sobre el neto del documento completo (una sola línea), igual que hoy hace `Math.round(P × 0,19)`. **[DR: P5]** confirmar que el SII calcula el IVA del DTE sobre el neto total con redondeo al entero.
- **Por qué entero:** no depende de cómo representa el computador 0,19. Se comparó con `Math.round(P * 0.19)` para todo `P` entre 0 y 20.000.000: **cero diferencias**, así que no cambia ningún resultado; solo deja la regla explícita y comprobable. Con el máximo permitido (`MAX_CLP` = 9.999.999.999) el producto es 1,9 × 10¹¹, muy por debajo de 2⁵³.
- **Nunca** se calcula el neto desde un total (opción C de [16 §7.1](16-iva-cotizaciones.md)): por diseño no hay «mi precio ya incluye IVA». Eso evita totales que no se pueden obtener desde un neto y diferencias de $1 con la factura.
- No se confunde con el redondeo de pagos en efectivo a $10 (Ley 20.956): ese se aplica al pago, no a la cotización.

### 4.4 Casos de referencia

| `P` | `I` | `T` | Nota |
|---|---|---|---|
| 0 | 0 | 0 | Borde inferior |
| 2 | 0 | 2 | 0,38 → 0 |
| 3 | 1 | 4 | 0,57 → 1 |
| 50 | 10 | 60 | 9,5 → 10 (mitad hacia arriba) |
| 149 | 28 | 177 | 28,31 → 28 |
| 150 | 29 | 179 | 28,5 → 29 |
| 46.500 | 8.835 | 55.335 | Ejemplo del diseño de Modo Ruta (T-6) |
| 50.000 | 9.500 | 59.500 | Caso típico |
| 55.000 | 10.450 | 65.450 | Ejemplo de [16](16-iva-cotizaciones.md) |
| 9.999.999.999 | 1.900.000.000 | 11.899.999.999 | Máximo admitido por `PRICE_LIMIT` |

---

## 5. Cambios exactos propuestos (para cuando se autorice programar)

> Ninguno se hace ahora. Se listan para que la aprobación sea concreta.

| # | Archivo | Cambio |
|---|---|---|
| C-1 | `data/tax-rules.json` | `dataVersion` nueva; la regla `iva-afecto-19` pasa a describir la **opción comercial** «Agregar IVA (19 %)» con `rateBp: 1900`, `verified: true` **solo** cuando el propietario apruebe con el informe **[DR]**, fuente y `verifiedAt`. Sin reglas «exenta» ni «sin documento» |
| C-2 | `src/engine/tax.ts` | `applyTax` recibe el modo: `'agregar_iva'` → §4.3 con aritmética entera; `'sin_agregar_iva'` → `tax: null`, `total = P`; regla no verificada → no se ofrece «Agregar IVA». Sin perfil tributario |
| C-3 | `src/shared/clientQuote.ts`, `JobRecord` | Campo nuevo opcional `iva`: `{ modo: 'agregar_iva', tasaBp: 1900, monto: I, reglaId, versionReglas } \| { modo: 'sin_agregar_iva', versionReglas }`. `tax` se sigue llenando igual (`{ ruleId, amount }` o `null`) para que la nube y el código actual no cambien |
| C-4 | `ClientQuote` y `CLIENT_QUOTE_KEYS` | Agregar `taxRatePct: number \| null` (19 o `null`) a la lista blanca, con su prueba de separación. Nada más del modo llega al cliente |
| C-5 | `QuoteDocument` (PDF y enlace) | Con IVA: «Valor neto», «IVA (19 %)» y **«Total a pagar»** destacado. Sin IVA: sin cambios. Leyenda A-51 en ambos |
| C-6 | `whatsappText` | Con IVA, tres líneas: «Valor neto: $50.000», «IVA (19 %): $9.500», «Total a pagar: $59.500». Sin IVA: «Precio total: $50.000», como hoy. Leyenda A-51 al final |
| C-7 | `History.tsx` | Mostrar `total` (lo que paga el cliente) y, si hay IVA, la etiqueta «+ IVA» y el neto en letra menor. Históricos: igual que hoy |
| C-8 | `jobs.ts` (`buildJobRecord`) | Reemplazar `tax: null` fijo por el resultado de `applyTax` con el modo elegido; bloquear la emisión sin modo |
| C-9 | `Calculator.tsx` | Control de §3.1, rótulo «Tu precio por el servicio» y ayudas de §3.2; quitar «hasta que se verifiquen las reglas tributarias (#16)» |
| C-10 | Modo Ruta, MR7 | La misma función compartida; el control va en el paso de margen de la cotización simple ([37 §5.8](37-plan-modo-ruta.md)) |
| C-11 | Nube (más adelante) | Columnas `tax_mode` y `tax_rate_bp` en `client_quotes` y en `get_public_quote`. **Requiere autorización de migración aparte** (MR9 o reapertura de la web). Mientras tanto, §6.4 |

No cambian: `src/engine/measures.ts`, `inputs.ts`, `rounding.ts`, el margen A-50, el precio entero A-81, el snapshot v3, `huella.js`/`VERSION_MOTOR` ni nada de A1.

---

## 6. Compatibilidad

### 6.1 PDF, enlace público y WhatsApp

Los tres salen del **mismo** `ClientQuote` (lista blanca A-29) y del mismo `formatPrecioCliente`. Una prueba compara los tres textos para cada caso de §4.4: mismo neto, IVA, total y rótulo de tasa. El PDF sigue siendo la impresión del navegador (web) o el archivo guardado con Filesystem (Android, MR7).

### 6.2 Historial

Muestra lo que paga el cliente (`total`). Los indicadores del mes de [37 §5.9](37-plan-modo-ruta.md) suman **tu precio** (`netPrice`), nunca el IVA: el IVA cotizado se puede mostrar aparte como «IVA cotizado (no es ingreso tuyo)». Sumar totales con y sin IVA mezclaría bases.

### 6.3 Snapshots

El IVA es un dato **comercial** del documento, no un dato económico interno: vive en `JobRecord` (`tax` + `iva`), no en `internal`. Los snapshots v1, v2 y v3 **no cambian** y no hace falta un v4 por esto.

### 6.4 Nube y enlace público sin migración

Hasta que exista `tax_rate_bp` en la nube, el enlace público rotula «IVA» sin tasa si `tax_amount` no es nulo. No se deduce la tasa dividiendo `tax_amount / net_price`: por el redondeo no siempre da 19. Como hoy no hay cuentas en Android (D-MR-8) y la web está suspendida, el caso no ocurre en el MVP; queda escrito para no improvisarlo.

### 6.5 Contrato A-89 y Modo Ruta

- `Base` del **precio cobrado**: «Agregar IVA» → `neto`; «Sin agregar IVA» → `null` (desconocida). **Nunca** se asume `con_iva` ni `neto` cuando el transportista no agregó IVA, porque la app no sabe si su monto lo incluye.
- La regla de equivalencia de [38 §6.2](38-contrato-modo-ruta.md) (misma base para comparar) sigue igual: un precio con base `null` no se compara automáticamente con costos en base `neto` o `con_iva`.
- Las bases de los **costos** (combustible con IVA de la boleta, etc.) no cambian: son del contrato A-89 y del crédito fiscal (P11), fuera de esta propuesta.

---

## 7. Protección de las cotizaciones anteriores

1. **Todas las cotizaciones emitidas hasta hoy tienen `tax: null`** (`jobs.ts:245` nunca escribió otra cosa). Sin campo `iva`, se tratan como **históricas**: se muestran con «Precio total», como hoy, en todos los canales.
2. **No se infiere el modo** de un histórico: no se rellena `iva` con «sin_agregar_iva» ni se migra nada. La ausencia del campo es el estado histórico (como `modalidad: null` en A-89).
3. **Un documento emitido no se recalcula.** Si cambia la tasa o la regla, sube `dataVersion`; las cotizaciones guardadas conservan `tasaBp`, `monto` y `versionReglas`, y se muestran con lo guardado.
4. Duplicar una cotización antigua crea una **nueva** y obliga a elegir el modo (o propone el último), sin tocar la original.
5. El precio histórico con decimales (A-81) sigue su regla: se muestra tal cual; un histórico así nunca tiene IVA calculado.
6. Respaldo e importación (#57, A1): un registro sin `iva` se importa igual; uno con `iva` se valida completo (modo conocido, `monto` = §4.3 con su `tasaBp`, `total = netPrice + monto`) o se rechaza entero, sin importaciones parciales.

---

## 8. Cómo evitar que «Sin agregar IVA» parezca una exención

| Riesgo | Medida |
|---|---|
| El cliente lee «sin IVA» como «exento» | El documento del cliente nunca muestra la opción elegida. Con «Sin agregar IVA» solo ve «Precio total», igual que hoy |
| Palabras con carga tributaria | Lista prohibida en todo lo que llega al cliente (PDF, enlace, WhatsApp): «exento», «exenta», «sin IVA», «no afecto», «libre de IVA», «neto» (esta última solo con IVA agregado). Prueba automática sobre los tres canales |
| El transportista cree que la app decidió | Sin preselección la primera vez y texto «Elegir esta opción no significa que tu servicio esté exento de IVA» |
| Etiqueta del control | **«Sin agregar IVA»** describe una acción de la app, no una condición del servicio. Es mejor que «Sin IVA» (D-IVA-A) |
| Opción «exento» | No se ofrece. Una exención real (flete internacional, art. 12 E N° 2) está fuera del producto; quien la tenga debe pedirla al contador |
| Precio a consumidor final | Con «Agregar IVA», el total con IVA es la cifra destacada (art. 30 Ley 19.496). Con «Sin agregar IVA», «Precio total» ya es el total |

---

## 9. Decisiones tributarias todavía no resueltas

Requieren el informe **[DR]** y, donde se indica, un contador. Ninguna bloquea aprobar el diseño; algunas bloquean activar `verified: true`.

| ID | Pregunta | Bloquea | Fuente |
|---|---|---|---|
| T-1 | ¿Tasa vigente 19 % en el texto actual del art. 14 DL 825? | Activar | [DR] |
| T-2 | Regla oficial de redondeo del IVA en factura y boleta electrónica (por documento o por línea, mitad hacia arriba) | Activar | [DR], contador (P5) |
| T-3 | ¿El art. 30 de la Ley 19.496 exige el total con impuestos también en un presupuesto o cotización a una persona? | Textos de §3.2 | [DR] (pregunta 5 de [18](18-encargo-deep-research-iva.md)) |
| T-4 | Fletero sin inicio de actividades que elige «Sin agregar IVA»: ¿algún texto adicional para él (nunca para el cliente)? | Textos | [DR], contador (P4) |
| T-5 | Renta presunta y Pro Pyme: ¿afectos a IVA igual que el régimen general? | Nada del selector (no hay perfil) | Contador (P1) |
| T-6 | Servicios accesorios (peonetas, embalaje, espera): ¿mismo IVA que el flete? Hoy la cotización tiene un solo precio | Nada mientras haya un solo precio | [DR], contador (P9) |
| T-7 | Momento del débito fiscal y anticipos | Nada de la cotización | [DR], contador (P6) |
| T-8 | Retención o cambio de sujeto en casos especiales | Nada de la cotización | [DR], contador (P7) |
| T-9 | Crédito fiscal del combustible y recuperación del impuesto específico | Base de los **costos** (A-89), no el selector | [DR], contador (P11) |
| T-10 | ¿Mostrar el RUT del emisor? | No (recomendado: no por defecto) | D-IVA-7 de [16](16-iva-cotizaciones.md) |
| T-11 | ¿Qué hacer si la tasa cambia por ley? | Procedimiento | Propuesta: nueva `dataVersion`, históricos intactos (§7.3) |

---

## 10. Decisiones que se piden al propietario

| ID | Decisión | Recomendación |
|---|---|---|
| D-IVA-A | Rótulos del control | **«Agregar IVA (19 %)» / «Sin agregar IVA»**. Reemplaza el literal «Sin IVA» de D-7 (#37, 20-11) |
| D-IVA-B | Textos de §3.2 y del documento («Valor neto», «IVA (19 %)», «Total a pagar», leyenda A-51) | Aprobar como borrador; fijar tras el informe [DR] |
| D-IVA-C | Valor inicial del control | Sin preselección la primera vez; después, la última elección del dispositivo, visible |
| D-IVA-D | Regla de redondeo §4.3 y guardar modo, tasa y versión (§5 C-3) | Aprobar; confirmar T-2 con el informe |
| D-IVA-E | ¿Mostrar «si incluye IVA, tu parte sería…» con «Sin agregar IVA»? | **No por ahora**: solo el aviso de texto, sin cálculo nuevo |
| D-IVA-F | ¿Dónde se implementa primero? | Con MR7 (cotización de Modo Ruta), cuando MR7 esté autorizado; la web sigue congelada; la nube con MR9 |
| D-IVA-G | Perfil tributario y tipo de cliente de [16](16-iva-cotizaciones.md) (D-IVA-5, D-IVA-6) | **Descartar** para el MVP: el selector por cotización los reemplaza |

Al aprobar se registra literalmente en #43 y en [07](07-decisiones.md), como siempre. Aprobar el diseño **no** activa `verified: true` ni autoriza programar.

---

## 11. Casos de aceptación

Para la implementación futura. Cada caso corre en las pruebas unitarias del motor y de `clientQuote`, y los marcados (e2e) también en teléfono.

### Cálculo

| ID | Dado | Entonces |
|---|---|---|
| CA-01 | Cada fila de §4.4 con «Agregar IVA» | `I` y `T` exactamente iguales a la tabla |
| CA-02 | `P` entre 0 y 20.000.000 | La fórmula entera de §4.3 coincide con `Math.round(P × 0,19)` |
| CA-03 | «Sin agregar IVA», `P = 50.000` | `tax = null`, `total = 50.000`, `iva.modo = 'sin_agregar_iva'` |
| CA-04 | Precio con decimales en cualquier modo | Se rechaza (A-81); nunca se redondea |
| CA-05 | La regla `iva-afecto-19` con `verified: false` | «Agregar IVA» no se ofrece; solo existe «Sin agregar IVA» con su aviso |
| CA-06 | Cualquier modo | Costo, precio sugerido y «te queda» idénticos a los de hoy para el mismo `P` (regresión comercial de Codex) |

### Interfaz del transportista

| ID | Dado | Entonces |
|---|---|---|
| CA-07 | Primera cotización del dispositivo, sin elegir modo (e2e) | No se puede emitir; se ve «Elige si agregas IVA» |
| CA-08 | Segunda cotización | Queda marcada la elección anterior, visible antes de emitir |
| CA-09 | «Sin agregar IVA» elegido | Se ve el aviso «…no significa que tu servicio esté exento de IVA» |
| CA-10 | Cambiar de modo antes de emitir | La vista previa cambia en el acto; el precio escrito no cambia |

### Lo que ve el cliente

| ID | Dado | Entonces |
|---|---|---|
| CA-11 | «Agregar IVA», `P = 50.000` | PDF, enlace y WhatsApp muestran «Valor neto $50.000», «IVA (19 %) $9.500» y «Total a pagar $59.500», con el total destacado en PDF y enlace |
| CA-12 | «Sin agregar IVA», `P = 50.000` | Los tres canales muestran solo «Precio total $50.000», idéntico al de hoy |
| CA-13 | Ambos modos | Los tres canales llevan «Esta cotización no es factura ni boleta.» |
| CA-14 | Ambos modos | Ningún canal contiene «exento», «exenta», «sin IVA», «no afecto» ni «libre de IVA»; «neto» solo aparece con IVA agregado |
| CA-15 | Ambos modos | El cliente nunca ve el nombre del modo, la versión de la regla, costos ni margen (lista blanca A-29) |
| CA-16 | Para cada caso de §4.4 | Los tres canales coinciden carácter a carácter en neto, IVA, total y tasa |

### Historial, registros y anteriores

| ID | Dado | Entonces |
|---|---|---|
| CA-17 | Cotización con IVA en el historial | Se ve el total ($59.500), la etiqueta «+ IVA» y el neto en letra menor |
| CA-18 | Cotización histórica (`tax: null`, sin `iva`) | Historial, PDF, enlace y WhatsApp idénticos byte a byte a los de hoy |
| CA-19 | Se cambia la tasa en `tax-rules.json` (nueva `dataVersion`) | Las cotizaciones guardadas muestran su tasa y su monto originales |
| CA-20 | Guardado en la nube (cuando exista) | `total = net_price + coalesce(tax_amount, 0)` se cumple en ambos modos; sin `tax_rate_bp`, el enlace dice «IVA» sin inventar la tasa |
| CA-21 | Importar un respaldo con `iva` incoherente (`monto` ≠ §4.3 o `total` ≠ neto + monto) | Se rechaza el lote completo, sin escrituras parciales |
| CA-22 | Importar un respaldo antiguo sin `iva` | Se importa y se muestra como histórico |
| CA-23 | Indicadores del mes con cotizaciones de ambos modos | Suman `netPrice`; el IVA aparece aparte, nunca como ingreso |
| CA-24 | Duplicar una cotización histórica | La copia pide o propone el modo; la original no cambia |

---

## 12. Siguiente paso

1. Tomas entrega el informe de Deep Research; Claude completa los puntos **[DR]** y ajusta §8–§9 si el informe contradice algo.
2. Revisión documental de GPT (y de Codex para los casos CA-01 a CA-06 y CA-16).
3. Aprobación de D-IVA-A a D-IVA-G, registrada en #43 y [07](07-decisiones.md).
4. La implementación queda para la etapa que se autorice (recomendado: MR7), nunca dentro de A1.
