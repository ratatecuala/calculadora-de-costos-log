# 40 · Cotización flexible: cómo arma su precio el transportista

**Versión:** 2 · **Fecha:** 02-12-2026 (hora de Chile) · **Estado:** **Diseño APROBADO (A-103, 02-12-2026): D-FLEX-1 a D-FLEX-12.** Implementación **no autorizada**. Solo documentación.
**Origen:** pedido del propietario del 02-12-2026 y [dirección de flexibilidad comercial registrada por GPT en #43](https://github.com/ratatecuala/calculadora-de-costos-log/issues/43#issuecomment-7352964807). Se consolida con el selector de IVA de [39](39-selector-iva.md) en el PR #71.
**Contrasta con:** A-50 (precio sugerido y margen), A-81 (precio entero), A-89 y [32 §6 y §16](32-diseno-modalidades-a89.md) (modalidades y medidas), [38 §5.6](38-contrato-modo-ruta.md) (sugerido ≠ cobrado), [37](37-plan-modo-ruta.md) (Modo Ruta, D-MR-7 y §5.9), A-38 (retención de km y minutos) y `src/engine/` (`measures.ts`, `inputs.ts`, `rounding.ts`).
**Revisión incorporada:** [GPT sobre `50597bf`](https://github.com/ratatecuala/calculadora-de-costos-log/pull/71#issuecomment-7353426048) (§13). El [informe de precios revisado por GPT](https://github.com/ratatecuala/calculadora-de-costos-log/blob/435b1a6fd09c93b73f9ff6e8d220ea245c10e6cb/docs/investigaciones/2026-12-02-precios-revision-gpt.md) (PR #70) **no** se usa como tarifa, valor inicial ni referencia de mercado.
**No autoriza:** programar; modificar A-89, `src/engine/`, los snapshots o las fórmulas; intervenir A1 (PR #67); iniciar MR1 o MR7; migraciones; desplegar; fusionar.

---

## 1. Resumen

1. **El transportista decide cuánto cobra; la app le muestra las consecuencias.** El precio sugerido por costos es una referencia, nunca una tarifa impuesta. Se puede cobrar menos (por ejemplo, $20.000 frente a $51.000 sugeridos) y la app dice con claridad qué cubre y qué no ese precio, sin llamarlo «rentable».
2. **Seis formas de llegar al precio, en un solo control** («¿Cómo cobras este viaje?»):
   - precio libre;
   - por km;
   - por hora;
   - base + km;
   - precio sugerido;
   - y un **cobro mínimo** opcional, que actúa como piso de las formas calculadas.
3. **No hay fórmulas nuevas de costo ni de resultado.** Cada forma es una **calculadora comercial** que produce un solo número: **tu precio** (`P`). Ese `P` entra al motor existente (`computeMeasures`) exactamente como hoy entra el precio escrito a mano. El costo, el sugerido y los saldos no cambian.
4. **Un solo canal hacia el motor, así que no hay doble conteo.** Las tarifas son ingresos y jamás se convierten en partidas de costo. El costo usa siempre todo el recorrido; la tarifa puede cobrar solo una parte, y la app lo hace visible.
5. **Encaja con lo aprobado:**
   - el método de precio es independiente de la modalidad (A-89);
   - el IVA se aplica después, sobre `P` ([39](39-selector-iva.md));
   - las tarifas habituales se guardan por vehículo;
   - Modo Ruta reutiliza la misma calculadora en la cotización simple y en «Cotizar uno así».

---

## 2. Qué existe hoy y qué se reutiliza

| Pieza | Hoy (código o documento) | Uso en esta propuesta |
|---|---|---|
| Precio libre | Campo «Precio que vas a cobrar», entero (A-81) | Es la forma «Precio libre» y el destino de todas las demás |
| Precio sugerido | `computeMeasures` → `suggested` = ⌈C/(1−m) + recargos⌉ a $1.000 (A-50), botón «Usar precio sugerido» | Es la forma «Precio sugerido», sin cambios |
| Consecuencias | `afterTrip` (P − D), `afterAllCosts` (P − D − W − CF), `overGoal` (P − costo con meta), con cotas si faltan datos | Se muestran para **cualquier** forma |
| Modalidades A-89 | Simplificada: caja, excedente operativo y sobre la meta sin fijos. Detallada: además, después de todos los costos y la utilidad integral ([32 §6.1](32-diseno-modalidades-a89.md)) | Deciden **qué saldos** se muestran, no cómo se arma el precio |
| Recorrido | Tramos base → A, A → B y B → base, con km y minutos por tramo; carga y descarga una vez | Permiten distinguir km y horas **cobrables** de los totales |
| Aviso de cambio | `priceNeedsConfirmation`: «El costo del viaje cambió después de que escribiste tu precio» | Se extiende a las formas calculadas (§4.4) |
| Perfil de vehículo | `VehicleProfile`: tipo, combustible, `kmPerL`, `wearPerKm` | Se le agregan tarifas opcionales (§6.3) |
| Indicadores | [37 §5.9](37-plan-modo-ruta.md): costo por km y por hora | Se suman «tu precio equivale a $/km y $/h» |

---

## 3. Las formas de cobrar

### 3.1 Definiciones

`kmC` y `hC` son los km y las horas **cobrables** (§3.2). Todos los parámetros los escribe el transportista; **no hay valores por defecto ni tarifas de mercado** en la app.

| Forma | Parámetros | Precio calculado `Pc` | Comentario |
|---|---|---|---|
| **Precio libre** | — | El que escribe | Como hoy |
| **Por km** | `$/km` | `$/km × kmC` | |
| **Por hora** | `$/h` | `$/h × hC` | |
| **Base + km** | `base`, `$/km`, `km incluidos` (opcional, 0 por omisión) | `base + $/km × max(0, kmC − km incluidos)` | La forma típica «$15.000 incluye 10 km y luego $400 el km» |
| **Precio sugerido** | — (usa margen y recargos actuales) | `suggested` de A-50 | Sin cambios; solo con costo completo, como hoy |
| **Cobro mínimo** | `mínimo` | `max(Pc, mínimo)` | No es una forma independiente: es un **piso** que se activa sobre por km, por hora o base + km. Con precio libre o sugerido no aplica (lo que escribes o eliges ya es tu precio) |

**Opcional en las formas calculadas:** «Sumar los peajes del viaje al precio». Los peajes siguen contándose **una sola vez como costo** (partida D); sumarlos al precio solo significa que se los cobras al cliente. Son **adicionales al mínimo** (§3.3). Si los peajes son desconocidos, la opción se desactiva («Escribe los peajes para sumarlos»).

### 3.2 Km y horas cobrables

La pregunta que define si una tarifa es competitiva o engañosa es **qué kilómetros y qué horas se cobran**. Se elige una vez por forma, con dos opciones y la cifra visible:

| | «Solo el servicio» | «Todo el recorrido» |
|---|---|---|
| `kmC` | km del tramo A → B | km de todos los tramos (base → A → B → base) |
| `hC` | minutos de A → B + carga y descarga | minutos de todos los tramos + carga y descarga |
| Ejemplo (§8) | 40 km · 1,83 h | 57,4 km · 2,23 h |

- **El costo usa siempre «todo el recorrido».** Elegir «solo el servicio» baja el precio, no el costo: es exactamente el caso en que la app debe mostrar las consecuencias.
- Sin base declarada, las dos opciones coinciden y se muestra una sola.
- Los minutos de carga y descarga se cuentan **una vez**, igual que en el costo (`inputs.ts`).

### 3.3 Orden exacto del cálculo

Para las formas por km, por hora y base + km, siempre en este orden y con la cuenta visible:

| Paso | Operación | Ejemplo (F-3 con peajes) |
|---|---|---|
| 1 | `Pf` = fórmula de la forma (§3.1), sin redondear | 40 km × $700 = 28.000 |
| 2 | `Pm` = `max(Pf, mínimo)` si hay mínimo; si no, `Pf`. El mínimo se compara **solo con el cobro del servicio**, sin peajes | max(28.000; 35.000) = 35.000 |
| 3 | `Pp` = `Pm` + peajes declarados, si se eligió sumarlos (importe copiado del viaje) | 35.000 + 4.200 = 39.200 |
| 4 | `Pr` = redondeo **una sola vez**: al peso más cercano (por omisión) o hacia arriba a $1.000 (preferencia) | 39.200 |
| 5 | `P` = `Pr`, salvo que el transportista lo edite a mano (§4.1) | 39.200 |

- Que el mínimo no incluya los peajes es la recomendación (D-FLEX-11): así un mínimo de $35.000 es lo mismo en una ruta con o sin peajes. La tarjeta lo dice: «Mínimo $35.000 + peajes $4.200».
- El redondeo del paso 4 es visible y editable, así que no es silencioso (A-81).
- Un dato faltante (km o minutos sin calcular) no se convierte en 0: la forma muestra «Falta el recorrido» y no produce precio.

### 3.4 Límites

Son **propuestas** (D-FLEX-12), no valores aprobados:

- Tarifas: enteros ≥ 0; $/km ≤ $100.000; $/h ≤ $1.000.000; base, mínimo y km incluidos ≤ `MAX_CLP` y `MAX_LEG_KM` respectivamente.
- **Cada paso intermedio** (`Pf`, `Pm`, `Pp`, `Pr`) debe ser finito y ≤ `MAX_CLP`. Si uno se pasa, se rechaza con mensaje, sin truncar.
- Con «Agregar IVA», el máximo de `P` se **calcula desde la tasa vigente de la regla**: el mayor `P` tal que `P + I(P, t)` ≤ `MAX_CLP` ([39 §4.5](39-selector-iva.md)). Con 19 % da 8.403.361.344; con otra tasa, otro valor. No se fija en el código.

---

## 4. Interfaz: una sola tarjeta

### 4.1 Diseño

```
¿Cómo cobras este viaje?
[ Precio libre ] [ Por km ] [ Por hora ] [ Base + km ] [ Sugerido ]

  Por km
  Tarifa  [ $700 ] por km      Cobrar  (•) solo el servicio · 40 km
                                       ( ) todo el recorrido · 57,4 km
  [ ] Cobro mínimo  [ $35.000 ]
  [ ] Sumar peajes del viaje ($4.200)

  40 km × $700 = $28.000  →  mínimo aplicado: $35.000

Tu precio: $35.000   [ Editar a mano ]
```

- Por omisión, **Precio libre** (como hoy). Si el vehículo tiene tarifas guardadas, se propone su forma habitual como sugerencia visible, que se cambia con un toque.
- Las tarifas del vehículo se precargan. Al editarlas en la cotización se pregunta «¿Guardar como tu tarifa habitual?» (no se guarda solo).
- **Editar a mano** cambia el precio elegido sin borrar la receta: la tarjeta muestra «Calculaste $28.000; cobras $30.000 (editado por ti)». Desde ese momento, un cambio de km o de tarifa **no** reescribe el precio (§4.4).
- Debajo de la tarjeta, el selector de IVA de [39](39-selector-iva.md) y luego las consecuencias (§5).

### 4.2 Simplificada y detallada

La forma de cobrar es **ortogonal** a la modalidad: las cinco formas y el mínimo están en ambas. La modalidad solo decide qué costos y qué saldos se muestran ([32 §6.1](32-diseno-modalidades-a89.md)).

| | Simplificada | Detallada |
|---|---|---|
| Formas visibles | Las cinco en chips; parámetros mínimos (tarifa y alcance). **Un parámetro activo nunca se oculta**: si hay km incluidos o redondeo a $1.000, se muestran también aquí | Igual, más la edición de «km incluidos» y de la preferencia de redondeo |
| Consecuencias | Caja, excedente operativo y sobre tu meta sin fijos | Además, después de todos los costos y utilidad integral |
| Cambio de modalidad | **Conserva** la forma, los parámetros y el precio; no cambia `P` (solo cambian los saldos mostrados) | Ídem |

### 4.3 Comparar sin comprometerse

«Probar otro precio» muestra las consecuencias de un precio o tarifa alternativa **sin cambiar** el precio elegido. Por ejemplo, el transportista prueba los $20.000 que cobra su competencia y ve qué le queda. Es la forma de comparar con el mercado **sin** guardar precios de terceros. Se propone en lugar de un campo «precio de la competencia» (D-FLEX-6).

### 4.4 Cuando cambian los datos

Regla general: **el precio anterior se conserva hasta que el transportista confirme otro.**

| Qué cambia antes de emitir | Qué pasa |
|---|---|
| Km o minutos, y con ellos `Pr` (formas calculadas, sin edición a mano) | «Con el nuevo recorrido, tu tarifa da $X. [Usar $X] [Mantener $Y]». Hasta decidir no se puede emitir |
| Un costo, pero no `Pr` (por ejemplo, el precio del combustible) | **No** se avisa de un cambio de precio, porque no cambió. Solo se actualizan los saldos y, como hoy, el aviso «El costo del viaje cambió» |
| Una tarifa o el mínimo | Igual que el primer caso: se propone el nuevo `Pr` y se conserva el anterior hasta confirmar |
| Precio editado a mano | No cambia nunca solo; si `Pr` cambia, se informa al lado («tu tarifa daría $X») |
| Sugerido | Como hoy: se recalcula y se avisa. Si el costo pasa a ser **parcial**, la forma «Sugerido» no da un precio completo (§4.5) |
| Al emitir | Todo se congela (§6.1). Nada se recalcula después |

### 4.5 Sugerido con datos faltantes

Hoy el botón «Usar precio sugerido» solo aparece con costo completo (`m.complete`). Se mantiene: con datos faltantes, la forma «Sugerido» muestra «al menos $X (faltan: …)» y **no** fija el precio. Nunca se rotula una cota inferior como precio completo.

### 4.6 Duplicar

Duplicar copia la forma y los parámetros, pero **no** el precio: con el recorrido nuevo, `Pr` se propone como sugerencia y hay que confirmarlo. Si el recorrido nuevo está incompleto, no hay precio propuesto. Una tarifa habitual del vehículo tampoco fija el precio por omisión. El IVA se vuelve a elegir ([39 §3.1](39-selector-iva.md)).

---|---|
| Por km, por hora, base + km | `Pc` se recalcula y se avisa «Tu precio cambió a $X porque cambió el recorrido» (patrón de `priceNeedsConfirmation`). Se exige confirmar antes de emitir |
| Sugerido | Como hoy: se recalcula y se avisa |
| Libre | No cambia; el aviso existente «el costo cambió» pide revisar |
| Al emitir | Todo se congela (§6.1). Nada se recalcula después |

---

## 5. Consecuencias económicas, sin juicios engañosos

### 5.1 Qué se muestra

Las mismas medidas del motor, con el alcance de la modalidad, para el `P` resultante de cualquier forma. Los mensajes concluyentes **solo** aparecen cuando la medida está completa y las bases son comparables:

| Nivel | Medida (existente) | Si es completa, con bases comparables, y `P` no alcanza | Si falta un dato | Si las bases de IVA no son comparables |
|---|---|---|---|---|
| 1 · Caja | P − D | «No cubre lo que pagas en este viaje: pones $X de tu bolsillo» | «Con los datos que tienes, te quedan como máximo $X» (sin «cubre» ni déficit exacto) | «Saldo estimado: $X · IVA no determinado» |
| 2 · Operativo | P − D − W (adaptador de [32 §6.2](32-diseno-modalidades-a89.md)) | «Cubre lo que pagas, pero no el desgaste del vehículo» | Ídem | Ídem |
| 3 · Todos los costos (detallada) | P − D − W − CF | «No cubre tus gastos fijos» | Ídem | Ídem |
| 4 · Tu meta (solo si declaraste R) | P − (D + W + CF + R) | «Queda $X bajo lo que querías ganar por tu trabajo» | Ídem | Ídem |

- Comparar con la meta **no** es medir utilidad: R es lo que el transportista quiere ganar, no un costo pagado. El texto nunca dice «pérdida» en el nivel 4.
- **Nunca se bloquea** la emisión por estar bajo el sugerido ni bajo los costos.
- **No se usan** «rentable», «ganancia real», «pérdida segura» ni colores de éxito (A-89). Bajo el sugerido: «Bajo tu sugerido por $X», en tono informativo, y solo si el sugerido es completo.
- Rótulos de base ([39 §3.3](39-selector-iva.md) v2.2): «Saldo estimado · IVA no determinado» cuando el precio no agrega IVA, y «Bases de IVA no comparables» cuando precio y costos tienen bases distintas. En esos casos no hay alertas concluyentes sobre rentabilidad.

### 5.2 Equivalencias para competir

Junto al precio, en letra menor y solo con recorrido conocido:

- «Tu precio equivale a **$610 por km** y **$15.672 por hora** de todo el recorrido» (P ÷ km totales, P ÷ horas totales);
- «Tu costo es de **$745 por km**» (costo ÷ km totales; indicador ya aprobado como alcance en [37 §5.9](37-plan-modo-ruta.md)).

Son divisiones para informar, no partidas ni tarifas: no entran al motor. Se presentan con la política existente de `displayAmount` (estimado al peso; con faltantes, el costo por km es cota inferior y se redondea hacia abajo, con «al menos»). No se introduce otra política. Sirven para comparar con lo que el transportista sabe del mercado sin que la app invente precios de mercado.

### 5.3 La meta de remuneración no es una tarifa

- «Lo que quieres ganar por tu trabajo» (R, CLP/h) sigue siendo una **meta opcional** del usuario. Solo entra al costo con meta y al sugerido.
- **La tarifa por hora no es R.** Si el transportista cobra $18.000/h, eso es precio; R se compara contra el resultado, no se suma a la tarifa.
- La app **no** usa el salario mínimo ni ningún valor legal como tarifa o meta por omisión.

---

## 6. Datos y compatibilidad

### 6.1 Registro de la cotización emitida

Se consolida con [39](39-selector-iva.md): un bloque **comercial** opcional en `JobRecord`, hermano de `internal`, que **no** es parte del snapshot A-89. El precio elegido y su explicación se separan:

```ts
comercial?: {
  v: 1;
  precio: {
    origen: 'escrito' | 'receta' | 'sugerido';   // cómo se fijó netPrice
    receta?: {                                   // explicación opcional; solo formas calculadas
      formulaV: 1;                               // versión de la fórmula de §3.3
      forma: 'por_km' | 'por_hora' | 'base_km';
      porKm?: number; porHora?: number; base?: number; kmIncluidos?: number;
      alcance: 'servicio' | 'recorrido';
      kmCobrables: number; horasCobrables?: number;  // solo de fuente retenible (§6.4)
      minimo: number | null;
      peajesSumados: number | null;              // importe copiado, inmutable
      redondeo: 'peso' | 'mil_arriba';
      resultado: number;                         // Pr
    };
  };
  iva: /* según 39 §5 C-3 */;
};
```

- `netPrice` es **el** precio elegido. `origen: 'receta'` exige `netPrice === receta.resultado`. Con `origen: 'escrito'`, la receta (si existe) es solo una referencia y **no** se afirma que coincida.
- Al guardar se valida la coherencia de la receta (pasos de §3.3 y límites de §3.4). Al leer, una incoherencia marca el registro, pero **no** lo recalcula ni lo reescribe.
- **Históricos** sin `comercial`: `origen` implícito `'escrito'`, solo para mostrar.
- **Cliente:** por omisión ve solo el precio (lista blanca A-29 sin cambios). El detalle de la tarifa es una opción futura (D-FLEX-7).
- **Respaldo y nube:** la exportación y la importación conservan el bloque completo (validación de lote completo, como en [39 §7](39-selector-iva.md)). Como los RPC actuales no lo transportan, la entrega es local y la sincronización espera una migración autorizada ([39 §6.4](39-selector-iva.md)), sin pérdida de información.
- **A1 no se toca:** la herramienta privada de medición no tiene `JobRecord` de cotización. Este esquema se prueba solo en la fase comercial que se autorice.

### 6.2 Snapshots y motor

- Snapshots v1, v2 y v3 (y un v4 de A-89): **sin cambios**. El método de precio es comercial; el snapshot guarda costos y procedencia.
- `measures.ts`, `inputs.ts` y `rounding.ts`: **sin cambios**. La calculadora de formas es una función pura nueva (`formarPrecio`) **fuera** de `src/engine/`, en `src/shared/`, que solo produce `P` y su explicación.

### 6.3 Perfil de vehículo: tarifas habituales

- Campo opcional `tarifas` en el perfil: forma habitual, $/km, $/h, base, km incluidos, mínimo, alcance y la preferencia de redondeo. Todo `null` por omisión.
- **Se separa de los costos del vehículo** (`kmPerL` y `wearPerKm`): una tarifa es lo que cobras; el desgaste es lo que te cuesta. No se mezclan en la interfaz ni en los datos.
- `vehicleInputSchema` es `.strict()`: agregar `tarifas` cambia el esquema (y, en la nube, la tabla de vehículos). Se propone guardarlas primero en el dispositivo, por id de vehículo, y llevarlas a la nube con la misma migración futura (D-FLEX-4).

### 6.4 Retención de km y minutos (A-38, D-A4)

Guardar `kmCobrables = null` **no basta**: con la tarifa y el resultado se pueden despejar los km (`Pf ÷ $/km`), y algo parecido ocurre con las horas, la base, el mínimo, los peajes y el propio `P`. Regla propuesta:

- Las formas **calculadas** (por km, por hora, base + km) solo están disponibles cuando los km y los minutos que usan son **retenibles**: escritos por el transportista o medidos por él (procedencia `declarado` o `medido`).
- Con un recorrido de una fuente no retenible (por ejemplo, un proveedor de rutas cuya licencia lo impida), esas formas se desactivan con el mensaje «Para cobrar por km u hora, escribe el recorrido o usa uno que hayas medido». Quedan disponibles el precio libre y el sugerido, como hoy.
- Así nunca se guarda ni se muestra una receta derivada de una fuente no retenible: ni en el registro, ni en snapshots, exportaciones, nube, PDF o WhatsApp.
- Hoy el recorrido es manual porque Google Routes está bloqueado, así que la regla no quita nada. **No** se afirma que D-A4 esté resuelto: el sugerido y el resto del motor siguen con su tratamiento actual de A-38.

---

## 7. Modo Ruta

| Lugar | Integración |
|---|---|
| Cotización simple (MR7, tres pasos) | El paso «margen» pasa a llamarse **«precio»**: la tarjeta de §4 en versión compacta (chips de forma y tarifa del vehículo), seguida del IVA. El margen solo se usa en «Sugerido» |
| «Cotizar uno así» desde un viaje registrado | Se usan los km y minutos **del viaje real** para las formas calculadas, si son retenibles (§6.4). Es la forma más honesta de fijar una tarifa: se ve qué habría cobrado con su tarifa y qué costó de verdad |
| Cierre de un viaje | Si el viaje vino de una cotización por km o por hora, el resumen muestra «Cotizaste 40 km; recorriste 57,4 km». Es solo información: la app **no** cambia el cobro ni lo factura sola (D-MR-3, solo el usuario cambia el viaje) |
| Indicadores del mes (§5.9 de 37) | Precio cobrado por km y por hora frente al costo por km y por hora, por vehículo. Solo con la misma base de precio ([39 §6.2](39-selector-iva.md)) |
| Tema y textos | Los chips y la tarjeta siguen los componentes de Modo Ruta; cifras grandes para el precio y las consecuencias en una línea cada una |

Nada de esto adelanta MR1 ni MR7: es diseño para cuando se autoricen.

---

## 8. Ejemplos con el caso G1 (modalidad detallada)

Entradas exactas de G1 ([32 §6.3](32-diseno-modalidades-a89.md)): 57,4 km y 74 min de conducción, 60 min de carga y descarga, 12 km/L a $1.050/L, peajes $4.200, un ayudante a $15.000, otros $0, desgaste 31 CLP/km, gastos fijos 1.500 CLP/h, meta 6.000 CLP/h, m = 15 %.

- D = 5.022,5 + 4.200 + 15.000 = **24.222,5** (desembolsos);
- W = **1.779,4**;
- CF = 1.500 × 134/60 = **3.350**;
- R = 6.000 × 134/60 = **13.400**;
- **costo con meta** (D + W + CF + R) = **42.752** (incluye R; el costo sin meta es 29.352);
- sugerido ⌈42.751,9 / 0,85⌉ a $1.000 = **51.000**.

Reparto supuesto en tramos (solo para el ejemplo): base → A 10 km / 12 min, A → B 40 km / 50 min, B → base 7,4 km / 12 min. Servicio: 40 km y 110 min (50 + 60); todo el recorrido: 57,4 km y 134 min. Las horas se usan como fracción exacta (110/60 y 134/60), sin truncar.

| Caso | Forma | `P` | Caja (P−D) | Operativo (P−D−W) | Todos los costos (P−D−W−CF) | Respecto de tu meta (P − costo con meta) | $/km · $/h (todo el recorrido) |
|---|---|---|---|---|---|---|---|
| F-1 | Libre (precio de la competencia) | 20.000 | −4.222 | −6.002 | −9.352 | −22.752 | 348 · 8.955 |
| F-2 | Por km $700, solo servicio | 28.000 | 3.778 | 1.998 | −1.352 | −14.752 | 488 · 12.537 |
| F-3 | F-2 con mínimo $35.000 | 35.000 | 10.778 | 8.998 | 5.648 | −7.752 | 610 · 15.672 |
| F-4 | Por km $700, todo el recorrido | 40.180 | 15.958 | 14.178 | 10.828 | −2.572 | 700 · 17.991 |
| F-5 | Por hora $18.000, solo servicio (110 min) | 33.000 | 8.778 | 6.998 | 3.648 | −9.752 | 575 · 14.776 |
| F-6 | Por hora $18.000, todo el recorrido (134 min) | 40.200 | 15.978 | 14.198 | 10.848 | −2.552 | 700 · 18.000 |
| F-7 | Base $15.000 + $400/km, solo servicio | 31.000 | 6.778 | 4.998 | 1.648 | −11.752 | 540 · 13.881 |
| F-8 | Base $15.000 + $400/km, todo el recorrido | 37.960 | 13.738 | 11.958 | 8.608 | −4.792 | 661 · 16.997 |
| F-9 | Sugerido | 51.000 | 26.778 | 24.998 | 21.648 | 8.248 | 889 · 22.836 |
| F-10 | F-3 sumando peajes (§3.3) | 39.200 | 14.978 | 13.198 | 9.848 | −3.552 | 683 · 17.552 |

**Cómo se verificaron:** caja, «todos los costos» y «respecto de tu meta» salen de `computeMeasures` real (`afterTrip`, `afterAllCosts` y `overGoal`) y se presentan con `displayAmount`. El operativo sale de la segunda llamada sin partidas `fijo` ([32 §6.2](32-diseno-modalidades-a89.md)). Se ejecutaron el 02-12 con el código de `src/engine/` sin modificar, en una copia temporal. Las equivalencias se redondean al peso. Codex hará el cotejo independiente después de A1.

**Lectura de F-1:** con $20.000 la app no impide cotizar; dice «No cubre lo que pagas en este viaje: pones $4.222 de tu bolsillo» y «Bajo tu sugerido por $31.000». En la simplificada se muestran caja, operativo y meta sin fijos (GM-1).

Son valores ilustrativos del caso de prueba, **no** datos de mercado. Los rangos de precios del informe de PR #70 no se usan como referencia.

## 9. Reglas contra el doble conteo y la duplicación

| ID | Regla |
|---|---|
| R-1 | Una tarifa nunca crea ni modifica una `CostItem`. El motor recibe solo `P` |
| R-2 | El costo usa siempre el recorrido completo; el alcance «solo servicio» afecta solo al precio |
| R-3 | Carga y descarga se cuentan una vez en el costo y una vez en las horas cobrables |
| R-4 | Sumar peajes al precio no los resta del costo ni los cuenta dos veces como costo |
| R-5 | La meta R no se suma a una tarifa por hora; el margen m y los recargos solo existen en «Sugerido» |
| R-6 | El mínimo es un piso (`max`), no un recargo que se suma |
| R-7 | Una sola calculadora (`formarPrecio`), compartida por la web, Android y Modo Ruta; no se duplica en las pantallas |
| R-8 | Las tarifas habituales viven en el vehículo y no se copian a otros datos; la cotización guarda la copia usada al emitir |
| R-9 | El precio sugerido no se convierte en mínimo ni en tarifa obligatoria |

---

## 10. Decisiones que se piden al propietario

| ID | Decisión | Recomendación |
|---|---|---|
| D-FLEX-1 | Formas de cobrar | Las cinco más el cobro mínimo como piso, en las dos modalidades |
| D-FLEX-2 | Alcance de km y horas | Elección visible entre «solo el servicio» y «todo el recorrido», por forma |
| D-FLEX-3 | Redondeo de formas calculadas | Al peso, visible; preferencia opcional «hacia arriba a $1.000» |
| D-FLEX-4 | Tarifas habituales | En el perfil de cada vehículo, primero en el dispositivo; nube con migración autorizada |
| D-FLEX-5 | Sumar peajes al precio | Sí, opcional, solo con peajes declarados |
| D-FLEX-6 | Precio de la competencia | Sin campo propio: «Probar otro precio» (§4.3) |
| D-FLEX-7 | Mostrar el detalle de la tarifa al cliente | No por ahora; el cliente ve el precio |
| D-FLEX-8 | Textos de consecuencias (§5.1) | Aprobar como borrador |
| D-FLEX-9 | Equivalencias $/km y $/h (§5.2) | Sí, en letra menor, con recorrido conocido |
| D-FLEX-10 | Dónde se implementa | En la misma etapa autorizada que el IVA (recomendado: MR7, solo local) |
| D-FLEX-11 | ¿El mínimo incluye los peajes? | **No**: el mínimo es del servicio; los peajes se suman después y se muestran aparte |
| D-FLEX-12 | Topes de tarifas (§3.4) | Aprobar como propuesta técnica; revisables con uso real |

Al aprobar se registra literalmente en #43 y [07](07-decisiones.md). Aprobar el diseño **no** autoriza programar.

---

## 11. Casos de aceptación

Pruebas puras de `formarPrecio`, de integración con `computeMeasures` (motor sin cambios) y, donde se indica, e2e en teléfono y PC (A-49).

### Cálculo

| ID | Dado | Entonces |
|---|---|---|
| FX-01 | F-2 a F-8 de §8 | `P` exacto según la tabla |
| FX-02 | Por km con 40,25 km × $700 | `Pc` = 28.175, la cuenta es visible |
| FX-03 | Redondeo a $1.000 activado y `Pc` = 28.175 | `P` = 29.000 |
| FX-04 | Base + km con 8 km y 10 km incluidos | `P` = base (nunca resta) |
| FX-05 | Mínimo $35.000 con `Pc` = 28.000, y con `Pc` = 40.180 | 35.000 con «mínimo aplicado»; 40.180 sin aviso |
| FX-06 | Recorrido sin calcular | Las formas calculadas muestran «Falta el recorrido» y no producen `P`; nunca 0 |
| FX-07 | Tarifa negativa, decimal o sobre el tope; `P` sobre `MAX_CLP` | Se rechaza con mensaje, sin truncar |
| FX-08 | Sumar peajes con peajes desconocidos | Opción desactivada; con $4.200 declarados, `P` = `Pc` + 4.200 y D sigue con un solo peaje |
| FX-09 | Sin base declarada | «Solo el servicio» y «todo el recorrido» se muestran como una sola opción |

### Motor y doble conteo

| ID | Dado | Entonces |
|---|---|---|
| FX-10 | Cualquier forma | El arreglo de `CostItem` es idéntico al de precio libre; `computeMeasures` recibe solo `P` |
| FX-11 | Mismo `P` por dos formas distintas | Costo, sugerido y saldos idénticos (regresión de Codex) |
| FX-12 | Alcance «solo servicio» | El costo usa los km y minutos de todos los tramos |
| FX-13 | Por hora con R declarado | `P` no incluye R; `overGoal` = P − costo con meta |

### Interfaz y consecuencias

| ID | Dado | Entonces |
|---|---|---|
| FX-14 | F-1 ($20.000) | Se puede emitir; se ven «pones $4.222 de tu bolsillo» y «Bajo tu sugerido por $31.000»; no aparece «rentable» ni color de éxito |
| FX-15 | Cambiar de simplificada a detallada y volver | Forma, tarifas y precio se conservan |
| FX-16 | Editar a mano después de una forma calculada | El precio editado se conserva; un cambio de km no lo reescribe y solo se informa «tu tarifa daría $X» |
| FX-17 | Cambian los km con forma por km (e2e, teléfono y PC) | Igual que FX-32 |
| FX-18 | «Probar otro precio» | Muestra consecuencias sin cambiar el precio elegido ni guardar el valor probado |
| FX-19 | Vehículo con tarifas habituales | Se propone su forma; editar la tarifa pregunta antes de guardarla como habitual |
| FX-20 | «Agregar IVA» con forma por km | La tarifa produce el neto `P`; el IVA se calcula sobre `P` ([39 §4.3](39-selector-iva.md)) |

### Registro y compatibilidad

| ID | Dado | Entonces |
|---|---|---|
| FX-21 | Emitir con forma por km | `origen: 'receta'`; la receta guarda versión, forma, tarifas, alcance, km cobrables, mínimo, peajes sumados, redondeo y resultado; `netPrice` = resultado |
| FX-22 | Recorrido de fuente no retenible (A-38) | Las formas calculadas se desactivan con su mensaje; no queda ninguna receta, tarifa aplicada ni resultado derivado en el registro, snapshots, exportaciones, nube, PDF ni WhatsApp; precio libre y sugerido siguen disponibles |
| FX-23 | Cambiar una tarifa habitual después de emitir | Las cotizaciones emitidas no cambian |
| FX-24 | Histórico sin `comercial` | Se muestra como hoy (forma libre implícita) |
| FX-25 | Duplicar una cotización por km | Copia forma y parámetros; el nuevo `Pr` es solo una propuesta que hay que confirmar; sin recorrido completo no hay precio; pide el IVA |
| FX-26 | Cliente (PDF, enlace, WhatsApp) | Solo ve el precio (y el IVA, si se agregó); ninguna tarifa, alcance ni consecuencia |
| FX-27 | Snapshots v1 a v3 | Sin cambios (regresión existente) |
| FX-28 | F-10: mínimo $35.000, peajes $4.200, `Pf` = 28.000 | Pasos de §3.3 en orden: 28.000 → 35.000 → 39.200 → 39.200; la tarjeta muestra «Mínimo $35.000 + peajes $4.200» |
| FX-29 | Un paso intermedio sobre `MAX_CLP` | Se rechaza en ese paso, sin truncar |
| FX-30 | Tasa de IVA distinta de 19 % en una regla de prueba | El máximo de `P` se recalcula desde esa tasa |
| FX-31 | Cambia el precio del combustible con forma por km | No aparece «tu precio cambió»; solo se actualizan los saldos y el aviso de costo |
| FX-32 | Cambia el recorrido con forma por km | Se conserva el precio anterior y se ofrece «Usar $X / Mantener $Y»; no se emite hasta decidir |
| FX-33 | Pasar a simplificada con km incluidos ≠ 0 | El parámetro sigue visible y `P` no cambia |
| FX-34 | Costo parcial con forma «Sugerido» | Muestra «al menos $X» y no fija el precio |
| FX-35 | Desgaste desconocido y `P` bajo el costo | Sin «no cubre» ni déficit exacto; «como máximo $X» |
| FX-36 | «Sin agregar IVA» | Saldos rotulados «Saldo estimado · IVA no determinado»; sin alertas concluyentes |
| FX-37 | Editar a mano después de una receta | `origen: 'escrito'`; la receta queda como referencia y no se exige que coincida |
| FX-38 | Respaldo exportado e importado con `comercial` | El bloque completo se conserva; un registro incoherente invalida el lote |

---

## 12. Siguiente paso

1. Revisión documental de GPT de [39](39-selector-iva.md) v2 y de este documento, que forman una sola propuesta comercial.
2. Codex calcula de forma independiente los casos F-1 a F-10 y FX-01 a FX-13 (después de A1).
3. Aprobación de D-FLEX-1 a D-FLEX-12 y D-IVA-A a D-IVA-J, registrada en #43 y [07](07-decisiones.md).
4. La implementación queda para la etapa que se autorice, nunca dentro de A1.

---

## 13. Cambios respecto de la versión 1 (`50597bf`)

Por la [revisión de GPT](https://github.com/ratatecuala/calculadora-de-costos-log/pull/71#issuecomment-7353426048):

1. **A-38 y D-A4** (§6.4, FX-22): las formas calculadas solo funcionan con un recorrido retenible. Así no se guarda ninguna receta de la que se puedan despejar km u horas. No se afirma que D-A4 esté resuelto.
2. **Orden y receta** (§3.3, §3.4, §6.1): orden exacto fórmula → mínimo → peajes → redondeo → edición. El mínimo no incluye los peajes (D-FLEX-11). La receta queda versionada, con km incluidos, redondeo e importe de peajes. El precio elegido (`origen`) se separa de la explicación. El máximo con IVA sale de la tasa vigente y se validan los pasos intermedios. Respaldo sin pérdida, y A1 queda separada.
3. **Interfaz** (§4.2, §4.4–§4.6, §5.1):
   - los parámetros activos no se ocultan;
   - un cambio de costo no se anuncia como cambio de precio;
   - el precio anterior se conserva hasta confirmar;
   - duplicar no fija el precio;
   - el sugerido parcial no se usa como precio;
   - los mensajes concluyentes solo aparecen con cobertura y bases comparables;
   - la meta no se confunde con utilidad;
   - el rótulo pasa a «Saldo estimado · IVA no determinado».
4. **Ejemplos** (§8): entradas exactas con horas en fracción exacta y nuevo caso F-10. «42.752» queda rotulado como costo con meta. Las cifras se verificaron ejecutando el motor real sin modificarlo.

En [39](39-selector-iva.md) v2.2:
- el máximo neto con IVA se calcula desde la tasa;
- historial con «IVA incluido» en vez de «+ IVA»;
- rótulos de base renombrados;
- se retira la afirmación sobre diferencias de $1 con el DTE;
- las prestaciones mixtas no se generalizan.

