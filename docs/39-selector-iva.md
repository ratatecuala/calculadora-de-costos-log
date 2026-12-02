# 39 · Selector «Agregar IVA / Sin agregar IVA» en la cotización (#37, D-7)

**Versión:** 2.2 · **Fecha:** 02-12-2026 (hora de Chile) · **Estado:** **Diseño APROBADO (A-103, 02-12-2026): D-IVA-A a D-IVA-J.** Implementación **no autorizada**. Solo documentación.
**Retoma:** [#16](https://github.com/ratatecuala/calculadora-de-costos-log/issues/16), [#37](https://github.com/ratatecuala/calculadora-de-costos-log/issues/37), [16](16-iva-cotizaciones.md), [18](18-encargo-deep-research-iva.md), A-51, A-54, D-7, [D-MR-6](37-plan-modo-ruta.md#8-decisiones-pendientes-del-propietario) y el contrato A-89 ([32](32-diseno-modalidades-a89.md), `src/shared/campo/tipos.ts`).
**Informe de Deep Research (A-54):** [IVA en cotizaciones de fletes livianos, 18-11-2026](https://github.com/ratatecuala/calculadora-de-costos-log/blob/47b4a3f0d0f5c499fac882d59c9c462171a3dd1f/docs/investigaciones/2026-11-18-iva-fletes.md) (archivo documental del PR #70, enlazado por SHA; en este documento, «DR»).
**Se complementa con:** [40 · Cotización flexible](40-cotizacion-flexible.md): cómo se forma «tu precio» antes de aplicar el IVA. Los dos forman una sola propuesta comercial.
**Revisión incorporada:** [GPT sobre `f84c9e4`](https://github.com/ratatecuala/calculadora-de-costos-log/pull/71#issuecomment-7350733904) (§13).
**No autoriza:** programar, cambiar `data/tax-rules.json` ni marcar reglas `verified: true`, textos de la interfaz, fórmulas, márgenes, migraciones ni Supabase; intervenir A1 (PR #67); iniciar MR1 o MR7; desplegar ni fusionar. Se conservan A-51, A-89, A-101 y A-102.

> **Advertencia.** No es asesoría tributaria ni legal. La app no emite documentos tributarios ni decide si un servicio lleva IVA: presenta el precio según lo que elige el transportista.

---

## 1. Resumen

1. **Un solo control por cotización, con dos opciones:** **«Agregar IVA (19 %)»** y **«Sin agregar IVA»**. Sin perfil tributario, sin tipo de cliente y sin opción «exento». El DR recomienda no decidir el IVA por el régimen de renta, y el selector no lo hace.
2. **El número que escribe el transportista sigue siendo el que usa el motor** (A-50 y A-89 intactas). Lo que cambia es **cómo se rotula** el resultado: con «Sin agregar IVA» la base del precio es desconocida y la app no presenta el saldo como ganancia cierta (§3.3).
3. **Agregar IVA:** valor neto = tu precio; IVA calculado una vez sobre el neto del documento con una **convención de la app** (redondeo al peso, mitad hacia arriba, en enteros), que no se presenta como regla legal; total = neto + IVA, destacado.
4. **Sin agregar IVA:** el cliente ve exactamente lo de hoy (A-51): «Precio total» y la leyenda. Ninguna etiqueta generada por la app dice «sin IVA», «exento», «no afecto» ni «neto».
5. **Fuente única:** el campo nuevo `iva` del registro manda; `tax` queda como espejo derivado y validado para el código y la base actuales. Las cotizaciones anteriores (todas con `tax: null`) no se tocan.
6. **Solo local al principio.** Una cotización con IVA **no** se sincroniza, comparte por enlace ni exporta a un canal que pierda el modo, la tasa o la versión, hasta que exista la migración autorizada (§6.4).

---

## 2. Contraste: decisiones, informe y código

### 2.1 Lo que dice el informe (T-1 a T-9 de la versión 1)

| ID | Pregunta | Respuesta del DR | Nivel | Efecto en el selector |
|---|---|---|---|---|
| T-1 | ¿Tasa 19 %? | Sí; el flete terrestre nacional está afecto al 19 % (DL 825 arts. 2 N° 2, 8 y 14; código 492300 del SII «Afecto a IVA: Sí»). GPT además verificó la [FAQ SII 001_130_0572](https://www.sii.cl/preguntas_frecuentes/impuestos_mensuales/001_130_0572.htm) | Texto legal + criterio SII | «19 %» en el rótulo, con fuente en la regla |
| T-2 | ¿Redondeo oficial? | El IVA se calcula **a nivel de documento** sobre el monto neto (formato DTE y boletas v4.1). **No** hay regla oficial literal de «mitad hacia arriba» | Criterio técnico; vacío | Convención comercial propia, declarada como tal (§4.3, D-IVA-D) |
| T-3 | ¿Art. 30 Ley 19.496 en una cotización? | Obliga a informar el precio total con impuestos; su aplicación a una cotización personalizada es **interpretación prudente**. Recomienda «Total a pagar (IVA incluido)» destacado, con desglose opcional | Texto legal + interpretación | Total destacado con IVA (§5 C-5) |
| T-4 | ¿Sin inicio de actividades? | No hay «exención por informalidad»; la BTE y la factura de compra **no** proceden automáticamente. Recomienda una advertencia, no una decisión automática | Criterio SII + interpretación | El selector no pregunta por la situación; ver D-IVA-H |
| T-5 | ¿Renta presunta y Pro Pyme? | No eximen: el régimen de renta no cambia la afectación del flete | Interpretación derivada de normas | Confirma que no hace falta perfil |
| T-6 | ¿Peonetas, embalaje y espera? | Se analizan por separado si son individualizables (Circular 26/2021); si todas son afectas, el resultado práctico es 19 % sobre todas | Texto legal + criterio SII | Hoy hay un solo precio: sin efecto. Las prestaciones mixtas futuras no se generalizan (U-4) |
| T-7 | ¿Débito y anticipos? | Se devenga al emitir el documento o al percibir la remuneración (arts. 9 a) y 55); un anticipo imputable al precio es percepción | Texto legal + interpretación | Fuera del selector; corrige el texto de ayuda (§3.2) |
| T-8 | ¿Retención o cambio de sujeto? | No existe para el flete como categoría (FAQ 001_130_1204, actualizada 13-06-2025) | Criterio SII | Sin efecto |
| T-9 | ¿Crédito fiscal del combustible e impuesto específico? | El IVA del diésel puede ser crédito fiscal (art. 23); la recuperación del específico (Ley 19.764) exige PBV ≥ 3.860 kg, distinto del crédito de IVA | Texto legal + criterio SII | Afecta la **base de los costos** (A-89), no el selector; ver §3.3 |

Además, el DR confirma que una **leyenda** como «no es factura ni boleta» no es obligatoria por norma, pero es prudente (A-51 se mantiene), y que el flete **internacional** Chile↔exterior es el caso exento, fuera del producto.

### 2.2 Código actual

Punta de `claude/determined-volta-q9xvli`; `claude/modo-ruta-plan` no cambia el código.

| Tema | Código | Brecha |
|---|---|---|
| IVA automático | `data/tax-rules.json`: `iva-afecto-19` con `verified: false`; `jobs.ts:245` emite siempre `tax: null` | Ninguna (A-28) |
| Sin IVA | `QuoteDocument` y `whatsappText`: «Precio total» + `QUOTE_LEGAL_NOTICE` | Ninguna (A-51) |
| Con IVA | Rama inalcanzable: «Neto / IVA / Total» y «Neto $X + IVA $Y = Total $Z» | **H-1** sin tasa ni total destacado |
| Historial | `History.tsx:70` muestra `netPrice` | **H-2** no muestra lo que paga el cliente |
| Registro | `JobRecord.tax = { ruleId, amount }` | **H-3** sin modo, tasa ni versión |
| Nube y enlace | `client_quotes` (`net_price`, `tax_amount`, `total`, con `total = net_price + coalesce(tax_amount, 0)`); `get_public_quote` sin tasa; los RPC de guardado copian columnas fijas de `jobs` | **H-4** la nube perdería el modo, la tasa y la versión |
| Texto | `Calculator.tsx:525` «…hasta que se verifiquen las reglas tributarias (#16)» | **H-5** cambia con el selector |
| Rentabilidad | «Te queda…» compara `chosenPrice` con costos sin base declarada | **H-6** con «Sin agregar IVA» el saldo puede incluir IVA ajeno (§3.3) |
| Límites | `PRICE_LIMIT` = `MAX_CLP` (9.999.999.999) para el precio; `net_price < 1e10` en la base; `total` sin tope | **H-7** el total con IVA puede superar `MAX_CLP` (§4.5) |

---

## 3. Qué ve y hace el transportista

### 3.1 El control

Al final de la cotización, junto al precio:

```
¿Cómo le muestras el precio a tu cliente?
[ Agregar IVA (19 %) ]   [ Sin agregar IVA ]
```

- **Primera cotización del dispositivo y toda cotización duplicada:** ninguna opción marcada. No se puede emitir sin elegir («Elige si agregas IVA»).
- **Desde la segunda:** la última elección aparece **como sugerencia visible**, no como consentimiento. El resumen previo a emitir repite el modo («Con IVA agregado: total $59.500» o «Sin agregar IVA: precio total $50.000») y el botón final lo nombra («Emitir con IVA» / «Emitir sin agregar IVA»).
- **Regla no disponible** (sin verificar, retirada o tasa inválida) o modo recordado que ya no existe: «Agregar IVA» se muestra desactivado con su motivo, la sugerencia se descarta y el usuario debe tocar «Sin agregar IVA» expresamente. **Nunca** se emite como «Sin agregar IVA» por omisión.
- **Borrador restaurado** sin modo o con un modo que ya no es válido: se pide elegir de nuevo.
- El campo de precio pasa a **«Tu precio por el servicio»**, con ayuda según la opción (§3.2).

### 3.2 Textos solo para el transportista (nunca llegan al cliente)

| Opción | Ayuda bajo el control | Vista previa |
|---|---|---|
| Agregar IVA | «Tu cliente verá tu precio como valor neto, más el IVA (19 %), y el total a pagar. El IVA no forma parte de tu ingreso neto: debes declararlo y pagarlo según tu situación tributaria.» | «Valor neto $50.000 · IVA (19 %) $9.500 · **Total a pagar $59.500**» |
| Sin agregar IVA | «Tu cliente verá este monto como precio total. Si tu servicio lleva IVA, ese IVA está dentro de este monto y no es ingreso tuyo. Elegir esta opción no significa que tu servicio esté exento de IVA.» | «**Precio total $50.000**» |

Siempre, en letra menor: «Esta app no emite facturas ni boletas ni declara impuestos. Si tienes dudas, consulta al SII o a tu contador.» El texto de «Agregar IVA» reemplaza el de la versión 1 («lo pagas al SII cuando emites»), que confundía devengo con pago e ignoraba el crédito fiscal (T-7, T-9).

Los textos son **borradores** con fuente en el DR; requieren aprobación (AGENTS §5, D-IVA-B).

### 3.3 Rentabilidad: misma fórmula, rótulo según la base

La fórmula de A-50 y A-89 **no cambia** y no se agrega ningún cálculo nuevo. Lo que cambia es cómo se rotula el saldo según la **base del precio** y la **base de los costos** (A-89, `Base = 'neto' | 'con_iva' | null`):

| Base del precio | Base de los costos | Rótulo de «Te queda…» | Entra en indicadores agregados |
|---|---|---|---|
| `neto` («Agregar IVA») | `neto` | Como hoy: «Te queda después de pagar el viaje» | Sí, grupo «neto» |
| `neto` | `con_iva` o `null` (o mezcla) | «Bases de IVA no comparables: tus costos incluyen IVA o no indicaste su base» | No como rentabilidad comparable; se cuenta como cobertura incompleta |
| `null` («Sin agregar IVA») | cualquiera | **«Saldo estimado · IVA no determinado: si tu precio incluye IVA, te queda menos.»** | No como rentabilidad comparable; aparte, como «base no determinada» |

Ejemplo del revisor: precio $50.000 «Sin agregar IVA» y costos netos $45.000. Hoy la app diría «te queda $5.000». Si el servicio está afecto, el neto aproximado es $42.017 y en realidad hay una pérdida de $2.983. La propuesta **no** calcula esos $42.017 (sería una fórmula nueva, D-IVA-E). Solo deja de presentar los $5.000 como ganancia cierta y los rotula «Saldo estimado · IVA no determinado», sin alertas concluyentes sobre rentabilidad ([40 §5.1](40-cotizacion-flexible.md)).

La calculadora comercial actual no pide la base de los costos. Mientras no la pida, se trata como `null`: con «Agregar IVA» el saldo se rotula «Bases de IVA no comparables» salvo que el usuario declare costos netos. Pedir esa base es una decisión aparte (D-IVA-I).

---

## 4. Neto, IVA y total

### 4.1 Definiciones

| Símbolo | Significado | Origen |
|---|---|---|
| `P` | Tu precio, entero (A-81) | Lo escribe el transportista |
| `t` | Tasa en puntos básicos: `1900` = 19 %; entero entre 0 y 10.000 | Regla versionada de `data/tax-rules.json` |
| `I` | IVA mostrado | §4.3 |
| `T` | Total mostrado | `P + I` (con IVA) o `P` (sin agregar) |

### 4.2 Por opción

| | Agregar IVA (19 %) | Sin agregar IVA | Histórico (`tax: null`, sin `iva`) |
|---|---|---|---|
| Base del precio (A-89) | `neto` | `null` | `null` |
| `I` | §4.3 | `null` | `null` |
| `T` | `P + I` | `P` | `netPrice` |
| Cliente ve | Valor neto, IVA (19 %), **Total a pagar** | **Precio total** | **Precio total** (como hoy) |
| Espejo `tax` | `{ ruleId, amount: I }` | `null` | `null` |

### 4.3 Redondeo: convención de la app

```
I = floor((P × t + 5000) / 10000)      // P entero ≥ 0; t entero en puntos básicos
T = P + I
```

- **Qué respalda el DR:** el IVA se calcula **una vez sobre el neto del documento**, no por línea (formato DTE y boletas v4.1).
- **Qué no respalda:** que el desempate sea «mitad hacia arriba». El DR no encontró esa regla en fuentes oficiales. Por eso se propone como **convención comercial verificable de la cotización**: cifras en pesos enteros, predecibles, iguales en todos los canales y documentadas. **No** se presenta como el cálculo legal de la factura. El documento tributario lo emite el transportista con su sistema, que podría calcular distinto; la app no afirma de cuánto puede ser la diferencia.
- Se aplica el mismo desempate que hoy usa `Math.round`: se comparó para todo `P` entre 0 y 20.000.000, con **cero diferencias**.
- **Seguridad numérica:** con `P` ≤ `MAX_CLP` y `t` ≤ 10.000, `P × t + 5000` ≤ 1,0 × 10¹⁴, por debajo de 2⁵³ ≈ 9 × 10¹⁵. (La versión 1 decía 1,9 × 10¹¹: era `P × 19`; con puntos básicos y 19 % el producto llega a 1,9 × 10¹³.)
- Nunca se calcula el neto desde un total: no existe «mi precio ya incluye IVA».
- Activar la regla (`verified: true`) es una **decisión aparte** de aprobar esta convención (D-IVA-D).

### 4.4 Casos de referencia

| `P` | `I` | `T` | Nota |
|---|---|---|---|
| 0 | 0 | 0 | Borde inferior |
| 2 | 0 | 2 | 0,38 → 0 |
| 3 | 1 | 4 | 0,57 → 1 |
| 50 | 10 | 60 | 9,5 → 10: desempate de la convención |
| 149 | 28 | 177 | 28,31 → 28 |
| 150 | 29 | 179 | 28,5 → 29: desempate de la convención |
| 46.500 | 8.835 | 55.335 | Ejemplo del diseño de Modo Ruta (T-6 de [37](37-plan-modo-ruta.md)) |
| 50.000 | 9.500 | 59.500 | Caso típico |
| 100.000 | 19.000 | 119.000 | Ejemplo del DR |
| 8.403.361.344 | 1.596.638.655 | 9.999.999.999 | Máximo con IVA (§4.5) |
| 8.403.361.345 | — | — | **Se rechaza**: el total superaría `MAX_CLP` |

### 4.5 Límites

- Tope propuesto: **`T` ≤ `MAX_CLP` (9.999.999.999) en ambos modos.** Con «Agregar IVA», el precio máximo efectivo se **calcula desde la tasa de la regla**: el mayor `P` con `P + I(P, t)` ≤ `MAX_CLP`. Con 19 % da **8.403.361.344**; con otra tasa, otro valor, sin fijarlo en el código. Por encima se **rechaza** con el mensaje «Con el IVA, el total supera el máximo permitido ($9.999.999.999)». No se trunca ni se redondea.
- Se valida en el borde del documento (`buildJobRecord`), como A-81, y se vuelve a validar al importar.
- La base actual acepta `total` sin tope, `net_price < 1e10` y enteros (trigger `precio_entero`). El tope de la app es más estricto, así que no hay conflicto. Una migración futura (C-11) agregaría `total <= 9999999999`.
- `formatPrecioCliente` (Intl, es-CL) muestra esos valores sin pérdida.
- Tasa: entero en puntos básicos entre 0 y 10.000. Un valor fuera de rango, decimal o ausente deja la regla **no disponible** (§3.1).

---

## 5. Cambios exactos propuestos (cuando se autorice programar)

> Ninguno se hace ahora.

| # | Archivo | Cambio |
|---|---|---|
| C-1 | `data/tax-rules.json` | `dataVersion` nueva. `iva-afecto-19` con `rateBp: 1900`, fuentes del DR (art. 14 DL 825, catálogo 492300, FAQ 001_130_0572), `rounding: 'documento-mitad-arriba-convencion-app'`. `verified: true` **solo** con aprobación expresa aparte |
| C-2 | `src/engine/tax.ts` | `applyTax(P, modo, regla)`: `'agregar_iva'` → §4.3 con validación de tasa y del tope §4.5; `'sin_agregar_iva'` → `I = null`, `T = P`; sin modo o regla inválida → **error**, nunca «sin IVA» por omisión |
| C-3 | `JobRecord` | Campo nuevo `iva` (**fuente única**), dentro del bloque comercial `comercial.iva` compartido con la forma de precio de [40 §6.1](40-cotizacion-flexible.md): `{ v: 1, modo: 'agregar_iva', tasaBp, monto, total, reglaId, versionReglas }` o `{ v: 1, modo: 'sin_agregar_iva', versionReglas }`. `tax` se deriva de `iva` al guardar y se valida cruzado al leer (§6.3) |
| C-4 | `ClientQuote` y `CLIENT_QUOTE_KEYS` | Agregar `taxRatePct: number \| null`, con su prueba de separación. Nada más del modo llega al cliente |
| C-5 | `QuoteDocument` (PDF y enlace) | Con IVA: «Valor neto», «IVA (19 %)» y **«Total a pagar (IVA incluido)»** destacado. Sin agregar: sin cambios. Leyenda A-51 en ambos |
| C-6 | `whatsappText` | Con IVA: «Valor neto: $50.000», «IVA (19 %): $9.500», «Total a pagar (IVA incluido): $59.500». Sin agregar: «Precio total: $50.000». Leyenda A-51 |
| C-7 | `History.tsx` | Mostrar `T` con la etiqueta «IVA incluido» (no «+ IVA», que sugiere sumarlo otra vez) y el neto en letra menor si corresponde. Históricos: igual que hoy |
| C-8 | `jobs.ts` (`buildJobRecord`) | `tax: null` fijo → `applyTax` con el modo; bloquear sin modo y por encima del tope |
| C-9 | `Calculator.tsx` | Control y resumen de §3.1, ayudas de §3.2, rótulos de saldo de §3.3; quitar «hasta que se verifiquen las reglas tributarias (#16)» |
| C-10 | Repositorios y canales | Bloqueo de sincronización, enlace y exportación de registros con `iva` hacia destinos sin soporte (§6.4) |
| C-11 | Nube (más adelante) | Columnas `tax_mode`, `tax_rate_bp`, `tax_rules_version` en `client_quotes` y `jobs`; RPC de guardado y `get_public_quote` actualizados; `total <= 9999999999`. **Requiere autorización de migración** |
| C-12 | Modo Ruta, MR7 | La misma función compartida en el paso de margen ([37 §5.8](37-plan-modo-ruta.md)); MR7 sigue sin autorizar |

No cambian: `measures.ts`, `inputs.ts`, `rounding.ts`, las fórmulas de A-50 y A-89, A-81, los snapshots v1 a v3, `huella.js`/`VERSION_MOTOR` ni nada de A1.

---

## 6. Compatibilidad

### 6.1 PDF, enlace y WhatsApp

Los tres salen del mismo `ClientQuote` (lista blanca A-29) y de `formatPrecioCliente`. Las pruebas comparan, canal por canal, **los importes y las etiquetas** (neto, IVA, tasa, total y leyenda), no los bytes, porque los formatos son distintos.

### 6.2 Historial e indicadores

- El historial muestra lo que paga el cliente (`T`).
- Los indicadores ([37 §5.9](37-plan-modo-ruta.md)) **nunca suman bases distintas**. Se separan: cotizado, cobrado y pagado (A-89); y dentro de cada uno, el grupo `neto` (con IVA agregado) y el grupo «base no determinada» (sin agregar IVA e históricos). El IVA cotizado se muestra aparte («IVA cotizado: no es ingreso tuyo»). Sumar `netPrice` de todos los modos, como proponía la versión 1, mezclaba bases y se retira.

### 6.3 Registro, snapshots y lectores

| Situación | Tratamiento |
|---|---|
| `iva` ausente, `tax: null` | Histórico: «Precio total», sin inferir modo |
| `iva` ausente, `tax` no nulo | No existe hoy (`jobs.ts` nunca lo escribió). Si apareciera, se muestra con lo guardado («Neto / IVA / Total», sin tasa inventada) y no se reescribe |
| `iva` presente | Manda `iva`. Se exige `tax` coherente (`amount = monto`, `ruleId = reglaId`) o `null` si `modo = 'sin_agregar_iva'`. Si no coincide, el registro se marca **inconsistente**: no se muestra ni se comparte como válido y se avisa al dueño |
| Snapshots internos v1, v2, v3 (y un v4 futuro de A-89) | Sin cambios: el IVA es un dato comercial del documento, no del cálculo interno |
| Borrador | Guarda el modo elegido; al restaurar se revalida (§3.1) |
| Duplicado | Copia los datos comerciales **sin** el modo; hay que elegirlo |
| Lector antiguo (una versión anterior de la app) | Ignora `iva` y lee `tax`, que tiene los mismos importes; mostraría «IVA» sin tasa. Por eso C-10 impide que un registro con `iva` llegue a un lector antiguo por la nube; en el mismo teléfono no hay bajada de versión prevista |

### 6.4 Canales que hoy perderían datos

Hoy la nube y el enlace público **no** guardan el modo, la tasa ni la versión: los RPC copian columnas fijas y `get_public_quote` devuelve solo `net_price`, `tax_amount` y `total`. Por eso:

- **Entrega inicial solo local** (Android, MR7, sin cuentas por D-MR-8).
- Un registro con `iva.modo = 'agregar_iva'` **no** se sincroniza, no genera enlace público y no se copia de local a la nube hasta que C-11 esté autorizada y probada. La app lo dice: «Esta cotización con IVA se guarda solo en este teléfono por ahora». El PDF y WhatsApp sí funcionan, porque salen del registro local completo.
- Un registro con `sin_agregar_iva` tampoco se sincroniza mientras la nube pierda `iva` (sí conservaría los importes, pero un lector lo vería como histórico). Es la opción más simple y coherente.
- **Nunca** se deduce la tasa como `tax_amount / net_price`.
- La copia local → nube existente (`migration.ts`, A-68) se amplía para **diferir** estos registros, igual que hoy difiere los que requieren I-2.

### 6.5 Contrato A-89 y Modo Ruta

- Base del precio cobrado: «Agregar IVA» → `neto`; «Sin agregar IVA» → `null`. Nunca se asume `con_iva`.
- La equivalencia de [38 §6.2](38-contrato-modo-ruta.md) (misma base para comparar) queda igual; §3.3 la aplica también al saldo de la cotización.
- La base de los **costos** (combustible con IVA de la boleta, crédito fiscal según T-9) sigue siendo del contrato A-89 y no cambia aquí.

---

## 7. Protección de las cotizaciones anteriores

1. Todas las cotizaciones emitidas hasta hoy tienen `tax: null` y no tienen `iva`: son **históricas** y se muestran con «Precio total» en todos los canales, con los mismos importes y etiquetas que hoy.
2. No se infiere el modo de un histórico ni se migra nada (como `modalidad: null` en A-89).
3. Un documento emitido no se recalcula. Si cambia la tasa o la regla, sube `dataVersion` y cada registro conserva `tasaBp`, `monto`, `total` y `versionReglas`.
4. Duplicar crea una cotización nueva y exige elegir el modo; la original no cambia.
5. Precio histórico con decimales (A-81): se muestra tal cual y nunca tiene IVA calculado.
6. Importación de respaldos (#57, A1): validación del lote completo antes de escribir. Un registro sin `iva` entra como histórico. Uno con `iva` exige versión conocida, modo válido, tasa en rango, `monto` según §4.3, `total = netPrice + monto`, tope §4.5 y coherencia con `tax`. Si algo falla, se rechaza el lote entero, sin escrituras parciales. Esto se prueba en la matriz completa de §11 (local, borrador, duplicado, importación, local → nube y lector antiguo), no con una sola prueba aislada.

---

## 8. Cómo evitar que «Sin agregar IVA» parezca una exención

| Riesgo | Medida |
|---|---|
| El cliente lee «sin IVA» como «exento» | El documento nunca muestra el nombre de la opción. Con «Sin agregar IVA» el cliente solo ve «Precio total», como hoy |
| Etiquetas con carga tributaria | Las **etiquetas que genera la app** en PDF, enlace y WhatsApp nunca dicen «exento», «exenta», «sin IVA», «no afecto» ni «libre de IVA», y «neto» solo aparece con IVA agregado. **No** se filtran los textos libres del usuario (servicio, condiciones) |
| El transportista cree que la app decidió | Sin preselección al empezar ni al duplicar, resumen con el modo y aviso «no significa que tu servicio esté exento» |
| Etiqueta del control | «Sin agregar IVA» describe una acción de la app, no una condición del servicio |
| Opción «exento» | No se ofrece. El único caso exento del DR (flete internacional) está fuera del producto |
| Precio a consumidor final | Con IVA, el total con IVA incluido es la cifra destacada (art. 30, T-3). Sin agregar, «Precio total» ya es el total |
| Saldo engañoso | §3.3: con base desconocida, el saldo se rotula «Saldo estimado · IVA no determinado», sin alertas concluyentes |

---

## 9. Decisiones tributarias todavía no resueltas

| ID | Tema | Estado tras el DR | Bloquea |
|---|---|---|---|
| U-1 | Desempate «mitad hacia arriba» | Sin regla oficial; se propone como convención de la app | Activar (D-IVA-D) |
| U-2 | Persona sin inicio de actividades | No exime y no hay documento automático; el DR sugiere una advertencia | Texto (D-IVA-H) |
| U-3 | Anticipo como garantía reembolsable frente a abono al precio | Para contador | Nada del selector |
| U-4 | Partidas separadas con tratamiento propio | Hoy hay un solo precio. Si se separan, no se generaliza el tratamiento: requiere diseño y revisión tributaria propios (Circular 26/2021) | Diseño futuro |
| U-5 | Proporcionalidad del crédito fiscal con actividades afectas y exentas | Para contador | Base de costos (A-89) |
| U-6 | Recuperación del impuesto específico (PBV ≥ 3.860 kg, escala vigente hasta 31-12-2026) | No aplica a la mayoría de los vehículos livianos | Costos, no selector |
| U-7 | ¿Mostrar el RUT del emisor? | Sin cambio: no por defecto (D-IVA-7 de [16](16-iva-cotizaciones.md)) | Nada |
| U-8 | Cambio de la tasa por ley | Nueva `dataVersion`; históricos intactos (§7.3) | Procedimiento |
| U-9 | Res. Ex. SII 144/2026 (guías y traslado desde 01-11-2026) | Solo si la app evoluciona a documentación logística | Nada hoy |

---

## 10. Decisiones que se piden al propietario

| ID | Decisión | Recomendación |
|---|---|---|
| D-IVA-A | Rótulos del control | **«Agregar IVA (19 %)» / «Sin agregar IVA»**, en lugar del literal «Sin IVA» de D-7 |
| D-IVA-B | Textos de §3.2, §3.3 y del documento («Valor neto», «IVA (19 %)», «Total a pagar (IVA incluido)», leyenda A-51) | Aprobar como borrador |
| D-IVA-C | Valor inicial del control | Ninguno al empezar ni al duplicar; después, sugerencia visible confirmada en el resumen y en el botón |
| D-IVA-D | Redondeo §4.3 como **convención comercial de la app**, separado de activar `verified: true` | Aprobar la convención; activar después con su propia decisión |
| D-IVA-E | ¿Calcular «si incluye IVA, tu parte sería…»? | **No por ahora**: es una fórmula nueva; solo rótulos (§3.3) |
| D-IVA-F | Dónde se implementa primero | Con MR7, cuando se autorice, **solo local**; la nube con C-11 |
| D-IVA-G | Perfil tributario y tipo de cliente de [16](16-iva-cotizaciones.md) | Descartar para el MVP |
| D-IVA-H | Aviso para quien no tiene inicio de actividades | Texto fijo en la ayuda general, sin preguntar ni bloquear: «Si aún no tienes inicio de actividades, regulariza en el SII o consulta a un contador antes de cobrar» |
| D-IVA-I | ¿Pedir la base de los costos (neto o con IVA) en la calculadora comercial? | Diferir; mientras tanto, base `null` y rótulos de §3.3 |
| D-IVA-J | Tope del total (§4.5) | `T` ≤ 9.999.999.999, con rechazo explícito |

Al aprobar se registra literalmente en #43 y [07](07-decisiones.md). Aprobar el diseño **no** activa `verified: true` ni autoriza programar.

---

## 11. Casos de aceptación

Para la implementación futura. Pruebas unitarias del motor y de `clientQuote`; los marcados (e2e) también en teléfono.

### Cálculo y límites

| ID | Dado | Entonces |
|---|---|---|
| CA-01 | Cada fila de §4.4 con «Agregar IVA» | `I` y `T` exactos; la última fila se rechaza con el mensaje de §4.5 |
| CA-02 | `P` entre 0 y 20.000.000 | La fórmula entera coincide con `Math.round(P × 0,19)` |
| CA-03 | «Sin agregar IVA», `P = 50.000` | `tax = null`, `T = 50.000`, `iva.modo = 'sin_agregar_iva'` |
| CA-04 | Precio con decimales | Se rechaza (A-81) |
| CA-05 | Tasa 1900,5, −1, 10.001 o ausente | Regla no disponible; no se emite con IVA ni como «sin IVA» por omisión |
| CA-06 | Mismo `P` en cualquier modo | Costo, precio sugerido y saldo **numérico** idénticos a hoy (regresión de Codex); solo cambian los rótulos de §3.3 |

### Interfaz del transportista

| ID | Dado | Entonces |
|---|---|---|
| CA-07 | Primera cotización sin modo (e2e) | No se emite; «Elige si agregas IVA» |
| CA-08 | Segunda cotización | La sugerencia aparece marcada; el resumen y el botón nombran el modo |
| CA-09 | Duplicado | Sin modo marcado; exige elegir |
| CA-10 | Regla retirada con «Agregar IVA» recordado | La sugerencia se descarta; «Agregar IVA» desactivado con motivo; exige tocar «Sin agregar IVA» |
| CA-11 | «Sin agregar IVA» | Aviso «…no significa que tu servicio esté exento de IVA» y saldo rotulado «Saldo estimado · IVA no determinado», sin alertas concluyentes |
| CA-12 | «Agregar IVA» con costos sin base declarada | Saldo rotulado «Bases de IVA no comparables» |
| CA-13 | Cambiar de modo antes de emitir | La vista previa cambia; el precio escrito no |

### Lo que ve el cliente

| ID | Dado | Entonces |
|---|---|---|
| CA-14 | «Agregar IVA», `P = 50.000` | PDF, enlace (cuando exista) y WhatsApp: «Valor neto $50.000», «IVA (19 %) $9.500», «Total a pagar (IVA incluido) $59.500», con el total destacado |
| CA-15 | «Sin agregar IVA», `P = 50.000` | Solo «Precio total $50.000», como hoy |
| CA-16 | Ambos modos | Leyenda A-51 en los tres canales |
| CA-17 | Ambos modos | Las etiquetas generadas no contienen los términos de §8; los textos libres del usuario no se filtran |
| CA-18 | Ambos modos | El cliente nunca ve el modo, la versión de la regla, los costos ni el margen (lista blanca A-29) |
| CA-19 | Cada caso de §4.4 | Los tres canales coinciden en importes y etiquetas (no en bytes) |

### Registro, canales y anteriores

| ID | Dado | Entonces |
|---|---|---|
| CA-20 | Histórico (`tax: null`, sin `iva`) | Historial, PDF, enlace y WhatsApp con los mismos importes y etiquetas que hoy (sin exigir identidad de bytes del PDF) |
| CA-21 | Nueva `dataVersion` con otra tasa | Los registros guardados conservan su tasa, monto y total |
| CA-22 | `iva` y `tax` incoherentes | Registro marcado inconsistente; no se muestra ni se comparte como válido |
| CA-23 | Registro con `iva` y cuenta en la nube sin C-11 | No se sincroniza ni genera enlace; aviso «solo en este teléfono»; PDF y WhatsApp funcionan |
| CA-24 | Copia local → nube (`migration.ts`) con registros con `iva` | Se difieren sin pérdida; los demás se copian como hoy |
| CA-25 | Importar un respaldo con un registro `iva` inválido entre válidos | Se rechaza el lote entero, sin escrituras |
| CA-26 | Importar un respaldo antiguo sin `iva` | Se importa como histórico |
| CA-27 | Borrador con modo restaurado tras retirar la regla | Pide elegir de nuevo |
| CA-28 | Lector antiguo con un registro nuevo (simulado) | Lee `tax` con los mismos importes; ningún canal de la nube le entrega registros con `iva` |
| CA-29 | Indicadores con ambos modos e históricos | Grupos `neto` y «base no determinada» por separado; el IVA aparte; nunca una suma mezclada |
| CA-30 | Snapshots v1, v2 y v3 | Lectura y copia sin cambios (regresión existente) |

---

## 12. Siguiente paso

1. Revisión de GPT de esta versión 2 (y de Codex para CA-01 a CA-06, CA-19 y CA-28, después de A1).
2. Aprobación de D-IVA-A a D-IVA-J, registrada en #43 y [07](07-decisiones.md).
3. La implementación queda para la etapa que se autorice (recomendado: MR7, solo local), nunca dentro de A1.

---

## 13. Cambios

**2.2** ([revisión de GPT sobre `50597bf`](https://github.com/ratatecuala/calculadora-de-costos-log/pull/71#issuecomment-7353426048)):
- el máximo con IVA se calcula desde la tasa;
- en el historial, «IVA incluido» reemplaza a «+ IVA»;
- los rótulos pasan a «Saldo estimado · IVA no determinado» y «Bases de IVA no comparables»;
- se retira la afirmación de que el DTE solo difiere en $1;
- las prestaciones mixtas no se generalizan.

**2.1:** `iva` pasa a vivir en el bloque `comercial` junto con la forma de precio de [40](40-cotizacion-flexible.md). No cambia ninguna regla.

### 2 respecto de 1 (`f84c9e4`)

Por la [revisión de GPT](https://github.com/ratatecuala/calculadora-de-costos-log/pull/71#issuecomment-7350733904) y el informe DR:

- §2.1: T-1 a T-9 contrastados con el DR, con su nivel de evidencia; se retiran las marcas [DR].
- §3.2: nuevo aviso de «Agregar IVA» (devengo ≠ pago, crédito fiscal).
- §3.3 y §6.2: el saldo y los indicadores dejan de suponer que el precio es neto. Rótulos por base, sin fórmula nueva, y sin sumar bases distintas. Se retiran la versión anterior de §3.3, CA-06 y CA-23.
- §4.3: «mitad hacia arriba» pasa a convención de la app, separada de activar; se corrige 1,9 × 10¹¹ → 1,9 × 10¹³.
- §4.5: tope del total y validación de la tasa.
- §3.1: confirmación explícita del modo; sin «sin IVA» silencioso.
- §5 C-3 y §6.3: `iva` es la fuente única y `tax` un espejo validado; matriz de estados y lectores.
- §6.4: se retira el «enlace sin tasa»; la entrega es solo local y los canales que pierden datos quedan bloqueados.
- §8 y §11: la prohibición de palabras alcanza solo a las etiquetas generadas; las comparaciones son por importes y etiquetas; la matriz de aceptación pasa a CA-01 a CA-30.
- §10: nuevas D-IVA-H (sin inicio de actividades), D-IVA-I (base de los costos) y D-IVA-J (tope).
