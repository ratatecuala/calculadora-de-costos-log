# 38 · Contratos técnicos de Modo Ruta: estados del viaje, estados económicos y capa de análisis

**Estado: versión 1.0, definitiva para la validación de Codex (30-11-2026).** Es solo documentación y no autoriza programar, cambiar formatos históricos, A-89 ni A1. La pidió el propietario el 30-11-2026, 05:02 hora de Chile («prepara los contratos técnicos definitivos de Modo Ruta, incluyendo la capa de análisis económico, para posterior validación de Codex»; [registro en #43](https://github.com/ratatecuala/calculadora-de-costos-log/issues/43#issuecomment-7272446661)). También responde a la [auditoría de GPT sobre `504c9b8`](https://github.com/ratatecuala/calculadora-de-costos-log/pull/69#issuecomment-7272366041). Se enmarca en A-100 y A-101 ([37](37-plan-modo-ruta.md)).

Pasa a **ACORDADO TÉCNICAMENTE** cuando Codex lo valide (§10) y a **APROBADO** con la decisión del propietario. Hasta entonces, cualquier cambio sube la versión (1.1, 1.2…) y se anota en §11.

**Autor:** Claude Code. **Revisión pendiente:** Codex (contrato y matriz) y GPT (auditoría).

---

## 1. Principios

1. **Cuatro ejes independientes:** viaje, conducción, conectividad y procedencia. Ningún eje cambia otro por sí mismo, salvo las reglas explícitas de §3.
2. **Solo agregar.** Cada cambio es un **evento** nuevo; el estado se deriva de los eventos. Nada se edita ni se borra; las correcciones son eventos nuevos.
3. **Formatos históricos intactos.** Hoy `Viaje.estado` de #57 admite `'en curso' | 'cerrado' | 'anulado'` (`src/medicion/modelo.ts`). Los estados nuevos se derivan de un registro de eventos **adicional y versionado**. La proyección hacia el formato actual es:
   - En curso, En parada y Por cerrar → `en curso`;
   - Cerrado → `cerrado`;
   - Cancelado → `anulado`.

   Un viaje antiguo sin eventos se lee como hoy. Cambiar el formato requiere autorización aparte.
4. **El usuario decide el viaje.** Solo una acción del usuario inicia, termina, cancela o reanuda. Los sensores informan, nunca deciden (D-MR-3).
5. **Faltante no es cero.** Un dato sin evidencia es `faltante` o desconocido, con la regla de AGENTS.md §4.
6. **Mismas fórmulas.** Los costos se calculan con el motor existente y con A-89, sin fórmulas nuevas. La capa de análisis (§6) usa las mismas fórmulas.

---

## 2. Ejes y valores

### 2.1 Viaje (lo decide el usuario)

| Estado | Significado | Proyección a #57 |
|---|---|---|
| `planificado` | Destino y estimado preparados; no ha partido | Sin registro de viaje (borrador) |
| `en_curso` | Iniciado por el usuario | `en curso` |
| `en_parada` | El usuario dijo «Es solo una parada» | `en curso` |
| `por_cerrar` | La app preguntó «¿Terminaste el viaje?» y no hay respuesta | `en curso` |
| `cerrado` | El usuario terminó el viaje | `cerrado` |
| `cancelado` | El usuario canceló; anulado con motivo, sin borrar | `anulado` |

### 2.2 Conducción (la informan los sensores)

| Valor | Condición propuesta (hipótesis, D-MR-3) |
|---|---|
| `detenido` | Velocidad bajo el umbral de salida (hipótesis: 3 km/h) durante el tiempo mínimo (5 s), con precisión suficiente |
| `en_movimiento` | Velocidad sobre el umbral de entrada (hipótesis: 10 km/h) con precisión suficiente |
| `desconocido` | Sin GPS, sin permiso, precisión mala, ubicación aproximada o lectura vieja |

- **Histéresis:** entrar en movimiento y volver a detenido usan umbrales distintos. Entre ambos se conserva el valor anterior.
- **Precisión suficiente** y **lectura vieja** son parámetros por fijar con pruebas; no son coeficientes económicos.
- `desconocido` se trata como «puede estar en movimiento»: no hay formularios, no se cierra y no se cancela.

### 2.3 Conectividad

`con_red` y `sin_red`. **Nunca** cambia el viaje ni la procedencia. Solo decide si un envío externo o una consulta se hace ahora o queda preparado.

### 2.4 Procedencia (por partida)

Se reutilizan las clases existentes de `src/shared/procedencia.ts`: `medido`, `comprobado`, `declarado`, `estimado`, `simulado` y `faltante`. Las fuentes nuevas de D-AND-5 son **tipos de fuente**, no clases nuevas, y conservan su clase:

| Fuente | Clase | Nota |
|---|---|---|
| Escrito por el usuario | `declarado` | Igual que hoy |
| GPS del teléfono | `medido` (tipo `gps`) | Solo para km y tiempos; un tramo sin evidencia no se rellena |
| Foto leída y confirmada | `declarado` (tipo `foto_confirmada`) | D-AND-5: nunca se promueve a `comprobado` |
| Documento (boleta o cartola) confirmado | `comprobado` solo para el **monto pagado** de ese documento | No convierte en comprobado el consumo del viaje |
| Intervalo de rendimiento válido (A-91) | `medido` para el **rendimiento medio del intervalo** | No es el consumo exacto de un viaje |
| Referencia publicada (CNE, MOP, C-1) | `estimado` (tipo `referencia_publicada`) | Con fecha, versión y fuente |
| Ruta prevista manual o anterior | `estimado` | Se invalida si cambian el origen o los tramos |
| Escenario de análisis | `simulado` | Nunca alimenta viajes reales ni calibración |
| Sin dato | `faltante` | Nunca cero |

Los nombres exactos de los tipos de fuente nuevos se acuerdan con Codex, porque tocan el contrato de campo (`src/shared/campo`) y sus paquetes.

---

## 3. Tabla de transiciones del viaje

Notación: «guarda» es la condición previa; «efecto» lo que registra el evento.

| # | Desde | Evento del usuario | Guarda | Hacia | Efecto |
|---|---|---|---|---|---|
| T1 | `planificado` | Mantener «Iniciar» 1,5 s | Conducción `detenido`, o `desconocido` con confirmación «estoy detenido» | `en_curso` | Evento `inicio` con reloj, hora monotónica y zona; arranca la captura GPS si hay permiso |
| T2 | `planificado` | Cancelar | — | `cancelado` | No había viaje sellado: se descarta el borrador con un evento de anulación |
| T3 | `en_curso` | (sensor) detenido | — | `en_curso` | **No** cambia el viaje; puede mostrar «¿Terminaste?» → T4 |
| T4 | `en_curso` | La app pregunta «¿Terminaste?» | Conducción `detenido` | `por_cerrar` | Evento `pregunta_cierre` (origen: app) |
| T5 | `por_cerrar` | «Es solo una parada» | — | `en_parada` | Evento `parada`; la captura sigue |
| T6 | `en_parada` | (sensor) en movimiento, o «Seguir» | — | `en_curso` | Evento `reanuda`; ningún dato se cierra |
| T7 | `por_cerrar` o `en_curso` | Mantener «Terminar» 1,5 s | Conducción `detenido`, o `desconocido` con confirmación | `cerrado` | Evento `fin`; se detiene la captura de verdad; se calcula el recalculado |
| T8 | `por_cerrar` | Sin respuesta | — | `por_cerrar` | **No hay cierre automático** (D-MR-3); recordatorio por notificación |
| T9 | `en_curso`, `en_parada` o `por_cerrar` | «Cancelar este viaje» | Confirmación explícita | `cancelado` | Evento `anulacion` con motivo opcional; se detiene la captura; no cuenta en costos ni en rendimiento |
| T10 | `cancelado` | «Deshacer» (10 s) o «Recuperar» | Dentro del plazo visible; sin purga | Estado anterior a la anulación | Evento `reversion`; si el estado anterior era de viaje activo, pasa a `por_cerrar` y la captura **no** se reanuda sola |
| T11 | `cerrado` | Agregar evidencia (foto, boleta, cartola, km del tablero) | — | `cerrado` | Evento `evidencia`; cambia la procedencia de partidas, no el estado |
| T12 | `cerrado` | Corregir un dato | — | `cerrado` | Evento `correccion` que reemplaza sin borrar (`reemplazaA`) |

**Transiciones inválidas (deben rechazarse y probarse):**
- Iniciar con conducción `en_movimiento`.
- Terminar con conducción `en_movimiento` (o `desconocido` sin confirmación).
- Cualquier transición iniciada por un sensor.
- Iniciar un segundo viaje con uno abierto en el mismo vehículo.
- Cambiar de vehículo con un viaje abierto (se pide cerrar o cancelar antes).
- Reanudar desde `cerrado`, que se corrige con T12 y no reabre.

---

## 4. Casos límite

| Caso | Comportamiento esperado |
|---|---|
| **Parada larga** | Sigue en `en_parada` o `por_cerrar` todo lo que dure; nada se cierra solo; el tiempo detenido queda medido como espera |
| **Cierre o caída de la app** | Al reabrir, el estado se reconstruye desde los eventos y la traza nativa; si la captura se cortó, se registra el intervalo como `desconocido` |
| **Reinicio del teléfono** | Igual que el anterior; el servicio no se reinicia sin una acción del usuario |
| **Pérdida de GPS** | Conducción `desconocido`; el tramo queda sin distancia (desconocido). Al cerrar, el usuario puede completar con odómetro confirmado o con la ruta prevista rotulada `estimado` |
| **Revocar el permiso a mitad del viaje** | Igual que la pérdida de GPS, con aviso visible; el viaje sigue, en manual |
| **Cambio de hora o de zona** | Los eventos guardan el reloj con desfase, la zona IANA y una hora monotónica; las duraciones salen de la monotónica. Si el reloj retrocede, no hay duraciones negativas; se marca `horaEditada` como hoy |
| **Evento duplicado** (doble toque, reintento) | Cada evento tiene un UUID generado en el teléfono; repetirlo es idempotente |
| **Reinicio del TRIP durante el viaje** | La lectura nueva menor que la anterior se registra como **reinicio**, no como error. Se reutiliza lo que ya existe en #57: los km declarados del TRIP reiniciado. Si hay lecturas antes y después del reinicio, la distancia se suma por segmentos, con su procedencia |
| **Odómetro menor que el anterior** (no TRIP) | Se rechaza con aviso; se puede corregir con T12 |
| **Cancelar y luego deshacer** | T9 → T10; los km medidos se conservan; nada se duplica |
| **Recuperar tras días** | T10 sin purga; el viaje vuelve a `por_cerrar` para que el usuario lo cierre o lo cancele |
| **Carga de combustible parcial** | Se registra como parcial según A-91; sirve para intervalos válidos y no obliga a llenar |
| **Boleta sin litros** | Monto `comprobado`, litros `faltante` o `declarado`; nunca se inventan |
| **Viaje sin ninguna evidencia** | Se conserva con sus partidas `declarado`, `medido` o `faltante`; el histórico no se rellena |
| **Escritura fallida** | No se muestra «quedó guardado»; se informa y se reintenta sin perder lo anterior |
| **Sin red al compartir** | Un archivo local puede guardarse o pasarse a otra app; un envío externo queda preparado |

---

## 5. Estados económicos del viaje

| Etapa | Cuándo | Entradas | Clase de cada partida |
|---|---|---|---|
| **Estimado** | Antes de partir (`planificado`) | Ruta prevista; rendimiento de referencia o confirmado; precio declarado o de referencia; peajes manuales | Según su fuente: mayoritariamente `estimado` o `declarado` |
| **Recalculado** | Durante el viaje y al cerrar | Km y tiempos del GPS (`medido`) donde haya evidencia; el resto como en el estimado | Mezcla, partida por partida |
| **Con evidencia** | Después de cerrar, al agregar evidencia (T11) | Odómetro confirmado, boleta, cartola, intervalos válidos | Cada partida con la clase de §2.4 |

- **No hay una etiqueta global «Comprobado»** (D-MR-4). La pantalla dice qué partidas tienen evidencia y cuáles no.
- **La frase del cambio** («+$600 · 4 km de desvío») se calcula como la diferencia entre etapas, atribuida a las partidas que cambiaron. La suma de las atribuciones es exactamente la diferencia total. Si una partida pasa de `faltante` a un valor, se dice así y no como «ahorro» o «sobrecosto».
- **Rendimiento sugerido** (D-MR-5): un intervalo válido produce una **sugerencia** versionada, con su evidencia. Solo pasa a ser la referencia si el usuario la confirma y se cumple el criterio de suficiencia de #12. Calibración y validación usan muestras separadas.
- **Históricos:** recalcular para mostrar no escribe nada. Abrir un viaje cerrado produce **cero escrituras**, como H1–H3.

---

## 6. Capa de análisis económico (contrato de §5.9 de 37)

| Elemento | Entradas | Regla |
|---|---|---|
| Indicador por unidad (km, hora, kg, caja, pallet, entrega) | Costo A-89 y denominador | Denominador conocido, positivo y con unidad; si no, «no disponible». Datos parciales, «parcial» |
| Beneficio por hora o por km | Precio, costo A-89 y modalidad | Se rotula qué significa en esa modalidad; un excedente de caja no es utilidad económica |
| Comparador | Dos o más escenarios equivalentes | Equivalencia exigida: origen, destino, alcance, carga, ida o retorno, modalidad y precio cuando proceda. Si no son equivalentes, no se comparan |
| Valoración del tiempo | CLP/h opcional | Solo para el componente **incremental** no imputado en A-89. Prohibido volver a sumar remuneración, ayudantes, gastos fijos u horas ya imputadas. Sin valoración, costo y tiempo por separado |
| Umbral de indiferencia | ΔCosto y ΔTiempo entre escenarios equivalentes | ΔCosto / ΔTiempo en horas; si ΔTiempo = 0, empate o dominancia, sin dividir por cero |
| Simulación | Escenario base y alternativo | Diferencia = alternativo − base con las mismas fórmulas; clase `simulado`; registro separado y versionado si se guarda |

**Casos de prueba propuestos para Codex:**
- Paridad A-89 intacta.
- Cero escrituras al consultar.
- Divisor cero, nulo o negativo.
- Datos parciales.
- Escenarios no equivalentes rechazados.
- No doble conteo de tiempo, gastos fijos, ayudantes, TAG y retorno.
- Umbral exacto del ejemplo ficticio ($3.000 / (40/60 h) = $4.500/h).
- Empate y dominancia.
- Escenarios fuera de viajes reales y de la calibración.
- Funcionamiento sin conexión con datos manuales.

---

## 7. Qué debe entregar la revisión de Codex

1. Conformidad o cambios de los cuatro ejes, de la tabla T1–T12, de las transiciones inválidas y de los casos límite.
2. Nombres de los tipos de fuente nuevos y su encaje en `src/shared/campo` y en la proyección hacia el formato de #57, sin romper respaldos v1/v2 ni sellos.
3. La matriz de aceptación de Modo Ruta (por etapa MR, como la de A1).
4. Los casos dorados necesarios para MR5 y MR7.

Hasta esa revisión, MR0 tiene decisiones y documentación cerradas, **sin cierre técnico**.

---

## 8. Esquemas de datos (documentales)

Tipos en TypeScript **solo como especificación**; no existen en el código. Los nombres se ajustan con Codex.

```ts
// Registro adicional y versionado; no reemplaza a Viaje de #57.
type EjeViaje = 'planificado' | 'en_curso' | 'en_parada' | 'por_cerrar' | 'cerrado' | 'cancelado';
type EjeConduccion = 'detenido' | 'en_movimiento' | 'desconocido';
type EjeConectividad = 'con_red' | 'sin_red';

interface EventoViaje {
  formato: 1;                       // versión del registro de eventos
  id: string;                       // UUID generado en el teléfono (idempotencia)
  viajeId: string;                  // id del Viaje de #57 (o del borrador si planificado)
  tipo: 'inicio' | 'pregunta_cierre' | 'parada' | 'reanuda' | 'fin'
      | 'anulacion' | 'reversion' | 'evidencia' | 'correccion' | 'interrupcion_captura';
  origen: 'usuario' | 'app' | 'sensor';   // 'sensor' nunca en inicio, fin, anulacion ni reversion
  reloj: string;                    // ISO con desfase
  zona: string | null;              // IANA
  monotonicoMs: number | null;      // reloj monotónico de la sesión; null si no hay
  conduccion: EjeConduccion;        // valor en el momento del evento
  confirmacionDetenido: boolean;    // true si el usuario confirmó estar detenido sin GPS
  motivo: string | null;            // anulacion o correccion
  reemplazaA: string | null;        // correccion
  datos: Record<string, unknown> | null; // evidencia: referencia a la lectura o documento
}

type ProyeccionViaje57 = 'en curso' | 'cerrado' | 'anulado';   // §1.3

interface PartidaCosto {
  item: 'combustible' | 'peajes' | 'ayudantes' | 'otros' | 'desgaste' | 'gastosFijos' | 'remuneracion'; // ItemId del motor
  valor: number | null;             // null = faltante
  procedencia: Procedencia;         // src/shared/procedencia.ts (clase + tipo de fuente)
}

interface EtapaCosto {
  etapa: 'estimado' | 'recalculado' | 'con_evidencia';
  versionMotor: { etiqueta: string; sha256: string };
  partidas: PartidaCosto[];
  total: number | null;             // null si alguna partida obligatoria falta
  completo: boolean;
}

interface CambioEntreEtapas {        // la frase «+$600 · 4 km de desvío»
  desde: EtapaCosto['etapa'];
  hacia: EtapaCosto['etapa'];
  atribuciones: { item: PartidaCosto['item']; delta: number | null; causa: string }[];
  // invariante: suma de delta (sin null) = total(hacia) − total(desde) cuando ambos existen
}

interface SugerenciaRendimiento {
  formato: 1;
  id: string;
  vehiculoId: string;
  kmL: number;
  intervalos: string[];             // ids de los intervalos válidos usados (A-91)
  muestra: 'calibracion';           // nunca 'validacion'
  estado: 'sugerida' | 'confirmada' | 'descartada';
  creadaEl: string;
  confirmadaEl: string | null;
}

interface Escenario {                // capa de análisis; registro separado y versionado
  formato: 1;
  id: string;
  clase: 'simulado';
  base: string | null;              // id del escenario o viaje base
  equivalencia: { origen: string; destino: string; alcance: string; carga: string;
                  idaRetorno: string; modalidad: string; precio: number | null };
  entradas: Record<string, unknown>;
  resultado: EtapaCosto;
  valorTiempoClpHora: number | null; // solo componente incremental
}

interface Indicador {
  nombre: 'costo_km' | 'costo_hora' | 'costo_unidad' | 'beneficio_hora' | 'beneficio_km';
  unidad: string | null;            // kg, caja, pallet, entrega…
  valor: number | null;
  estado: 'ok' | 'parcial' | 'no_disponible';
  significado: string;              // texto según la modalidad A-89
}
```

---

## 9. Invariantes

| ID | Invariante |
|---|---|
| I-1 | Ningún evento con `origen: 'sensor'` cambia el eje viaje |
| I-2 | Inicio y fin exigen conducción `detenido` o `confirmacionDetenido = true` |
| I-3 | «Es solo una parada» nunca produce `cerrado` ni `cancelado` |
| I-4 | No existe transición a `cerrado` o `cancelado` sin un evento del usuario |
| I-5 | Repetir un evento con el mismo `id` no cambia el estado ni duplica registros |
| I-6 | Las duraciones salen del reloj monotónico; nunca son negativas |
| I-7 | Un tramo sin evidencia no aporta km (`null`), nunca 0 ni un valor inventado |
| I-8 | Una lectura de foto confirmada conserva la clase `declarado`; nunca `comprobado` |
| I-9 | Abrir o recalcular un histórico produce cero escrituras |
| I-10 | La proyección a #57 respeta exactamente `en curso`/`cerrado`/`anulado`; los respaldos v1/v2 y los sellos no cambian |
| I-11 | La suma de atribuciones de un cambio es exactamente la diferencia de totales cuando ambos existen |
| I-12 | Un `Escenario` nunca se lee como viaje ni entra a una `SugerenciaRendimiento` |
| I-13 | La valoración del tiempo nunca se suma a remuneración, ayudantes, gastos fijos ni horas ya imputadas |
| I-14 | Un indicador con denominador nulo, cero o negativo es `no_disponible` |
| I-15 | Una `SugerenciaRendimiento` solo usa muestras de calibración y solo cambia la referencia si está `confirmada` |
| I-16 | La conectividad nunca cambia el viaje ni la procedencia |

---

## 10. Matriz de validación para Codex

| Bloque | Qué validar | Evidencia esperada |
|---|---|---|
| V-1 Estados | §2, §3, I-1 a I-6, I-16 | Pruebas de propiedades sobre la máquina de estados (todas las secuencias hasta una longitud dada), más transiciones inválidas |
| V-2 Casos límite | §4 completo | Un caso de prueba por fila, con datos ficticios |
| V-3 Compatibilidad | §1.3, I-10 | Proyección sobre los respaldos v1/v2 y fixtures de #57 (incluido `antes-de-a92.json`), sin cambios byte a byte |
| V-4 Procedencia | §2.4, I-7, I-8 | Tipos de fuente acordados y su encaje en `src/shared/campo` |
| V-5 Costos | §5, I-9, I-11, I-15 | Casos dorados de las tres etapas con el motor y A-89 inalterados; H1–H3 sin escrituras |
| V-6 Análisis | §6, I-12 a I-14 | Casos de §6, incluidos el umbral de $4.500/h, el empate y el no doble conteo |
| V-7 Esquemas | §8 | Revisión de nombres y tipos; propuesta de validación (Zod) sin implementarla |

El resultado de Codex se registra en el PR #69 y, si hay cambios, se publica una versión 1.1 de este documento.

---

## 11. Historial de versiones

| Versión | Fecha | Cambio |
|---|---|---|
| 0.1 | 30-11-2026 | Primer borrador (`f770883`): ejes, T1–T12, casos límite, estados económicos y capa de análisis |
| 1.0 | 30-11-2026 | Definitiva para validación: esquemas documentales (§8), invariantes (§9), matriz V-1 a V-7 (§10) y TRIP alineado con #57 |
