# 38 · Contratos técnicos de Modo Ruta: estados del viaje, estados económicos y capa de análisis

**Estado: versión 1.1.1 (1.1 con el plazo de A-102), preparada para la validación independiente de Codex (30-11-2026).** Es solo documentación. No autoriza programar, iniciar MR1, cambiar formatos históricos, fórmulas, A-89 ni A1.

- **Origen:** pedido del propietario del 30-11-2026, 05:02 hora de Chile («prepara los contratos técnicos definitivos de Modo Ruta, incluyendo la capa de análisis económico, para posterior validación de Codex»; [registro en #43](https://github.com/ratatecuala/calculadora-de-costos-log/issues/43#issuecomment-7272446661)).
- **Versión 1.1:** pedido del propietario del 30-11-2026 («Prepara la versión 1.1 resolviendo las observaciones… Mantén las 14 decisiones aprobadas en A-101 y la capa complementaria de análisis económico. No modificar A-89, implementar funcionalidades ni intervenir A1»). Resuelve la [auditoría de GPT sobre `dfbc346`](https://github.com/ratatecuala/calculadora-de-costos-log/pull/69#issuecomment-7272508412); la trazabilidad hallazgo por hallazgo está en §12.
- **Marco:** A-100 y A-101 ([37](37-plan-modo-ruta.md)). Las 14 decisiones D-MR siguen igual; esta versión solo las precisa.

Pasa a **ACORDADO TÉCNICAMENTE** cuando Codex lo valide (§10) y a **APROBADO** con la decisión del propietario. Hasta entonces, cada cambio sube la versión y se anota en §11. La validación es documental: **no exige implementación**.

**Autor:** Claude Code. **Revisión pendiente:** Codex (contrato, matriz y casos negativos, cuando concluya A1) y GPT (auditoría).

---

## 1. Principios

1. **Cuatro ejes independientes:** viaje, conducción, conectividad y procedencia. Ningún eje cambia otro por sí mismo.
2. **Solo el usuario cambia el viaje.** Iniciar, parar, reanudar, terminar, cancelar y recuperar son acciones del usuario. Los sensores solo cambian el eje conducción. La app solo **muestra avisos**, que son estados de interfaz derivados y no estados del viaje (D-MR-3).
3. **Nada mientras se conduce.** Con conducción `en_movimiento` o `desconocido` no se abre ningún formulario ni se exige un toque. Las acciones del viaje que cambian datos se rechazan en movimiento, aunque exista una confirmación anterior.
4. **Solo agregar, con excepciones explícitas.** Cada cambio operativo es un evento nuevo y el estado se deriva de los eventos. Las correcciones son eventos nuevos. La única excepción es el **borrado autorizado de datos personales** (§7.6), que nunca es automático.
5. **Formatos históricos intactos.** `Viaje.estado` de #57 admite `'en curso' | 'cerrado' | 'anulado'` (`src/medicion/modelo.ts`). Los estados nuevos viven en un registro **adicional y versionado** (§7). La proyección hacia el formato actual es:
   - En curso, En parada y Por cerrar → `en curso`;
   - Cerrado → `cerrado`;
   - Cancelado → `anulado`.

   Un viaje antiguo sin eventos se lee como hoy. Cambiar un formato existente requiere autorización aparte.
6. **Faltante no es cero.** Un dato sin evidencia es `faltante` o desconocido (AGENTS.md §4). Un tiempo que no se acredita queda desconocido o parcial, nunca inventado.
7. **Mismo contrato económico.** Los costos salen del motor y del contrato A-89 existentes (`src/engine/modalidad.ts`, `src/shared/modalidad.ts`, `src/shared/snapshot.ts`), sin fórmulas nuevas ni un total paralelo. La capa de análisis (§6) usa ese mismo contrato.
8. **Sin ubicación fuera del viaje.** No se captura ubicación antes de iniciar ni después de terminar o cancelar. Para habilitar «Iniciar» basta una lectura puntual al pulsar, o la confirmación manual (§3.3).

---

## 2. Ejes y valores

### 2.1 Viaje (lo decide el usuario)

| Estado | Significado | Proyección a #57 |
|---|---|---|
| `planificado` | Destino y estimado preparados; no ha partido | Sin registro de viaje (borrador) |
| `en_curso` | Iniciado por el usuario | `en curso` |
| `en_parada` | El usuario dijo «Es solo una parada» | `en curso` |
| `por_cerrar` | El usuario abrió el cierre («Terminar») y aún no lo confirma ni lo descarta | `en curso` |
| `cerrado` | El usuario terminó el viaje | `cerrado` |
| `cancelado` | El usuario canceló; anulado con motivo, sin borrar | `anulado` |

**Cambio respecto de 1.0:** `por_cerrar` ya no lo produce la app. La pregunta «¿Terminaste el viaje?» es un **aviso derivado** (§2.5) que no cambia el estado. `por_cerrar` empieza cuando el usuario, detenido, toca «Terminar» o responde «Sí, terminar» en el aviso, y abre la pantalla de cierre.

### 2.2 Conducción (la informan los sensores)

| Valor | Condición propuesta (hipótesis, D-MR-3) |
|---|---|
| `detenido` | Velocidad bajo el umbral de salida (hipótesis: 3 km/h) durante el tiempo mínimo (5 s), con precisión suficiente y lectura reciente |
| `en_movimiento` | Velocidad sobre el umbral de entrada (hipótesis: 10 km/h) con precisión suficiente |
| `desconocido` | Sin GPS, sin permiso, precisión mala, ubicación aproximada o lectura vieja |

- **Histéresis:** entrar en movimiento y volver a detenido usan umbrales distintos. Entre ambos se conserva el valor anterior.
- **Precisión suficiente** y **lectura vieja** son parámetros por fijar con pruebas; no son coeficientes económicos.
- `desconocido` se trata como «puede estar en movimiento»: no hay formularios, no se cierra y no se cancela, salvo la confirmación manual de §3.3.
- **Detenido no es espera comercial.** Velocidad cero puede ser un semáforo, congestión, carga, descarga o una pausa. El eje conducción **nunca** asigna minutos a los segmentos A-89 (marcha, espera, carga y descarga; `Tiempos` en `src/shared/campo/tipos.ts`). Esos segmentos los declara o confirma el usuario; lo no declarado queda desconocido.

### 2.3 Conectividad

`con_red` y `sin_red`. **Nunca** cambia el viaje ni la procedencia. Solo decide si un envío externo o una consulta se hace ahora o queda preparado.

### 2.4 Procedencia (por dato, no por partida entera)

Se reutilizan las clases existentes de `src/shared/procedencia.ts`: `medido`, `comprobado`, `declarado`, `estimado`, `simulado` y `faltante`. **La procedencia se asigna a cada dato** (km, minutos, litros, precio, monto pagado). Una partida derivada de varios datos no hereda la mejor clase de uno de ellos (§5.4).

| Fuente | Dato al que aplica | Clase | Nota |
|---|---|---|---|
| Escrito por el usuario | El dato escrito | `declarado` | Igual que hoy |
| GPS del teléfono | Km y duraciones con evidencia | `medido` | Un tramo sin evidencia no se rellena |
| Foto leída y confirmada | El dato leído | `declarado` | D-MR-6 y D-AND-5: nunca se promueve a `comprobado` |
| Boleta confirmada | El **monto de esa compra** (y sus litros, si figuran) | `comprobado` | Acredita la compra, **no** el consumo ni el costo del viaje |
| Cartola TAG confirmada | El **cobro conciliado** de ese pórtico y fecha | `comprobado` | Acredita el cobro, no que sea el costo exacto de un viaje sin conciliación |
| Intervalo de rendimiento válido (A-91) | El rendimiento medio del intervalo | `medido` | No es el consumo exacto de un viaje |
| Referencia publicada (CNE, MOP, C-1) | El valor de referencia | `estimado` | Con fecha, vigencia y versión |
| Ruta prevista manual o anterior | Km y minutos previstos | `estimado` | Se invalida si cambian el origen o los tramos |
| Escenario de análisis | Cualquier dato del escenario | `simulado` | Nunca alimenta viajes reales ni calibración |
| Sin dato | — | `faltante` | Nunca cero |

**Compatibilidad del enum.** `procedenciaSchema` es estricto (`TIPOS_FUENTE` cerrado, `.strict()`) y lo usan los snapshots v3/v4 y los respaldos. Las fuentes nuevas (GPS, foto confirmada, cartola, referencia publicada) **no se agregan en silencio al lector antiguo**. Se elige una de dos vías, a acordar con Codex (§10, V-4):

- **(a) Extensión versionada:** un `procedenciaV2Schema` con los tipos nuevos, usado solo por los registros nuevos de Modo Ruta. El lector de v3/v4 sigue aceptando exactamente lo que acepta hoy.
- **(b) Adaptador:** los registros nuevos guardan su propio tipo de fuente y un adaptador lo traduce, al leer, al par existente `clase` + `tipo` (`medicion`, `comprobante`, `referencia`) con `detalle`.

En ambas vías se conservan la **fecha civil de Chile** (`fechaCivilChile`, A-91) y la vigencia (`vigenteDesde`, `vigenteHasta`).

### 2.5 Avisos derivados (no son estados)

| Aviso | Se muestra cuando | Qué no hace |
|---|---|---|
| «¿Terminaste el viaje?» | `en_curso` o `en_parada`, conducción `detenido` durante el tiempo propuesto (hipótesis D-MR-3) | No cambia el viaje, no abre formularios, no exige respuesta; desaparece si el vehículo se mueve |
| «Viaje abierto hace mucho» | Un viaje activo supera el tiempo propuesto sin actividad | No cierra ni cancela; ofrece revisar al estar detenido |
| «Captura interrumpida» | Se registró `captura_interrumpida` (§3.4) | No inventa el tramo; ofrece completar al cerrar |

Responder al aviso es una acción del usuario (T4), y el aviso se calcula de nuevo en cada lectura: no se guarda como estado.

---

## 3. Transiciones del viaje

### 3.1 Guarda común de las acciones del viaje

Toda acción que cambia el viaje se evalúa **al completarse** (al soltar el botón mantenido o al confirmar), no al empezar:

1. **Estado vigente:** el estado del viaje al completar debe seguir siendo el de la fila. Si cambió (otra pestaña, reintento, recuperación), la acción se rechaza sin efecto.
2. **Conducción vigente:** `en_movimiento` **siempre** rechaza, haya o no confirmación. `detenido` permite. `desconocido` solo permite con una confirmación manual vigente (§3.3).
3. **Confirmación vigente:** una confirmación «estoy detenido» vale para **una sola acción**, en el mismo arranque (§7.1) y por un tiempo corto (hipótesis: 30 s). Si la conducción pasa a `en_movimiento` mientras tanto, la confirmación se invalida.
4. **Un viaje activo por vehículo:** no puede haber dos viajes en `en_curso`, `en_parada` o `por_cerrar` del mismo vehículo, ni un viaje activo y un cambio de vehículo.

### 3.2 Tabla

Notación: «guarda» se suma a la guarda común (§3.1) para todas las filas con origen `usuario`.

| # | Desde | Acción del usuario | Guarda adicional | Hacia | Efecto |
|---|---|---|---|---|---|
| T1 | `planificado` | Mantener «Iniciar» 1,5 s | Sin otro viaje activo del vehículo | `en_curso` | Evento `inicio`; arranca la captura si hay permiso (evento `captura_iniciada`) |
| T2 | `planificado` | Descartar el borrador | — | (sin viaje) | El borrador no era un viaje sellado: se descarta sin evento de viaje |
| T3 | `en_curso` o `en_parada` | (sensor) cambio de conducción | — | Igual | Evento de conducción (`origen: 'sensor'`); **nunca** cambia el viaje |
| T4 | `en_curso` o `en_parada` | «Terminar» o «Sí, terminar» en el aviso | — | `por_cerrar` | Evento `abre_cierre`; muestra la pantalla de cierre |
| T5 | `en_curso` o `por_cerrar` | «Es solo una parada» | — | `en_parada` | Evento `parada`; la captura sigue |
| T6 | `en_parada` o `por_cerrar` | «Seguir» | — | `en_curso` | Evento `reanuda`. **El movimiento no reanuda**: si el vehículo se mueve en `en_parada`, el viaje sigue en `en_parada` y la captura continúa; solo cambia la conducción |
| T7 | `por_cerrar` | Mantener «Terminar» 1,5 s en la pantalla de cierre | — | `cerrado` | Evento `fin` y evento `captura_detenida` (cese efectivo); se calcula la revisión recalculada (§5) |
| T8 | `por_cerrar` | Sin respuesta | — | `por_cerrar` | **No hay cierre automático** (D-MR-3); la captura sigue; recordatorio por notificación |
| T9 | `en_curso`, `en_parada` o `por_cerrar` | «Cancelar este viaje» y confirmar | Confirmación explícita en un segundo paso | `cancelado` | Evento `anulacion` con motivo opcional y evento `captura_detenida` |
| T10 | `cancelado` | «Deshacer» (10 s) o «Recuperar» | Ver §3.5 | `por_cerrar` o `cerrado` | Evento `recuperacion`; la captura **no** se reanuda |
| T11 | `cerrado` | Agregar evidencia | — | `cerrado` | Evento `evidencia` y una **revisión nueva** de costos (§5.3); no cambia el estado |
| T12 | `cerrado` | Corregir un dato | — | `cerrado` | Evento `correccion` con `reemplazaA`; revisión nueva de costos |

Con T4 + T7 se cierra desde `en_curso` y desde `en_parada` (1.0 omitía el cierre desde `en_parada`). Con T5 + T6 desde `por_cerrar`, el usuario puede arrepentirse del cierre sin cancelarlo.

### 3.3 Flujo manual sin GPS

Sin permiso, sin GPS o con lectura vieja, la conducción es `desconocido` y el viaje funciona en manual:

1. Las acciones T1, T4, T5, T6, T7 y T9 piden **«Confirmo que estoy detenido»** con un toque deliberado, separado del botón de la acción. Queda registrado como `confirmacionDetenido` en el evento de la acción.
2. Si en ese lapso llega una lectura `en_movimiento`, la confirmación se invalida y la acción se rechaza.
3. Los km se completan al cerrar con odómetro o TRIP escritos o leídos de una foto confirmada (ambos `declarado`, D-MR-6) o con la ruta prevista rotulada `estimado`. Si no hay ninguno, quedan `faltante`.
4. Las duraciones salen de los eventos del usuario en el mismo arranque (§7.1); si no, quedan desconocidas.

**Confirmación explícita ≠ cancelación automática.** Una cancelación siempre es T9 con dos pasos del usuario. No hay cancelación por tiempo, por falta de GPS, por reinicio ni por un viaje antiguo.

### 3.4 Captura: inicio, interrupción y cese

La captura tiene sus propios eventos, registrados aunque la pantalla no cambie:

| Evento | Cuándo | Origen |
|---|---|---|
| `captura_iniciada` | Al iniciar el viaje con permiso, o al conceder el permiso durante el viaje | `app` |
| `captura_interrumpida` | Se detecta un hueco: caída de la app, reinicio, permiso revocado, servicio detenido por el sistema | `app` |
| `captura_reanudada` | El usuario reabre la app con el viaje activo y el permiso vigente; nunca sola tras un reinicio | `app` tras acción del usuario |
| `captura_detenida` | Cese efectivo tras T7 o T9 | `app` |

`captura_interrumpida` guarda el último instante con evidencia y el primero tras el hueco, si se conocen. El tramo intermedio no aporta km ni minutos (I-7).

### 3.5 Recuperar un viaje cancelado (T10)

- **«Deshacer»:** solo en los 10 s siguientes a T9, en el mismo arranque. Devuelve el viaje a `por_cerrar` si estaba activo, o a `cerrado` si la anulación era de un viaje cerrado.
- **«Recuperar»:** solo dentro de un plazo visible desde la anulación. **30 días desde la anulación, APROBADO por el propietario (A-102, 30-11-2026)** como ventana de recuperación rápida, sin eliminación automática. Pasado el plazo, el viaje sigue cancelado y visible: no se purga ni se impide corregirlo como registro antiguo. Siempre devuelve a `por_cerrar` un viaje que estaba activo, para revisarlo detenido.
- **No inventa duración:** el tiempo entre `anulacion` y `recuperacion` no es tiempo del viaje. Queda como intervalo sin evidencia; la duración del viaje es parcial o desconocida si no se acredita.
- **No resucita la captura:** la captura queda detenida. Si el usuario sigue en viaje, la reanuda con T6 y se registra `captura_reanudada`.
- **No abre un segundo viaje activo:** si el vehículo ya tiene otro viaje activo, «Recuperar» solo permite devolverlo a `cerrado` o dejarlo cancelado.
- **Revisión separada:** recuperar un viaje antiguo lo lleva a una pantalla de revisión (km, tiempos y evidencia), distinta de la del viaje activo.

### 3.6 Transiciones inválidas (deben rechazarse y probarse)

- Cualquier acción del viaje con conducción `en_movimiento`, incluso con `confirmacionDetenido = true`.
- Una acción con `desconocido` sin confirmación vigente, o con una confirmación de otra acción, de otro arranque o vencida.
- Una acción cuyo estado de partida ya no es el vigente al completarla.
- Cualquier cambio del viaje con origen `sensor` o `app`.
- Iniciar o recuperar a activo un segundo viaje del mismo vehículo.
- Cambiar de vehículo con un viaje abierto.
- Reanudar desde `cerrado` (se corrige con T12 y no se reabre).
- Cerrar o cancelar automáticamente por tiempo, por falta de GPS o por reinicio.

---

## 4. Casos límite

| Caso | Comportamiento esperado |
|---|---|
| **Parada larga** | Sigue en `en_parada` o `por_cerrar` todo lo que dure; nada se cierra solo. El tiempo detenido **no** se asigna a espera comercial; el usuario la declara si corresponde |
| **Semáforo o congestión** | Conducción `detenido` momentáneo; el viaje no cambia y no se asigna espera |
| **Movimiento durante una parada** | El viaje sigue en `en_parada`; la captura continúa; el usuario pulsa «Seguir» cuando quiera |
| **Cierre o caída de la app** | Al reabrir se reconstruye desde los eventos; se registra `captura_interrumpida`; el hueco queda desconocido |
| **Reinicio del teléfono** | Igual que el anterior. Nuevo arranque (§7.1); la captura no se reinicia sin una acción del usuario |
| **Pérdida de GPS** | Conducción `desconocido`; flujo manual (§3.3); el tramo queda sin distancia |
| **Revocar el permiso a mitad del viaje** | `captura_interrumpida` con aviso; el viaje sigue en manual |
| **Cambio de hora o de zona** | Los eventos guardan reloj con desfase y zona IANA. Las duraciones salen del monotónico **solo dentro del mismo arranque**; entre arranques, la duración es parcial. Si el reloj retrocede, no hay duraciones negativas y se marca `horaEditada` como hoy |
| **Confirmación vieja** | Se rechaza la acción y se vuelve a pedir |
| **Evento repetido con el mismo id** | Mismo contenido: sin efecto. Distinto contenido: se rechaza como conflicto (§7.2) |
| **Reintento con id distinto** | Se detecta por la clave de idempotencia de la acción (§7.2); no se duplica |
| **Reinicio del TRIP durante el viaje** | La lectura menor se registra como **reinicio**, no como error (lo que ya existe en #57). La distancia se suma por segmentos, cada uno con su procedencia |
| **Odómetro menor que el anterior** (no TRIP) | Se rechaza con aviso; se corrige con T12 |
| **Cancelar y deshacer** | T9 → T10; los km con evidencia se conservan; nada se duplica; el lapso cancelado no suma |
| **Recuperar tras días** | §3.5: vuelve a revisión, sin duración ficticia, sin captura y sin segundo viaje activo |
| **Viaje cancelado con gastos pagados** | Fuera de costos del servicio y de calibración, pero las compras o cobros pagados **siguen en el registro de caja** (§5.6) |
| **Carga de combustible parcial** | Se registra como parcial según A-91 |
| **Boleta sin litros** | Monto `comprobado`; litros `faltante` o `declarado`; nunca se inventan |
| **Viaje sin evidencia** | Se conserva con sus datos `declarado`, `medido` o `faltante`; el histórico no se rellena |
| **Escritura fallida** | No se muestra «quedó guardado»; se informa y se reintenta sin perder lo anterior (§7.2) |
| **Sin red al compartir** | Un archivo local puede guardarse o pasarse a otra app; un envío externo queda preparado |

---

## 5. Estados económicos del viaje

### 5.1 Reutilización del contrato real

Cada etapa económica **es un resultado del contrato A-89 existente**, no un total nuevo. Se reutilizan sin cambios:

- **Modalidad:** `simplificada` o `detallada` (`Modalidad`).
- **Cobertura:** `Cobertura = Record<ItemId, EstadoPartida>` con los **ocho estados** de `ESTADOS_PARTIDA`: `incluido`, `cero_declarado`, `cero_comprobado`, `cero_inicial_sin_confirmar`, `desconocido`, `no_aplicable`, `excluido_modalidad` y `excluido_usuario`.
- **Exclusiones y motivo:** `exclusiones` (`desgaste` o `gastosFijos`, motivo `usuario` o `modalidad`), con las reglas de coherencia de `snapshotV4Schema`.
- **Medidas** (`MedidasModalidad` de `src/engine/modalidad.ts`): `operativo` (desembolsos + desgaste), `antes_meta_costo` (con gastos fijos; `null` en simplificada), `base` (con remuneración objetivo), `sugerido`, y los saldos `saldo`, `excedente`, `antes_meta_resultado` y `sobre_meta`.
- **Tipo de cota** (`Bounded`): `estimado`, `cotaInferior` o `cotaSuperior`. Si falta una partida del costo, la medida es **cota inferior**, no `null` ni cero.
- **Remuneración aparte:** la remuneración objetivo **no** cuenta como faltante del costo (`faltantesDelCosto` la excluye). Que falte la remuneración no convierte el costo en faltante.
- **Redondeo vigente:** cada medida conserva su `presentado`, calculado desde la fracción interna con la política de `src/engine/rounding.ts` (estimado al peso, cota inferior hacia abajo, cota superior hacia arriba; precio sugerido ya redondeado a 1.000 por A-50).
- **Base CLP:** `neto` o `con_iva` (`Base` del contrato de campo), sin IVA automático.
- **Versiones y parámetros:** `versiones.motor`, `versiones.formulas`, `versiones.datos` y los `parametros` con su procedencia (`economiaSchema`).

### 5.2 Etapas

| Etapa | Cuándo | Entradas |
|---|---|---|
| **Estimado** | Antes de partir (`planificado`) | Ruta prevista; rendimiento de referencia o confirmado; precio declarado o de referencia; peajes manuales |
| **Recalculado** | Al cerrar (T7) | Km y duraciones con evidencia del GPS donde los haya; el resto como en el estimado |
| **Con evidencia** | Después de cerrar, por cada T11 o T12 | Odómetro confirmado, boleta, cartola e intervalos válidos |

### 5.3 Revisiones: identidad, corte y entradas selladas

- Cada etapa produce una **revisión** con identidad propia, número creciente por viaje, instante de corte (qué eventos incluye) y referencia a las **entradas selladas** usadas (snapshot o parámetros con su huella).
- **Agregar evidencia crea una revisión nueva.** Nunca reescribe el estimado, la cotización emitida ni una revisión anterior.
- Una cotización emitida conserva su snapshot (v1 a v4) intacto; el viaje solo lo **referencia**.

### 5.4 Clase de una partida derivada

- La partida de combustible = km × (1 / rendimiento) × precio. **Su clase es la de su dato más débil.** Km medidos por GPS con rendimiento estimado dan una partida `estimado`, no `medido`.
- Una boleta acredita el **monto de una compra**; no convierte en comprobada la partida de combustible del viaje. Solo hay costo `comprobado` de un viaje si una conciliación explícita asigna la compra a ese viaje y el criterio está acordado con Codex (#12).
- Una cartola acredita el **cobro conciliado** de un pórtico; la partida de peajes es `comprobado` solo si cubre todos los pórticos del viaje. Si cubre una parte, la partida conserva la clase del resto.
- **No se eleva una partida entera por la fuente de un parámetro.**

### 5.5 Diferencias entre revisiones

- Solo se calcula una diferencia si ambas revisiones son **comparables**: misma modalidad, misma base CLP, mismas exclusiones y el mismo tipo de cota en la medida comparada.
- La diferencia es **exacta** con la política CLP vigente: se resta la fracción interna y se presenta con el redondeo de §5.1. La suma de las diferencias por partida es exactamente la diferencia total.
- Si una partida pasa de `desconocido` a un valor, se informa como «ahora se conoce», no como ahorro ni sobrecosto. Si una revisión es cota inferior, la diferencia también lo es o no se muestra.
- **Sin causalidad no demostrada:** la frase dice qué dato cambió («km: 42 → 46, medido»), no por qué («desvío») salvo que el usuario lo declare.

### 5.6 Precio cobrado, precio sugerido y caja

- **Precio sugerido** (`sugerido`, A-50) y **precio cobrado** (`cobrado` del contrato de campo, `declarado` o `comprobado`) son datos distintos y nunca se mezclan.
- Los saldos (`saldo`, `excedente`, etc.) se calculan contra el precio cobrado si existe; si no, no se muestran.
- **Viaje cancelado:** queda fuera de costos del servicio y de calibración, pero las compras y cobros que se pagaron **siguen en el registro de caja** (como hoy en #57 para viajes personales: combustible y gastos pagados).

### 5.7 Rendimiento sugerido (D-MR-5)

Un intervalo válido produce una **sugerencia** (§8). Pasa a ser la referencia solo con un **evento de confirmación** del usuario y si se cumplen los criterios de suficiencia de #12. Calibración y validación usan muestras separadas.

### 5.8 Históricos

Recalcular para mostrar no escribe nada. Abrir un viaje cerrado o una cotización produce **cero escrituras**, como H1–H3.

---

## 6. Capa de análisis económico (contrato de §5.9 de 37)

Es una capa **complementaria**: lee el contrato de §5 y nunca lo modifica.

### 6.1 Indicadores por unidad

Cada indicador declara cuatro cosas:

| Campo | Regla |
|---|---|
| **Numerador** | Una medida concreta de `MedidasModalidad` (`operativo`, `antes_meta_costo`, `base`) o un saldo (`excedente`, `antes_meta_resultado`) |
| **Denominador** | Km, hora, kg, caja, pallet o entrega; conocido, finito y positivo, con su procedencia |
| **Cobertura** | La del numerador: si es cota inferior, el indicador también; si el denominador es estimado, se rotula |
| **Unidad** | Texto fijo (`CLP/km`, `CLP/h`, `CLP/kg`…) en la base CLP del numerador |

- Denominador nulo, cero, negativo o no finito: `no_disponible`.
- **Significado según modalidad:** en simplificada no existe «costo con gastos fijos»; un excedente de caja no es utilidad económica.
- **Uso interno:** los indicadores de costo son del transportista y **nunca se publican** en la cotización al cliente.

### 6.2 Equivalencia estructurada de escenarios

Dos escenarios solo se comparan si coinciden en todas estas dimensiones:

| Dimensión | Qué se exige |
|---|---|
| Vehículo y configuración | Mismo vehículo o mismo tipo y configuración declarada |
| Servicio | Mismo origen, destino, paradas, carga y retorno, salvo la dimensión que se está comparando |
| Moneda y base | CLP, misma base (`neto` o `con_iva`) |
| Horizonte | Mismo alcance (un viaje, un día) |
| Modalidad y exclusiones | Mismas; mismos costos incluidos |
| Cobertura | Ambos completos, o la comparación se rotula como parcial |

- Si no son equivalentes, no se comparan.
- **Estimados incompletos** (cota inferior) no producen una recomendación concluyente: se muestran los valores y la frase «faltan datos para concluir».

### 6.3 Valoración del tiempo y umbral de indiferencia

- La valoración CLP/h es opcional y solo para el tiempo **incremental** no imputado en A-89. No se vuelven a sumar remuneración, ayudantes, gastos fijos ni horas ya imputadas. **El valor del tiempo se aplica una sola vez.**
- Con ΔC = costo(B) − costo(A) y ΔT = tiempo(B) − tiempo(A), en horas:

| Caso | Resultado |
|---|---|
| ΔC > 0 y ΔT < 0 (B cuesta más y ahorra tiempo) | Umbral = ΔC / |ΔT|: B conviene si el tiempo vale más que el umbral |
| ΔC < 0 y ΔT > 0 (B cuesta menos y tarda más) | Umbral = |ΔC| / ΔT: A conviene si el tiempo vale más que el umbral |
| ΔC ≤ 0 y ΔT ≤ 0, al menos uno < 0 | B domina; sin umbral |
| ΔC ≥ 0 y ΔT ≥ 0, al menos uno > 0 | A domina; sin umbral |
| ΔC = 0 y ΔT = 0 | Empate |
| ΔT = 0 y ΔC ≠ 0 | Dominancia por costo; sin dividir |

- El umbral es siempre **positivo** y solo existe con signos opuestos.
- **Límites numéricos:** |ΔT| bajo la resolución de la medida (hipótesis: 1 min) se trata como 0; valores no finitos dan `no_disponible`. El umbral se presenta hacia abajo (`displayThreshold`).
- Ejemplo ficticio: ΔC = $3.000, ΔT = −40 min → umbral $4.500/h.

### 6.4 Simulación

Diferencia = alternativo − base, con el mismo contrato y la misma política CLP. Clase `simulado`. Si se guarda, va en un registro separado y versionado (§8, `Escenario`).

### 6.5 Casos de prueba propuestos para Codex

- Paridad A-89 intacta y cero escrituras al consultar.
- Denominador cero, nulo, negativo o no finito.
- Cota inferior en el numerador.
- Escenarios no equivalentes en cada dimensión de §6.2.
- No doble conteo de tiempo, gastos fijos, ayudantes, TAG y retorno.
- Las seis filas de §6.3, incluido el umbral de $4.500/h y |ΔT| bajo la resolución.
- Escenarios fuera de viajes reales y de la calibración.
- Funcionamiento sin conexión con datos manuales.

---

## 7. Persistencia y tiempo

### 7.1 Reloj, arranque y orden

- Cada evento guarda: `reloj` (ISO con desfase), `zona` (IANA), `arranqueId` (identidad del arranque del proceso o del teléfono) y `monotonicoMs` (relativo a ese arranque).
- **Orden durable por viaje:** `secuencia`, entero creciente sin huecos dentro del viaje, asignado al escribir. El orden de los eventos es la secuencia, no el reloj.
- **Duraciones:** solo se resta `monotonicoMs` entre eventos con el mismo `arranqueId`. Entre arranques distintos, la duración de ese tramo es desconocida; la duración total es **parcial** y se dice así.
- Nunca hay duraciones negativas. Un reloj que retrocede marca `horaEditada`.

### 7.2 Escritura atómica e idempotencia

- Cada acción del usuario se escribe en **una transacción**: sus eventos (por ejemplo, `fin` + `captura_detenida`) y la actualización de la proyección entran juntos o no entra ninguno.
- **Mismo `id`, mismo contenido:** sin efecto. **Mismo `id`, distinto contenido:** conflicto, se rechaza y se informa.
- **Reintento con `id` distinto:** cada acción lleva `claveAccion` (generada al iniciar el gesto). Una segunda escritura con la misma `claveAccion` se descarta.
- **Referencias válidas:** `reemplazaA` y las referencias de evidencia deben apuntar a eventos existentes del mismo viaje; la `secuencia` debe ser la siguiente.
- **Datos por tipo discriminado:** cada `tipo` de evento tiene su forma estricta con límites (largo de textos, cantidad de referencias). No hay un `Record` libre: un registro importado con campos desconocidos se rechaza.

### 7.3 Respaldo

- Un **formato de respaldo nuevo y versionado** incluye eventos, evidencia, sugerencias y escenarios. Los respaldos v1 y v2 existentes siguen leyéndose sin cambios.
- Los objetos sellados de #57 se copian con sus **bytes y sellos originales**; no se resellan.
- **Restauración atómica:** se valida todo el archivo antes de escribir; si algo falla, no se escribe nada. Tras restaurar, la proyección a #57 se recalcula y se compara; si no coincide, se revierte.
- Conflictos de identificadores: como A-91, sin alterar originales sellados.

### 7.4 Retención y privacidad

- Se aplica A-38 a km y minutos: si no se pueden retener, tampoco las partidas que permitirían reconstruirlos.
- Las trazas GPS y las fotos son datos personales: quedan en el teléfono, con conservación definida por el usuario (D-MR-10) y fuera de los respaldos salvo que el usuario las incluya.
- **Ningún dato real ni personal entra en Git**, ni en fixtures ni en ejemplos.

### 7.5 Cancelados y calibración

Los viajes cancelados no entran a costos del servicio, indicadores ni calibración. Sus gastos pagados siguen en caja (§5.6).

### 7.6 Borrado de datos personales

«Solo agregar» es la regla operativa, pero **no impide el borrado autorizado** de datos personales pedido por el usuario (trazas, fotos, notas). El borrado se registra con un evento sin el contenido borrado. **No hay purga automática.**

---

## 8. Esquemas de datos (documentales)

Tipos en TypeScript **solo como especificación**; no existen en el código. Los nombres se ajustan con Codex.

```ts
// Reutilizados sin cambios (existen en el código):
//   ItemId, ItemCategory               src/engine/types.ts
//   Modalidad, EstadoPartida, Cobertura src/shared/modalidad.ts
//   MedidasModalidad, MedidaModalidad  src/engine/modalidad.ts  (Bounded: estimado | cotaInferior | cotaSuperior)
//   Procedencia, DatoEconomico         src/shared/procedencia.ts (o su extensión versionada, §2.4)
//   Economia                           src/shared/snapshot.ts
//   Base, Tiempos                      src/shared/campo/tipos.ts

type EjeViaje = 'planificado' | 'en_curso' | 'en_parada' | 'por_cerrar' | 'cerrado' | 'cancelado';
type EjeConduccion = 'detenido' | 'en_movimiento' | 'desconocido';

interface Cabecera {
  formato: 1;                 // versión del registro de eventos
  id: string;                 // UUID del evento
  claveAccion: string;        // idempotencia del gesto (§7.2)
  viajeId: string;
  secuencia: number;          // orden durable por viaje, sin huecos (§7.1)
  reloj: string;              // ISO con desfase
  zona: string | null;        // IANA
  arranqueId: string;         // identidad del arranque (§7.1)
  monotonicoMs: number | null;
  conduccion: EjeConduccion;  // valor vigente al completar la acción
}

interface AccionUsuario extends Cabecera {
  origen: 'usuario';
  confirmacionDetenido: boolean;   // solo válida con conduccion 'desconocido' (§3.1, §3.3)
}

type EventoViaje =
  | (AccionUsuario & { tipo: 'inicio' })
  | (AccionUsuario & { tipo: 'abre_cierre' })
  | (AccionUsuario & { tipo: 'parada' })
  | (AccionUsuario & { tipo: 'reanuda' })
  | (AccionUsuario & { tipo: 'fin' })
  | (AccionUsuario & { tipo: 'anulacion'; motivo: string | null })              // ≤ 120 caracteres
  | (AccionUsuario & { tipo: 'recuperacion'; hacia: 'por_cerrar' | 'cerrado' })
  | (AccionUsuario & { tipo: 'evidencia'; refs: RefEvidencia[] })               // ≤ 10
  | (AccionUsuario & { tipo: 'correccion'; reemplazaA: string; campo: string; motivo: string | null })
  | (AccionUsuario & { tipo: 'segmento_tiempo'; segmento: keyof Tiempos; minutos: number | null })
  | (AccionUsuario & { tipo: 'borrado_personal'; objetivo: 'traza' | 'foto' | 'nota'; ref: string })
  | (Cabecera & { origen: 'sensor'; tipo: 'conduccion' })                       // nunca cambia EjeViaje
  | (Cabecera & { origen: 'app'; tipo: 'captura_iniciada' | 'captura_reanudada' | 'captura_detenida' })
  | (Cabecera & { origen: 'app'; tipo: 'captura_interrumpida';
                  ultimaEvidencia: string | null; primeraTrasHueco: string | null });

interface RefEvidencia { tipo: 'odometro' | 'trip' | 'boleta' | 'cartola' | 'foto'; ref: string } // ref local, sin contenido

type ProyeccionViaje57 = 'en curso' | 'cerrado' | 'anulado';   // §1.5

interface RevisionCosto {
  formato: 1;
  id: string;
  viajeId: string;
  numero: number;                        // creciente por viaje
  etapa: 'estimado' | 'recalculado' | 'con_evidencia';
  corte: { secuencia: number; reloj: string };  // eventos incluidos
  entradas: { snapshotRef: string | null; huella: string };  // entradas selladas
  modalidad: Modalidad;
  base: 'neto' | 'con_iva' | null;
  cobertura: Cobertura;                  // ocho estados
  exclusiones: { partida: 'desgaste' | 'gastosFijos'; motivo: 'usuario' | 'modalidad' }[];
  partidas: { item: ItemId; categoria: ItemCategory; monto: number | null; clase: ClaseDato }[]; // clase del dato más débil (§5.4)
  medidas: MedidasModalidad;             // operativo, antes_meta_costo, base, sugerido y saldos, con su cota y presentado
  precioCobrado: DatoEconomico | null;   // distinto de medidas.sugerido
  versiones: Economia['versiones'];
  fechaCivil: string;                    // America/Santiago
}

interface DiferenciaRevisiones {
  desde: string; hacia: string;          // ids de RevisionCosto comparables (§5.5)
  medida: keyof MedidasModalidad;
  porPartida: { item: ItemId; delta: number | null; tipo: 'cambio' | 'ahora_se_conoce' | 'ya_no_se_conoce';
                datoCambiado: string | null }[];   // qué dato, sin causa inferida
  // invariante: suma exacta de delta = diferencia de la medida, con la política CLP
}

interface SugerenciaRendimiento {
  formato: 1;
  id: string;
  vehiculoId: string;
  kmL: number;
  metodo: { version: string; criterios12: string };  // versión del método y de los criterios de #12
  intervalos: string[];                  // ids de intervalos válidos A-91, sin solapamiento
  muestra: 'calibracion';                // nunca 'validacion'
  evidencia: RefEvidencia[];
  creadaEl: string;
  // el estado (sugerida, confirmada, descartada) se deriva de eventos 'confirma_sugerencia'
  // o 'descarta_sugerencia'; el registro no se edita
}

interface Escenario {
  formato: 1;
  id: string;
  version: number;                       // nueva versión al cambiar entradas
  clase: 'simulado';
  base: { tipo: 'viaje' | 'escenario'; id: string } | null;
  equivalencia: {
    vehiculo: string; configuracion: string | null;
    servicio: { origen: string; destino: string; paradas: number; carga: string; retorno: boolean };
    base: 'neto' | 'con_iva'; horizonte: 'viaje' | 'dia';
    modalidad: Modalidad; exclusiones: RevisionCosto['exclusiones'];
  };
  observados: Record<ParametroEconomico, DatoEconomico | undefined>;  // copiados del viaje, con su clase
  simulados: Record<ParametroEconomico, DatoEconomico | undefined>;   // clase 'simulado'
  resultado: { medidas: MedidasModalidad; cobertura: Cobertura };
  valorTiempoClpHora: number | null;     // solo componente incremental (§6.3)
}

interface Indicador {
  nombre: 'costo_km' | 'costo_hora' | 'costo_unidad' | 'beneficio_hora' | 'beneficio_km';
  numerador: keyof MedidasModalidad;
  denominador: { unidad: 'km' | 'h' | 'kg' | 'caja' | 'pallet' | 'entrega'; valor: number | null; clase: ClaseDato };
  unidad: string;                        // p. ej., 'CLP/km', en la base del numerador
  valor: number | null;
  cota: 'estimado' | 'cotaInferior' | 'cotaSuperior' | null;
  estado: 'ok' | 'parcial' | 'no_disponible';
  significado: string;                   // según modalidad A-89
  publico: false;                        // nunca va a la cotización al cliente
}
```

---

## 9. Invariantes

| ID | Invariante |
|---|---|
| I-1 | Ningún evento con `origen` `sensor` o `app` cambia el eje viaje |
| I-2 | Ninguna acción del viaje se acepta con conducción `en_movimiento`, aunque `confirmacionDetenido = true` |
| I-2b | Con `desconocido`, una acción exige una confirmación vigente: misma acción, mismo arranque, dentro del plazo y sin lectura `en_movimiento` intermedia |
| I-3 | «Es solo una parada» nunca produce `cerrado` ni `cancelado` |
| I-4 | No existe transición a `cerrado` o `cancelado` sin una acción del usuario; no hay cierre ni cancelación automáticos |
| I-5 | Repetir un evento con el mismo `id` y contenido no cambia nada; con distinto contenido es un conflicto; la misma `claveAccion` no se aplica dos veces |
| I-6 | Las duraciones solo restan `monotonicoMs` del mismo `arranqueId`; nunca son negativas; entre arranques son desconocidas |
| I-7 | Un tramo sin evidencia no aporta km ni minutos (`null`), nunca 0 ni un valor inventado |
| I-8 | Una lectura de foto confirmada conserva la clase `declarado`; nunca `comprobado` |
| I-9 | Abrir o recalcular un histórico produce cero escrituras |
| I-10 | La proyección a #57 respeta exactamente `en curso`/`cerrado`/`anulado`; respaldos v1/v2, snapshots v1–v4 y sellos no cambian; el lector antiguo de procedencia no acepta tipos nuevos |
| I-11 | Entre revisiones comparables, la suma de diferencias por partida es exactamente la diferencia de la medida |
| I-12 | Un `Escenario` nunca se lee como viaje ni entra a una `SugerenciaRendimiento` |
| I-13 | La valoración del tiempo se aplica una sola vez y nunca se suma a remuneración, ayudantes, gastos fijos ni horas ya imputadas |
| I-14 | Un indicador con denominador nulo, cero, negativo o no finito es `no_disponible` |
| I-15 | Una `SugerenciaRendimiento` usa solo muestras de calibración con intervalos sin solapamiento y cambia la referencia solo con un evento de confirmación |
| I-16 | La conectividad nunca cambia el viaje ni la procedencia |
| I-17 | La clase de una partida derivada es la de su dato más débil |
| I-18 | Agregar evidencia o corregir crea una revisión nueva; ninguna revisión, cotización ni snapshot se reescribe |
| I-19 | La conducción `detenido` nunca asigna minutos a espera, carga ni descarga |
| I-20 | Recuperar un viaje no suma el lapso cancelado, no reanuda la captura y no deja dos viajes activos del mismo vehículo |
| I-21 | Un viaje cancelado no entra a costos, indicadores ni calibración, pero sus gastos pagados siguen en caja |
| I-22 | Una medida con faltantes del costo es cota inferior; la remuneración faltante no vuelve faltante el costo |
| I-23 | No se captura ubicación fuera de un viaje activo |

---

## 10. Matriz de validación para Codex

La validación es **documental**: Codex coteja el contrato contra el código real y amplía la matriz con casos negativos. No exige implementar nada.

| Bloque | Qué validar | Casos negativos mínimos |
|---|---|---|
| V-1 Estados | §2, §3, I-1 a I-6, I-16, I-20, I-23 | Sensor que intenta reanudar; acción en movimiento con confirmación; confirmación vencida o de otra acción; estado cambiado al completar; segundo viaje activo al recuperar |
| V-2 Casos límite | §4 completo | Un caso por fila, con datos ficticios |
| V-3 Compatibilidad | §1.5, §2.4, §7.3, I-10 | Respaldos v1/v2, snapshots v1–v4 y `antes-de-a92.json` sin cambios byte a byte; lector antiguo que rechaza un tipo de fuente nuevo |
| V-4 Procedencia | §2.4, §5.4, I-7, I-8, I-17 | Elegir la vía (a) o (b); partida de combustible con km GPS y rendimiento estimado que no sube a `medido`; boleta que no comprueba la partida |
| V-5 Costos | §5, I-9, I-11, I-18, I-21, I-22 | Ocho estados en las tres etapas; cota inferior conservada; remuneración faltante; revisiones no comparables; evidencia que no reescribe |
| V-6 Análisis | §6, I-12 a I-14 | Cada dimensión de §6.2; seis casos de §6.3; denominador no finito; indicador no publicado |
| V-7 Persistencia y esquemas | §7, §8 | Mismo id con distinto contenido; reintento con otro id; secuencia con hueco; tipo desconocido en importación; restauración que falla a mitad; duración entre arranques |

El resultado de Codex se registra en el PR #69. Si pide cambios, se publica una versión 1.2.

---

## 11. Historial de versiones

| Versión | Fecha | Cambio |
|---|---|---|
| 0.1 | 30-11-2026 | Primer borrador (`f770883`): ejes, T1–T12, casos límite, estados económicos y capa de análisis |
| 1.0 | 30-11-2026 | Definitiva para validación (`dfbc346`): esquemas documentales, invariantes, matriz V-1 a V-7 y TRIP alineado con #57 |
| 1.1 | 30-11-2026 | Auditoría de GPT 7272508412: el usuario es el único que cambia el viaje (T4 y T6), guarda común al completar, flujo manual sin GPS, cierre desde parada, recuperación acotada, eventos de captura; contrato A-89 real (ocho estados, cota inferior, medidas, base, versiones, revisiones selladas, clase del dato más débil); arranque y orden durable, atomicidad, datos discriminados, respaldo nuevo y borrado personal; equivalencia estructurada y umbral con signos. Invariantes I-17 a I-23 |
| 1.1.1 | 30-11-2026 | Enmienda sin cambios técnicos: plazo de recuperación de 30 días aprobado por el propietario (A-102, §3.5). Codex valida esta versión después de A1 |

---

## 12. Trazabilidad de la auditoría 7272508412

| Hallazgo de GPT | Dónde se resuelve |
|---|---|
| T6: el sensor reanudaba el viaje | §1.2, T6, I-1 |
| T4 era una transición de la app | §2.1, §2.5, T4 |
| No abrir formularios ni pedir toques al conducir | §1.3, §2.5 |
| T9 sin guarda de velocidad | §3.1 (guarda común aplicada a T9) |
| Comprobar estado vigente al completar; invalidar confirmación vieja; nunca en movimiento | §3.1, I-2, I-2b |
| Flujo manual sin GPS; confirmación ≠ cancelación automática | §3.3, I-4 |
| Faltaba cerrar desde `en_parada` | T4 + T7 |
| Recuperar tras días: sin duración ficticia, sin captura, sin segundo viaje, plazos, revisión separada | §3.5, I-20 |
| Registrar cese, interrupción y recuperación de la captura | §3.4, §8 |
| Espera comercial no derivada de velocidad cero; segmentos A-89 | §2.2, `segmento_tiempo`, I-19 |
| Sin ubicación fuera del viaje | §1.8, I-23 |
| Ocho estados, modalidad, exclusiones, cobertura, cota inferior, base, versiones y parámetros | §5.1, `RevisionCosto` |
| `total: null` sustituía cotas inferiores; remuneración faltante | §5.1, I-22 |
| Distinguir desembolso, operativo, económico y remuneración; redondeo vigente | §5.1 (`MedidasModalidad`, `rounding.ts`) |
| Precio cobrado ≠ precio sugerido | §5.6 |
| Indicadores: numerador, denominador, cobertura, unidad; no publicar costos | §6.1, `Indicador` |
| Etapas versionadas con identidad, corte y entradas selladas; evidencia crea revisión | §5.3, I-18 |
| Diferencia solo comparable, exacta y sin causalidad | §5.5, `DiferenciaRevisiones` |
| Combustible estimado no pasa a medido; boleta y cartola | §2.4, §5.4, I-17 |
| Enum estricto de procedencia; extensión o adaptador; fecha civil y vigencia | §2.4, I-10 |
| Reloj por arranque y orden durable | §7.1, I-6 |
| UUID, atomicidad, payload distinto, reintentos, referencias, tipos discriminados | §7.2, §8, I-5 |
| Respaldo nuevo versionado, restauración atómica y rollback | §7.3 |
| A-38 y privacidad; nada personal en Git | §7.4 |
| Borrado autorizado sin purga automática | §7.6 |
| Cancelados fuera de calibración, gastos pagados en caja | §5.6, §7.5, I-21 |
| Equivalencia estructurada; estimados incompletos sin recomendación | §6.2 |
| Umbral solo positivo con signos opuestos; dominancia, empate y límites | §6.3 |
| Sugerencia con método, intervalos sin solapar, #12, evidencia y confirmación por evento | §5.7, `SugerenciaRendimiento`, I-15 |
| Identidad y versión de escenarios; observados ≠ simulados | `Escenario` |
