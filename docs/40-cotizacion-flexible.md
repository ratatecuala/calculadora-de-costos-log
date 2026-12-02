# 40 · Cotización flexible: cómo arma su precio el transportista

**Versión:** 1 · **Fecha:** 02-12-2026 (hora de Chile) · **Estado:** **PROPUESTA para aprobación del propietario.** Solo documentación.
**Origen:** pedido del propietario del 02-12-2026 y [dirección de flexibilidad comercial registrada por GPT en #43](https://github.com/ratatecuala/calculadora-de-costos-log/issues/43#issuecomment-7352964807). Se consolida con el selector de IVA de [39](39-selector-iva.md) en el PR #71.
**Contrasta con:** A-50 (precio sugerido y margen), A-81 (precio entero), A-89 y [32 §6 y §16](32-diseno-modalidades-a89.md) (modalidades y medidas), [38 §5.6](38-contrato-modo-ruta.md) (sugerido ≠ cobrado), [37](37-plan-modo-ruta.md) (Modo Ruta, D-MR-7 y §5.9), A-38 (retención de km y minutos) y `src/engine/` (`measures.ts`, `inputs.ts`, `rounding.ts`).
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

**Opcional en las formas calculadas:** «Sumar los peajes del viaje al precio» (`Pc + peajes declarados`). Los peajes siguen contándose **una sola vez como costo** (partida D); sumarlos al precio solo significa que se los cobras al cliente. Si los peajes son desconocidos, la opción se desactiva («Escribe los peajes para sumarlos»).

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

### 3.3 Redondeo y límites

- `P` debe ser entero (A-81). Las formas calculadas redondean `Pc` **al peso más cercano** y muestran la cuenta («40 km × $700 = $28.000»). El redondeo es visible y editable, así que no es silencioso.
- Preferencia opcional: «Redondear hacia arriba a $1.000», la misma política del sugerido (`ceilTo`).
- Tarifas: enteros ≥ 0. Topes técnicos propuestos: $/km ≤ $100.000, $/h ≤ $1.000.000, base y mínimo ≤ `MAX_CLP`. `P` ≤ `MAX_CLP`, o ≤ 8.403.361.344 si se agrega IVA ([39 §4.5](39-selector-iva.md)). Fuera de rango se rechaza, sin truncar.
- Un dato faltante (km o minutos sin calcular) no se convierte en 0: la forma muestra «Falta el recorrido» y no produce precio.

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
- **Editar a mano** pasa a Precio libre con el número actual: la forma no reescribe un precio escrito por la persona.
- Debajo de la tarjeta, el selector de IVA de [39](39-selector-iva.md) y luego las consecuencias (§5).

### 4.2 Simplificada y detallada

La forma de cobrar es **ortogonal** a la modalidad: las cinco formas y el mínimo están en ambas. La modalidad solo decide qué costos y qué saldos se muestran ([32 §6.1](32-diseno-modalidades-a89.md)).

| | Simplificada | Detallada |
|---|---|---|
| Formas visibles | Las cinco en chips; parámetros mínimos (tarifa y alcance) | Igual, más «km incluidos» en base + km y la preferencia de redondeo |
| Consecuencias | Caja, excedente operativo y sobre tu meta sin fijos | Además, después de todos los costos y utilidad integral |
| Cambio de modalidad | **Conserva** la forma, las tarifas y el precio (no se sobrescriben) | Ídem |

### 4.3 Comparar sin comprometerse

«Probar otro precio» muestra las consecuencias de un precio o tarifa alternativa **sin cambiar** el precio elegido. Por ejemplo, el transportista prueba los $20.000 que cobra su competencia y ve qué le queda. Es la forma de comparar con el mercado **sin** guardar precios de terceros. Se propone en lugar de un campo «precio de la competencia» (D-FLEX-6).

### 4.4 Cuando cambian los datos

| Forma | Si cambian km, minutos o costos antes de emitir |
|---|---|
| Por km, por hora, base + km | `Pc` se recalcula y se avisa «Tu precio cambió a $X porque cambió el recorrido» (patrón de `priceNeedsConfirmation`). Se exige confirmar antes de emitir |
| Sugerido | Como hoy: se recalcula y se avisa |
| Libre | No cambia; el aviso existente «el costo cambió» pide revisar |
| Al emitir | Todo se congela (§6.1). Nada se recalcula después |

---

## 5. Consecuencias económicas, sin juicios engañosos

### 5.1 Qué se muestra

Las mismas medidas del motor, con el alcance de la modalidad, para el `P` resultante de cualquier forma:

| Nivel | Medida (existente) | Mensaje si `P` no alcanza |
|---|---|---|
| 1 · Caja | P − D | «No cubre lo que pagas en este viaje: pones $X de tu bolsillo» |
| 2 · Operativo | P − D − W | «Cubre lo que pagas, pero no el desgaste del vehículo» |
| 3 · Todos los costos (detallada) | P − D − W − CF | «No cubre tus gastos fijos» |
| 4 · Tu meta | P − costo con meta (`overGoal`) | «Cubre tus costos, pero queda $X bajo lo que querías ganar» |

- **Nunca se bloquea** la emisión por estar bajo el sugerido ni bajo los costos. Es decisión del transportista.
- **No se usan** «rentable», «ganancia real», «pérdida segura» ni colores de éxito (A-89). Un precio bajo el sugerido muestra «Bajo tu sugerido por $X», en tono informativo.
- Con faltantes, las cifras son cotas («como máximo»), como hoy.
- Con base de precio desconocida («Sin agregar IVA») o costos sin base declarada, los saldos se rotulan «antes de IVA» o «antes de impuestos» y no entran como rentabilidad comparable ([39 §3.3](39-selector-iva.md)).

### 5.2 Equivalencias para competir

Junto al precio, en letra menor y solo con recorrido conocido:

- «Tu precio equivale a **$610 por km** y **$15.672 por hora** de todo el recorrido» (P ÷ km totales, P ÷ horas totales);
- «Tu costo es de **$745 por km**» (costo ÷ km totales; indicador ya aprobado como alcance en [37 §5.9](37-plan-modo-ruta.md)).

Son divisiones para informar, no partidas ni tarifas: no entran al motor. Sirven para comparar con lo que el transportista sabe del mercado sin que la app invente precios de mercado.

### 5.3 La meta de remuneración no es una tarifa

- «Lo que quieres ganar por tu trabajo» (R, CLP/h) sigue siendo una **meta opcional** del usuario. Solo entra al costo con meta y al sugerido.
- **La tarifa por hora no es R.** Si el transportista cobra $18.000/h, eso es precio; R se compara contra el resultado, no se suma a la tarifa.
- La app **no** usa el salario mínimo ni ningún valor legal como tarifa o meta por omisión.

---

## 6. Datos y compatibilidad

### 6.1 Registro de la cotización emitida

Se consolida con [39](39-selector-iva.md): un bloque **comercial** opcional en `JobRecord`, hermano de `internal`, que **no** es parte del snapshot A-89:

```ts
comercial?: {
  v: 1;
  precio: {
    forma: 'libre' | 'por_km' | 'por_hora' | 'base_km' | 'sugerido';
    tarifas?: { porKm?: number; porHora?: number; base?: number; kmIncluidos?: number };
    alcance?: 'servicio' | 'recorrido';      // solo formas calculadas
    kmCobrables?: number | null;             // null si A-38 no permite retenerlos
    horasCobrables?: number | null;          // ídem
    minimo?: number | null;
    sumaPeajes?: boolean;
    calculado?: number;                      // Pc antes del mínimo
    minimoAplicado?: boolean;
    editadoAMano: boolean;                   // P distinto del calculado
  };
  iva: /* según 39 §5 C-3 */;
};
```

- `netPrice` sigue siendo **la** fuente de `P`; el bloque `precio` documenta cómo se llegó a él y se valida contra `netPrice` (si no se editó a mano, `netPrice` = resultado de la forma).
- **A-38:** los km y las horas cobrables se guardan solo si su procedencia permite retenerlos (manuales o declarados), con la misma regla de `internal.km` y `internal.minutes`. Si no, `null`, y la cotización conserva solo las tarifas y el precio.
- **Históricos** sin `comercial`: forma «libre» implícita, solo para mostrar; nunca se reescriben.
- **Duplicar** copia la forma y las tarifas y recalcula con el recorrido nuevo; el IVA se vuelve a elegir ([39 §3.1](39-selector-iva.md)).
- **Cliente:** por omisión ve solo el precio (lista blanca A-29 sin cambios). Mostrar el detalle de la tarifa al cliente («Base $15.000 + 30 km × $400») queda como opción futura (D-FLEX-7).
- **Nube:** igual que el IVA, `comercial` no viaja por los RPC actuales; la entrega inicial es local y la sincronización espera una migración autorizada ([39 §6.4](39-selector-iva.md)).

### 6.2 Snapshots y motor

- Snapshots v1, v2 y v3 (y un v4 de A-89): **sin cambios**. El método de precio es comercial; el snapshot guarda costos y procedencia.
- `measures.ts`, `inputs.ts` y `rounding.ts`: **sin cambios**. La calculadora de formas es una función pura nueva (`formarPrecio`) **fuera** de `src/engine/`, en `src/shared/`, que solo produce `P` y su explicación.

### 6.3 Perfil de vehículo: tarifas habituales

- Campo opcional `tarifas` en el perfil: forma habitual, $/km, $/h, base, km incluidos, mínimo, alcance y la preferencia de redondeo. Todo `null` por omisión.
- **Se separa de los costos del vehículo** (`kmPerL` y `wearPerKm`): una tarifa es lo que cobras; el desgaste es lo que te cuesta. No se mezclan en la interfaz ni en los datos.
- `vehicleInputSchema` es `.strict()`: agregar `tarifas` cambia el esquema (y, en la nube, la tabla de vehículos). Se propone guardarlas primero en el dispositivo, por id de vehículo, y llevarlas a la nube con la misma migración futura (D-FLEX-4).

---

## 7. Modo Ruta

| Lugar | Integración |
|---|---|
| Cotización simple (MR7, tres pasos) | El paso «margen» pasa a llamarse **«precio»**: la tarjeta de §4 en versión compacta (chips de forma y tarifa del vehículo), seguida del IVA. El margen solo se usa en «Sugerido» |
| «Cotizar uno así» desde un viaje registrado | Se usan los km y minutos **del viaje real** (con su procedencia) para las formas calculadas. Es la forma más honesta de fijar una tarifa: se ve qué habría cobrado con su tarifa y qué costó de verdad |
| Cierre de un viaje | Si el viaje vino de una cotización por km o por hora, el resumen muestra «Cotizaste 40 km; recorriste 57,4 km». Es solo información: la app **no** cambia el cobro ni lo factura sola (D-MR-3, solo el usuario cambia el viaje) |
| Indicadores del mes (§5.9 de 37) | Precio cobrado por km y por hora frente al costo por km y por hora, por vehículo. Solo con la misma base de precio ([39 §6.2](39-selector-iva.md)) |
| Tema y textos | Los chips y la tarjeta siguen los componentes de Modo Ruta; cifras grandes para el precio y las consecuencias en una línea cada una |

Nada de esto adelanta MR1 ni MR7: es diseño para cuando se autoricen.

---

## 8. Ejemplos con el caso G1 (modalidad detallada)

Datos de [32 §6.3](32-diseno-modalidades-a89.md): costo completo **42.752** (D 24.222,5 · W 1.779,4 · CF 3.350 · R 13.400) y sugerido **51.000** con m = 15 %. Recorrido supuesto para repartir los 57,4 km y 74 min de G1: base → A 10 km/12 min, A → B 40 km/50 min, B → base 7,4 km/12 min, más 60 min de carga y descarga.

| Caso | Forma | `P` | Caja (P−D) | Operativo (P−D−W) | Todos los costos | Sobre tu meta | $/km · $/h (todo el recorrido) |
|---|---|---|---|---|---|---|---|
| F-1 | Libre (precio de la competencia) | 20.000 | −4.222 | −6.002 | −9.352 | −22.752 | 348 · 8.955 |
| F-2 | Por km $700, solo servicio | 28.000 | 3.778 | 1.998 | −1.352 | −14.752 | 488 · 12.537 |
| F-3 | F-2 con mínimo $35.000 | 35.000 | 10.778 | 8.998 | 5.648 | −7.752 | 610 · 15.672 |
| F-4 | Por km $700, todo el recorrido | 40.180 | 15.958 | 14.178 | 10.828 | −2.572 | 700 · 17.991 |
| F-5 | Por hora $18.000, solo servicio (1,83 h) | 33.000 | 8.778 | 6.998 | 3.648 | −9.752 | 575 · 14.776 |
| F-6 | Por hora $18.000, todo el recorrido (2,23 h) | 40.200 | 15.978 | 14.198 | 10.848 | −2.552 | 700 · 18.000 |
| F-7 | Base $15.000 + $400/km, solo servicio | 31.000 | 6.778 | 4.998 | 1.648 | −11.752 | 540 · 13.881 |
| F-8 | Base $15.000 + $400/km, todo el recorrido | 37.960 | 13.738 | 11.958 | 8.608 | −4.792 | 661 · 16.997 |
| F-9 | Sugerido | 51.000 | 26.778 | 24.998 | 21.648 | 8.248 | 889 · 22.836 |

Los saldos se presentan con la política de `rounding.ts` (un desempate en ,5 puede variar $1). **Lectura de F-1:** con $20.000 la app no impide cotizar; dice «No cubre lo que pagas en este viaje: pones $4.222 de tu bolsillo» y «Bajo tu sugerido por $31.000». En la simplificada, F-1 a F-9 muestran caja, operativo y meta sin fijos (GM-1).

Son valores ilustrativos del caso de prueba, **no** datos de mercado.

---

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
| FX-16 | Editar a mano después de una forma calculada | Pasa a Precio libre con el mismo número; luego un cambio de km no lo reescribe |
| FX-17 | Cambian los km con forma por km (e2e) | Aviso «Tu precio cambió a $X»; no se emite sin confirmar |
| FX-18 | «Probar otro precio» | Muestra consecuencias sin cambiar el precio elegido ni guardar el valor probado |
| FX-19 | Vehículo con tarifas habituales | Se propone su forma; editar la tarifa pregunta antes de guardarla como habitual |
| FX-20 | «Agregar IVA» con forma por km | La tarifa produce el neto `P`; el IVA se calcula sobre `P` ([39 §4.3](39-selector-iva.md)) |

### Registro y compatibilidad

| ID | Dado | Entonces |
|---|---|---|
| FX-21 | Emitir con forma por km | `comercial.precio` guarda forma, tarifas, alcance y resultado; coincide con `netPrice` |
| FX-22 | km de procedencia no retenible (A-38) | `kmCobrables` y `horasCobrables` en `null`; las tarifas y el precio se guardan |
| FX-23 | Cambiar una tarifa habitual después de emitir | Las cotizaciones emitidas no cambian |
| FX-24 | Histórico sin `comercial` | Se muestra como hoy (forma libre implícita) |
| FX-25 | Duplicar una cotización por km | Copia forma y tarifas, recalcula con el recorrido nuevo y pide el IVA |
| FX-26 | Cliente (PDF, enlace, WhatsApp) | Solo ve el precio (y el IVA, si se agregó); ninguna tarifa, alcance ni consecuencia |
| FX-27 | Snapshots v1 a v3 | Sin cambios (regresión existente) |

---

## 12. Siguiente paso

1. Revisión documental de GPT de [39](39-selector-iva.md) v2 y de este documento, que forman una sola propuesta comercial.
2. Codex calcula de forma independiente los casos F-1 a F-9 y FX-01 a FX-13 (después de A1).
3. Aprobación de D-FLEX-1 a D-FLEX-10 y D-IVA-A a D-IVA-J, registrada en #43 y [07](07-decisiones.md).
4. La implementación queda para la etapa que se autorice, nunca dentro de A1.
