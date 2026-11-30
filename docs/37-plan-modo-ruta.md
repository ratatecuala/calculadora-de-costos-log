# 37 · Plan técnico de Modo Ruta (MVP Android)

**Estado: decisiones D-MR-1 a D-MR-14 APROBADAS (A-101, 30-11-2026). MR0: decisiones y documentación cerradas; la revisión independiente de los contratos ([38](38-contrato-modo-ruta.md)) y la matriz de aceptación de Codex siguen pendientes, así que **no** hay cierre técnico. Etapas MR1–MR9 PROPUESTAS.** Este documento no autoriza implementar nada. Lo encargó el propietario con **A-100** (30-11-2026, 03:56 hora de Chile; [registro literal en #43](https://github.com/ratatecuala/calculadora-de-costos-log/issues/43#issuecomment-7271205269), [07](07-decisiones.md)). Es para la auditoría de GPT.

**Alcance de A-100:** solo planificación documental, con React, TypeScript y Capacitor. **No** se modifica código funcional, **no** se interviene A1 (#67), **no** se instalan herramientas, **no** se despliega y **no** hay gastos.

**Autor:** Claude Code (arquitectura e integración, A-86).

**Versión 2 (30-11-2026):** incorpora la [auditoría documental de GPT](https://github.com/ratatecuala/calculadora-de-costos-log/pull/69#issuecomment-7271458454) sobre `efed37f` y el [complemento económico de A-100](https://github.com/ratatecuala/calculadora-de-costos-log/issues/43#issuecomment-7271409537), aprobado por el propietario como capa complementaria (§5.9). Cambios en §11.

**Insumos:**
- [35 · Arquitectura Android](35-arquitectura-android.md) (A0 cerrada, D-AND aprobadas por A-96).
- [36 · A1](https://github.com/ratatecuala/calculadora-de-costos-log/blob/claude/android-a1/docs/36-android-a1.md) (rama `claude/android-a1`, candidato `1a4ea72`).
- Las decisiones de [07](07-decisiones.md).
- Los archivos definitivos de Claude Design entregados el 30-11-2026:
  - «Especificación de diseño · MVP Android (Modo Ruta)», rondas 1 a 3;
  - prototipo «CamiON · MVP Android», un lienzo con componentes, especificaciones, 11 pantallas de la ronda 3 y un prototipo navegable.

  Los archivos originales **no** se suben a este repositorio público; aquí se citan sus contenidos. «CamiON» es el nombre del archivo, **no** el nombre comercial: la app sigue sin nombre (`[Nombre]`).

---

## 0. Resumen en lenguaje simple

1. **El diseño se puede construir con lo que ya tenemos.** Se reutilizan el motor de costos, el motor A-89 de #65, la lógica de la herramienta de medición (#57), el contrato de procedencia, los respaldos, la recodificación de fotos, el cotizador con PDF y WhatsApp y el armazón Android de A1. Lo nuevo es la capa visual Modo Ruta, el ciclo del viaje, el GPS nativo, la lectura de fotos y la integración de los datos asistidos.
2. **Los componentes del diseño se traducen a React.** Están nombrados para Jetpack Compose, pero A-100 mantiene React, TypeScript y Capacitor. Cada componente pasa a un componente React con estilos propios basados en los tokens del diseño, **sin** agregar una librería de interfaz (§4).
3. **Hay diez etapas, MR0 a MR9, que encajan en las etapas A2 a A8 de [35](35-arquitectura-android.md).** Cada una tiene su puerta de aprobación (§6). La primera, MR0, es solo de decisiones y contratos. MR1 a MR7 forman un **candidato funcional privado** con datos manuales; el **MVP comercial** necesita además datos asistidos y cinco puertas de validación, seguridad, piloto y distribución (§6.0).
4. **Las 14 decisiones D-MR-1 a D-MR-14 están aprobadas (A-101, §8).** Resolvieron las tensiones del diseño con lo aprobado, entre ellas:
   - el tema oscuro frente a la dirección visual v4;
   - el permiso de ubicación «todo el tiempo» frente a la regla de no pedirlo (§20.4 de 35);
   - la etiqueta «Comprobado» frente a D-AND-5;
   - el IVA en la cotización frente a A-51;
   - la fórmula del margen en el ejemplo de la cotización frente a A-50.
5. **Se suma una capa de análisis económico** (complemento de A-100, §5.9): indicadores por km, hora y unidad, comparación de rutas o escenarios equivalentes y simulación de esperas o desvíos, sin cambiar A-89 ni los históricos.
6. **Cuatro funciones dependen de datos externos sin fuente aprobada:** ruta prevista, precio del combustible, TAG y catálogo de vehículos. Mientras falten, la app funciona con datos manuales o declarados, marcados como tales. Nunca muestra un cero ni inventa un dato.
7. **Lo que se guarda y calcula funciona sin conexión.** Enviar una cotización o consultar datos externos sí necesita conexión: sin red, la app guarda y deja preparado el envío. La sincronización con la nube (lo que el diseño llama «Por subir») requiere cuentas (etapa A6) y queda fuera hasta que la autorices.

---

## 1. Qué muestra el diseño (resumen técnico)

| Bloque | Contenido |
|---|---|
| Dirección visual | Modo Ruta, versión de la ronda 2, aprobada en el lienzo como dirección oficial del MVP Android. La ronda 3 la deja «lista para implementar». Tema **siempre oscuro**, borde a borde, base Material 3 sin color dinámico |
| Tokens | 15 colores (`bg.base #15171A` … `warning #FF9B73`); tipografía Barlow Condensed 600 (cifras), Barlow 600 (títulos) e Inter 400/500/600 (textos y botones); espacios 4–32 dp; radios 12–28 dp y pill; toques mínimos de 48 dp, botón principal de 60 y modo conducción de 72–80; sin sombras; íconos de trazo 2 dp; movimiento de 200 ms *ease-out* y mantener presionado 1,5 s con vibración |
| Componentes | `AppButton`, `HoldToConfirmButton`, `CostTag`/`CostValue`, `StatusBadge`, `Chip`, `AppSwitch`, `AppTextField`, `InlineBanner`, `ListRow`/`ActionTile`, `TopBar`/`BottomNav` (Inicio, Viajes, Cotizar, Ajustes), `DriveStatusPill` |
| Modo conducción | Se activa sobre 10 km/h; una sola acción visible; iniciar y terminar con mantener presionado, solo bajo 3 km/h durante 5 s; sin formularios, teclado ni hojas en movimiento; texto de 17 sp o más y cifra de 96 sp; los avisos solo informan |
| Ciclo del viaje | Inicio explícito con el vehículo detenido; cierre explícito («¿Terminaste el viaje?»: terminar, «Es solo una parada» o cancelar); cierre automático a los 10 min detenido |
| Tres costos (según el diseño; ver D-MR-4 y [38 §5](38-contrato-modo-ruta.md)) | **Estimado** (ruta planeada + rendimiento de referencia o aprendido), **Recalculado** (km reales del GPS, taco, desvíos) y **Comprobado** (foto del tablero y/o boleta). Solo el comprobado alimenta el historial y el rendimiento real; cada salto se explica en una línea |
| Pantallas | 23: 12 de la ronda 2 (Inicio, Primer viaje, Sin GPS, Viaje en curso, Sin conexión, Cierre de viaje, Lectura de tablero, Lectura de boleta, Error al leer foto, Historial simple, Estimado vs real, Cotización) y 11 de la ronda 3 (Permisos, Permiso denegado, Registro de vehículo, Inicio explícito, GPS interrumpido, Cierre explícito, Viaje cancelado, Estimado/recalculado/comprobado, Combustible simple, Cotización simple, Error general) |
| Errores | Siete situaciones; todo error dice qué pasó, qué quedó guardado y cómo seguir; ninguno bloquea el viaje. Incluye códigos de soporte (ejemplo E-204). La app solo dirá «quedó guardado» cuando haya confirmado la escritura (§5.2) |
| Pendientes del propio diseño | Nombre comercial; regla de que sin foto no hay «Comprobado»; umbrales del modo conducción; cierre a los 10 min; fuente de precios de combustible y peajes; validar el desgaste por km ($60 en los ejemplos) y la depreciación |

Las cifras del lienzo (Maipú → Rancagua en una Hilux 2021, $36.300 / $36.900 / $37.800) son **ejemplos de diseño**: no son casos dorados ni valores por defecto.

---

## 2. Contraste con lo que existe y con lo aprobado

### 2.1 Coincidencias (el diseño se apoya en decisiones vigentes)

| Diseño | Base existente |
|---|---|
| App Android con React, TypeScript y Capacitor | D-AND-2 (A-96) y A1 (A-97, PR #67) |
| Todo guardado en el teléfono, sin conexión | §5 de 35; medición #57 con IndexedDB y respaldo (A-90 D-2); A1 sin permiso INTERNET |
| Viajes, recargas, historial y vehículo | Medición #57 y alta guiada A-92 (`src/medicion/pantallas/`) |
| Elegir solo el tipo si no se sabe el modelo | Alta A-92: tipo de vehículo con tarjetas (`TipoVehiculo`) |
| Lectura de tablero y boleta que propone y el usuario confirma | §7 de 35 y D-AND-5 |
| Fotos sin datos personales | `foto.ts` (recodificación sin EXIF ni GPS, A-90 D-3) |
| GPS durante el viaje con la pantalla apagada y Maps o Waze abiertos | §8 de 35, etapa A5 |
| Cotización con margen, PDF y envío por WhatsApp | A-14, A-34 y A-50; `src/shared/clientQuote.ts` (`whatsappUrl`), `QuoteView.tsx` |
| Errores que no pierden datos | Repositorio inmutable de #57 e importación atómica (A-91) |
| Cancelar sin borrar (30 días y deshacer) | Registros sellados de solo agregar con `anulado`/`reemplazaA` (`src/medicion/modelo.ts`) |
| Lenguaje simple y chileno | Criterio A-92 |
| Nombre provisional en un solo lugar | El producto aún no tiene nombre (AGENTS.md) |

### 2.2 Contradicciones o tensiones con lo aprobado

Todas quedaron resueltas con las decisiones D-MR aprobadas el 30-11-2026 (A-101, §8). La tabla conserva el contraste original como antecedente.

| # | Diseño | Lo aprobado o vigente | Decisión |
|---|---|---|---|
| T-1 | Tema oscuro Modo Ruta como dirección oficial | A-20/A-21: dirección visual v4 (blanco, azul sobrio, grafito) para el producto | D-MR-1 |
| T-2 | Permiso «Ubicación, todo el tiempo» y «Actividad física» para medir solos | §8.1 y §20.4 de 35: servicio en primer plano iniciado por el usuario con permiso «mientras se usa», **sin** permiso «siempre» por defecto (requisitos de Play) | D-MR-2 |
| T-3 | Modo conducción automático sobre 10 km/h y cierre automático a los 10 min | §19.4 de 35: «cero captura fuera del viaje» y detención real al terminar. Un cierre automático debe registrar que no lo decidió el usuario | D-MR-3 |
| T-4 | «Comprobado» con foto del tablero y/o boleta | D-AND-5: «leído de foto, confirmado por el usuario» es una fuente distinta que **nunca** se promueve a «consumo comprobado» ni a «cobro» | D-MR-4 |
| T-5 | «Rendimiento aprendido»: «Desde ahora calculamos con 9,1 km/L» | A-91: calibración y validación separadas; criterios de #12 pendientes; AGENTS.md §7: sin coeficientes sin fuentes y calibración | D-MR-5 |
| T-6 | Cotización «$46.500 + IVA · Total con IVA $55.335» | A-51: sin regla de IVA verificada se muestra «Precio total» y la leyenda «Esta cotización no es factura ni boleta»; A-54: IVA tras Deep Research | D-MR-6 |
| T-7 | Ejemplo «¿Cuánto quieres ganar? 25 %» → $46.500 con costo $37.000 (sobre el costo, redondeado) | A-50: P = C/(1−m), «Margen objetivo (% del precio de venta)». Con m = 25 %, P = $49.333. Presets actuales: 10, 15 y 20 % | D-MR-7 |
| T-8 | «Sin conexión: se sube solo al volver la señal», lista «Por subir» | Sin cuentas ni nube hasta A6 (D-AND-4, migraciones y staging sin autorizar) | D-MR-8 |
| T-9 | «Calcula con precios del día anterior» sin conexión; «con peajes» en el estimado | Precio de combustible solo manual (#20); TAG solo manual (#21); API CNE sin autorizar | D-MR-9 y D-MR-10 |
| T-10 | Registro de vehículo con mejor coincidencia y valores de referencia (11 km/L, 80 L, 1.000 kg) | C-1 con 0 versiones completas (A-83, docs/26 §2.3); A-60 piloto de hasta 15 versiones, **sin** autorización para importar datos | D-MR-11 |
| T-11 | Estimado con «ruta planeada» (168 km · 1 h 10 por tramo) | Google Routes real bloqueado (A-02, A-31 a A-44 sin activar); §9 y §20.5 de 35: no se promete cálculo automático sin fuente aprobada | D-MR-12 |
| T-12 | Barra inferior Inicio, Viajes, Cotizar, Ajustes | A-92: barra Inicio, Combustible, Historial, Vehículo (herramienta privada) | D-MR-13 |
| T-13 | Base Material 3 y nombres de Jetpack Compose | A-100: mantener React, TypeScript y Capacitor | Resuelto en §4 (traducción a React), sin librería nueva |
| T-14 | Fuentes Barlow, Barlow Condensed e Inter | La app no usa red (A1 sin INTERNET); licencias por confirmar | Empaquetar las fuentes en el APK (§4.3) |
| T-15 | Desgaste de $60 por km en los ejemplos | Desgaste declarado por el usuario (`wearPerKm`), sin valor por defecto; docs/26 §2.6 | D-MR-14 |
| T-16 | A-49 (paridad teléfono y PC) | D-AND-7: web complementaria; Modo Ruta es la interfaz Android | Se mantiene D-AND-7; la web conserva la interfaz actual |

### 2.3 Lo que el diseño no cubre y el plan agrega

- **Respaldo y restauración** (existe en #57; no aparece en las pantallas): va en Ajustes.
- **Varios vehículos** (A-45): el diseño muestra uno. Se conserva la lista con un predeterminado.
- **Modalidades A-89** (simplificada y detallada): el diseño solo muestra la simplificada. «Avanzado» aloja la detallada; las fórmulas comerciales siguen bloqueadas hasta los casos dorados (A-91 Frente D).
- **Accesibilidad:** contraste AA de los tokens, lector de pantalla y tamaño de fuente del sistema. Cálculo preliminar de contraste según WCAG, hecho con los valores del diseño: `text.secondary` da 6,5:1 sobre `surface.2` y 8,1:1 sobre `bg.base`; `on.accent` sobre `accent` da 10,4:1; los tres colores de estado sobre su fondo, entre 6,7:1 y 7,4:1. `cost.estimated #6E747C` sobre `bg.base` da **3,8:1**: sirve para el contorno (mínimo 3:1), pero **no** para texto (mínimo 4,5:1). El texto del costo estimado debe usar `text.primary` o `text.secondary`.
- **Eliminación de datos y aviso de privacidad** (#17), antes de cualquier distribución (§20.7 de 35).

---

## 3. Qué reutilizamos y qué desarrollamos

### 3.1 Reutilización

| Pieza | Fuente | Uso en Modo Ruta | Reutilización (ESTIMACIÓN) |
|---|---|---|---|
| Motor de costos | `src/engine/` (#34 `60d7fc6`), casos dorados 64/64 | Calcular los tres estados del costo con distintas entradas, **sin fórmulas nuevas** | 100 % |
| Motor A-89 | #65 `3dfd932` (modalidades, estados por partida, snapshot v4) | Estimado y comparación; modalidad detallada en «Avanzado» | 100 % (bloqueo de fórmulas comerciales vigente) |
| Contrato de procedencia | `src/shared/procedencia.ts`, snapshot v3 (A-88) | Etiquetas de cada dato (manual, GPS, foto confirmada, referencia) | 100 % + clases nuevas de D-AND-5 |
| Lógica de medición | `src/medicion/*.ts` (#57 `751b718` en A1): vehículo, viajes, recargas, presupuesto sellado, repositorio inmutable, sellos, CSV, respaldo | Base de datos del viaje, recargas, historial y respaldo | ~90 %: el viaje gana estados nuevos (§5.2) |
| Contrato de campo | `src/shared/campo/` | Huellas, paquetes e intervalos | 100 % |
| Alta guiada A-92 | `alta.ts`, `pantallas/Alta.tsx` | Lógica del registro de vehículo; la pantalla se rehace con el diseño | Lógica 100 %; interfaz nueva |
| Fotos | `foto.ts` | Tablero y boleta, sin EXIF ni GPS | 100 % |
| Armazón Android | A1 (`android/`, `capacitor.config.ts`, `plataforma.ts`, botón Atrás, Filesystem/Share, FileProvider acotado, sin INTERNET) | Base del APK de Modo Ruta | 100 % tras aceptar A1 |
| Cotizador | `src/shared/clientQuote.ts`, `QuoteView.tsx`, PDF, numeración (A-47, #52) | Cotización simple y completa | Lógica ~90 %; interfaz nueva |
| Enlace a Maps | `src/shared/mapsUrl.ts` | Abrir la navegación externa | 100 % |
| Pruebas | Vitest, e2e Playwright, CI de Codex (fase0-medicion, A-89, aceptación A1) | Regresión continua | 100 %; se agregan pruebas de componentes y de dispositivo |

### 3.2 Desarrollo nuevo

| Pieza | Descripción | Etapa |
|---|---|---|
| Sistema de diseño Modo Ruta | Tokens como variables CSS, fuentes empaquetadas, 11 componentes React, íconos SVG locales | MR1 |
| Armazón de navegación | `TopBar`, `BottomNav` de cuatro pestañas, rutas internas, botón Atrás y márgenes de sistema | MR1 |
| Máquina de estados del viaje | Cuatro ejes separados (viaje, conducción, conectividad y procedencia); parada que vuelve a «En curso» solo con «Seguir» del usuario; flujo manual sin GPS; sin cierre ni cancelación automáticos (D-MR-3); contrato en [38](38-contrato-modo-ruta.md) | MR2 |
| Puerto `Viaje`/`Ubicacion` y servicio nativo | Servicio en primer plano de tipo `location`, persistencia nativa de la traza, velocidad, interrupciones | MR3 |
| Modo conducción | Pantalla de una acción, `HoldToConfirmButton` condicionado a la velocidad y `DriveStatusPill` | MR3 |
| Puerto `LectorTexto` y cámara | ML Kit en el teléfono para el odómetro; boleta por OCR y, si se confirma, PDF417 | MR4 |
| Estados del costo y explicaciones | Función pura que compara estados y produce la frase del cambio («+$600 · 4 km de desvío»), con procedencia por partida | MR5 |
| Análisis económico | Indicadores derivados, comparador de escenarios equivalentes y simulación (§5.9) | MR5, MR7, MR8 |
| Rendimiento sugerido | Según D-MR-5 (aprobada): sugerido, confirmado por el usuario, versionado y separado de la validación | MR5 |
| Catálogo de vehículos | Búsqueda, mejor coincidencia y versiones como chips, con datos de C-1 aprobados | MR6 |
| Clientes recientes | Lista local de clientes del transportista para cotizar en tres pasos | MR7 |
| Códigos de error | Catálogo de códigos (E-xxx) sin datos personales | MR1 (contrato) y MR7 (envío) |
| Papelera de cancelados | Vista de 30 días con recuperar; deshacer de 10 s | MR2 |
| Datos asistidos | Combustible CNE, TAG MOP y ruta prevista, cada uno con su procedencia | MR8 |
| Sincronización | Bandeja «Por subir» hacia la nube (A6) | MR9 |

---

## 4. Traducción del diseño a React, TypeScript y Capacitor

### 4.1 Principios

1. **Sin librería de interfaz nueva.** Se implementan los componentes con React y CSS propios. Ionic, MUI o Material Web agregarían dependencias y estilos que habría que anular para respetar los tokens. Si un componente lo justificara, se propone aparte (AGENTS.md §6.3).
2. **Los tokens son la única fuente de estilo.** Un archivo `tokens.css` declara las variables (`--bg-base: #15171A`, `--radius-card: 20px`, etc.). 1 dp del diseño equivale a 1 px CSS en el WebView, porque el WebView ya escala por densidad. Una prueba verifica que ningún componente use colores literales fuera de los tokens.
3. **El núcleo no cambia.** Los componentes solo leen y muestran; los cálculos siguen en `src/engine`, #65 y `src/medicion`. Se mantiene la prueba de aislamiento del núcleo.
4. **Separado de la medición privada y de la web.** Modo Ruta vive en su propia entrada (`src/ruta/`), como la medición vive en `src/medicion/`. La web comercial conserva la v4 (D-AND-7).

### 4.2 Equivalencias

| Diseño (Compose) | React + TypeScript | Notas nativas |
|---|---|---|
| `AppButton` (Primary, Secondary, Text, Danger; normal, presionado, desactivado, cargando) | `<AppButton variant tamaño="normal|conduccion" cargando>` sobre `<button>` | 60 px; 72 px en conducción |
| `HoldToConfirmButton` | `<HoldToConfirm duracionMs={1500} habilitado motivoBloqueo>` con eventos de puntero, barra por `transform` y cancelación al soltar | Vibración corta con `@capacitor/haptics` (dependencia nueva, MIT) o `navigator.vibrate`; accesible con teclado y lector de pantalla |
| `CostTag` + `CostValue` | `<CostValue etapa="estimado|recalculado" monto partidas>`; cada partida muestra su propia procedencia (declarado, GPS, foto confirmada, documento, referencia, faltante). **No** existe un estado «comprobado» global (D-MR-4); el color verde solo marca partidas con evidencia documental confirmada | Nunca ámbar |
| `StatusBadge` | `<StatusBadge tipo>` | Pill de 26 px |
| `Chip` | `<Chip seleccionado>` con `aria-pressed` | 40–44 px |
| `AppSwitch` | `<AppSwitch>` sobre `input type="checkbox" role="switch"` | 52 × 32 |
| `AppTextField` | `<AppTextField error ayuda>` con `inputMode` numérico y separador de miles chileno | Reutiliza los límites numéricos de A-71 |
| `InlineBanner` | `<InlineBanner tipo="info|aviso|listo">` con `role="status"` | Nunca pide tocar en ruta |
| `ListRow` / `ActionTile` | `<ListRow>` / `<ActionTile>` | 68 y 92 px |
| `TopBar` / `BottomNav` | `<TopBar>` / `<BottomNav>` | Márgenes de sistema con `env(safe-area-inset-*)` (borde a borde de Android 15+, ya resuelto en A1) |
| `DriveStatusPill` | `<DriveStatusPill estado="en_ruta|sin_gps|detenido">` | Estado desde el puerto `Viaje` |
| Tema oscuro fijo | `color-scheme: dark` y barra de estado oscura con `@capacitor/status-bar` (MIT) | Sin color dinámico |
| `app_name = "[Nombre]"` | Una constante `NOMBRE_APP` en TypeScript y `app_name` en `strings.xml`, ambas con `[Nombre]` | Cambio en un solo lugar |

### 4.3 Fuentes e íconos

- Barlow, Barlow Condensed e Inter tienen licencia SIL Open Font License (según el aviso incluido en el prototipo; **POR VALIDAR** en cada familia). Se empaquetan como archivos `woff2` dentro del APK con su licencia; **no** se cargan desde Google Fonts, porque la app no usa red.
- Solo los pesos usados (400, 500 y 600) y el subconjunto latino, para limitar el tamaño.
- Íconos SVG locales de trazo 2 px, sin emojis. Se dibujan propios o se toman de un set con licencia compatible (por elegir en MR1).

---

## 5. Integración de las funciones pedidas

### 5.1 GPS

- **Modelo (de 35 §8):** servicio en primer plano de tipo `location`, iniciado por una acción visible del usuario (mantener «Iniciar»), con notificación fija y persistencia nativa de la traza, independiente del WebView.
- **Lo que pide el diseño además:** detección automática de partida y detención, modo conducción por velocidad, cierre automático y medición con la pantalla apagada desde el inicio. Resuelto por D-MR-2 y D-MR-3 (A-101).
- **Decisión aprobada (D-MR-2 y D-MR-3):** el viaje parte con mantener «Iniciar» y el permiso «mientras se usa». Una vez iniciado, el servicio sigue con la pantalla apagada. El modo conducción y la pregunta de cierre existen **solo dentro** de un viaje iniciado; terminar siempre lo decide el usuario. El permiso «todo el tiempo» y la actividad física quedan para una etapa posterior, si se demuestra necesario y se cumple la política de Play.
- **Recalculado:** km por suma de tramos con filtro de precisión y saltos (35 §8.3); tiempos en movimiento y detenido, sin asignar el tiempo detenido a espera comercial ni a los segmentos A-89 (38 §2.2). Un tramo sin señal y sin otra evidencia es **desconocido**: no se inventa su distancia. Solo se completa con una fuente explícita (odómetro confirmado al cerrar o la ruta prevista, rotulada como estimada) y conserva esa procedencia.
- **Velocidad para el modo conducción:** de la ubicación (`speed`) con suavizado, exigiendo precisión suficiente e **histéresis** (umbrales distintos para entrar y salir). Los valores 10 km/h y 3 km/h durante 5 s son **hipótesis de experiencia**, no económicas, sujetas a prueba (D-MR-3). Con velocidad desconocida (sin GPS o precisión mala), la app **no** cierra ni cancela nada y supone que el vehículo puede estar en movimiento.
- **Sin GPS:** flujo manual. Para iniciar o terminar, el usuario confirma que está detenido; en marcha no se muestran formularios.
- **Privacidad:** solo el resumen se guarda por defecto; la traza completa se descarta al cerrar salvo elección explícita (35 §8.3).
- **Complemento:** `@capacitor-community/background-geolocation` (MIT) o propio en Kotlin; compatibilidad con Capacitor 8 **POR VALIDAR** en MR3.

### 5.2 Ciclo del viaje (estados)

Se separan **cuatro ejes de estado independientes**, para que un cambio en uno no altere los otros:

| Eje | Valores | Quién lo cambia |
|---|---|---|
| Viaje | Planificado → En curso ⇄ En parada → Por cerrar → Cerrado; o Cancelado | **Solo el usuario** (con mantener presionado o confirmación) |
| Conducción | Detenido · En movimiento · Desconocido | El GPS, con precisión e histéresis; «Desconocido» sin señal o con precisión mala |
| Conectividad | Con red · Sin red | El sistema; nunca cambia el viaje |
| Procedencia | Por dato: declarado, GPS, foto confirmada, documento, referencia, faltante | Cada lectura o carga |

```text
                 mantener «Iniciar» (detenido o confirmado)
 ┌─────────────┐ ───────────────────────────────────────▶ ┌──────────┐ ◀── «Es solo una parada» ──┐
 │ Planificado │                                          │ En curso │                            │
 └─────────────┘                                          └──────────┘ ── detenido ──▶ ┌──────────────┐
        │ cancelar                                             │                      │ ¿Terminaste? │
        ▼                                                      │ cancelar             └──────────────┘
 ┌─────────────┐ ◀─────────────────────────────────────────────┘◀──── «Cancelar este viaje» ─┘   │
 │ Cancelado   │   deshacer (10 s) o recuperar ──▶ estado anterior                               │ mantener
 │ (anulado,   │                                                                                 │ para terminar
 │ sin borrar) │                                                                                 ▼
 └─────────────┘                                                              ┌────────────────────────────┐
                                                                              │ Cerrado (cada partida con  │
                                                                              │ su procedencia, §5.3)      │
                                                                              └────────────────────────────┘
```

- **«Es solo una parada» vuelve a «En curso»**; nunca finaliza ni cancela el viaje.
- **Sin cierre automático ni cancelación automática** (D-MR-3, aprobada). Si el usuario no responde, el viaje sigue en «Por cerrar» y la notificación lo recuerda. Cualquier automatismo futuro queda marcado como «sin confirmar» y requiere revisión.
- Cada transición queda como un registro de **solo agregar** con hora del reloj del teléfono y hora monotónica, origen y procedencia. Cancelar no borra: anula con motivo (`anulado`, `motivoAnulacion`, ya existentes en #57).
- «Deshacer · 10 s» revierte la anulación con un registro nuevo. «Recuperar» queda disponible al menos 30 días; **no hay purga automática** sin una decisión aparte de retención.
- **«Quedó guardado»** solo se muestra después de confirmar la escritura en el almacenamiento. Si la escritura falla, la pantalla lo dice.
- La máquina de estados es una función pura en el núcleo. Pruebas (Codex):
  - todas las transiciones, válidas e inválidas;
  - recuperación tras cierre de la app y caída del proceso;
  - interrupciones del GPS;
  - cambios del reloj y de zona horaria;
  - idempotencia de cada registro;
  - reinicio del TRIP durante el viaje;
  - cambio de vehículo con un viaje abierto, que se bloquea o se pide cerrar antes.

### 5.3 OCR (tablero y boleta)

- **Motor:** ML Kit Text Recognition v2 con el modelo latino **incluido** en el APK (35 §20.6); sin nube.
- **Tablero:** recorte guiado, filtro por cantidad de dígitos, lectura que no puede bajar respecto a la anterior y cotejo con el GPS («confirma contra el GPS»). El número **solo se propone**; el usuario confirma o corrige.
- **Boleta:** OCR de litros y total; PDF417 solo si Deep Research confirma qué contiene el timbre (35 §7.4). «¿Llenaste el estanque?» se registra según el contrato de intervalos y cargas parciales de A-91. Un intervalo válido mide el **rendimiento medio** del intervalo, **no** el consumo exacto de un viaje. No se obliga a llenar el estanque.
- **Evidencia manual o documental:** se acepta escribir el dato o adjuntar otro documento, siempre con su procedencia. Un viaje incompleto se conserva tal cual, sin rellenar datos.
- **Error al leer:** consejos (reflejo, distancia, linterna), reintentar, escribir a mano o usar los km del GPS. Nunca bloquea.
- **Procedencia por partida:** «leído de foto, confirmado por el usuario» (D-AND-5). No hay una etiqueta global de «Comprobado» por tener una foto o una boleta (D-MR-4): cada partida (km, combustible, TAG, tiempo) muestra su propia procedencia.
- **Fotos:** recodificadas sin EXIF (`foto.ts`); no se conservan por defecto (A-90 D-3).

### 5.4 Catálogo vehicular

- **Hoy:** el usuario elige el tipo y declara marca, modelo, año, motor, combustible y rendimiento (A-92). C-1 tiene 0 versiones completas; el diseño del catálogo y el borrador `vehicle_catalog` están en docs/21 §5.1.
- **Plan:** catálogo **local** de solo lectura dentro del APK, versionado (`catalogDataVersion`) y con procedencia por campo. Búsqueda tolerante a errores de escritura y versiones como chips. «Valores de referencia» (rendimiento, estanque, carga) solo si C-1 los trae con fuente; si no, `null` y se pide el dato.
- **Sin catálogo aprobado** (D-MR-11): el registro funciona como hoy, con el tipo de vehículo y los datos declarados, y la pantalla oculta «la más común».

### 5.5 Combustible

- **Carga:** «Combustible simple» reutiliza las recargas de #57 (litros, total, lleno o no, fuente del precio `boleta`/`surtidor`/`declaracion`). Se agrega lugar opcional (texto o km de ruta, nunca coordenadas exportadas sin aviso).
- **Precio de referencia para el estimado:** hoy manual (#20). La referencia CNE (A7b) requiere permiso comercial de la API, token solo en el servidor y autorización (D-MR-9). Sin conexión se usa el último precio guardado **con su fecha visible**; nunca se presenta como precio del día.
- **Rendimiento:** de referencia (declarado o de C-1) para el estimado; medido por intervalos válidos según A-91, con cargas parciales admitidas. Usarlo como nuevo valor de referencia solo se **sugiere** y el usuario lo confirma, con versión y evidencia (D-MR-5).

### 5.6 TAG

- **Hoy:** peajes manuales con tres estados (`null` = no sabe, `0` = declaró cero, monto), correcto según docs/04 §4.
- **Plan:** A7b de 35: catálogo tarifario MOP geográfico y temporal; detección de cruces dirigidos con la traza GPS (pórtico, sentido, categoría, horario, feriados); falsos positivos y negativos medidos; reconciliación con la cartola. Hasta entonces, «con peajes» en el estimado solo puede mostrar un monto manual o «peajes sin calcular» (D-MR-10).
- Depende del permiso de uso de la fuente. Antes de pedir investigación nueva, se revisa lo ya investigado en #21 (A-86: no duplicar encargos).

### 5.7 Funcionamiento sin conexión

- Todas las pantallas abren y guardan en modo avión: archivos dentro del APK, datos en el teléfono, OCR en el teléfono. **Guardar o compartir un archivo local** (PDF o respaldo a Descargas, o a una app del teléfono mediante la hoja de Compartir) puede hacerse sin red. **Los envíos externos y las consultas** (WhatsApp, correo, precio de referencia, rutas) necesitan conexión: sin red se guardan y quedan preparados, y la pantalla lo dice. Que una app reciba el archivo no significa que se haya enviado.
- **Base durable:** SQLite nativo detrás de `Almacen` (etapa A3) antes de usar datos reales; traza GPS en persistencia nativa.
- **«Por subir»:** sin cuentas no hay subida. Hasta A6, la lista muestra lo **pendiente de respaldo** solo si la app puede verificar ese estado (último respaldo manual comprobado con su huella); si no, se oculta. No se promete nube (D-MR-8). Con A6, bandeja de salida con UUID, reintentos idempotentes y uniones sin conflicto, porque los registros son de solo agregar.
- **Precios sin conexión:** último valor guardado con fecha; si no hay ninguno, el costo queda incompleto (sin cero).

### 5.8 Cotizaciones

- **Cotización simple:** tres pasos (viaje, cliente reciente, margen) que reutilizan `clientQuote.ts` y el motor. El viaje puede venir de un viaje registrado («Cotizar uno así»).
- **Margen:** según A-50 (P = C/(1−m), sobre el precio de venta), confirmado por D-MR-7. Con C = $37.000 y m = 25 %, P = 37.000 / 0,75 = $49.333,33… **antes de redondear**. Después se aplica la regla vigente de precio sugerido y precio final entero (A-81), sin fijar $49.333 como mínimo que garantice el 25 %. Se conservan los presets actuales (10, 15 y 20 %) hasta decidir los del diseño (15, 25 y 35 %).
- **IVA:** A-51 manda hasta la regla verificada (D-MR-6): «Precio total» y la leyenda «Esta cotización no es factura ni boleta.» en pantalla, PDF y WhatsApp. Se retoman la investigación de #16 y la decisión pendiente del selector (D-7), sin activar IVA todavía.
- **Envío:** WhatsApp con el enlace `wa.me` existente o la hoja de Compartir de Android; PDF guardado con Filesystem. Si el envío falla, la cotización queda guardada y se ofrece reintentar o compartir de otra forma (pantalla «Error general»).
- **Numeración:** local en el teléfono y **segregada** de la numeración de la nube hasta A6; correlativa en Supabase (A-47) cuando haya cuenta. Definir el puente de anónimos y la custodia de los diferidos (35 §19.2).
- **Contratos y documentos:** MR7 necesita contratos económicos de la cotización (snapshot v3/v4 y procedencia), privacidad del cliente y **preservación del documento emitido** (no se recalcula ni se reescribe una cotización enviada). No se introducen clientes reales, sincronización ni credenciales sin autorización, ni se cambian formatos históricos.
- **Sin costos internos al cliente** (A-14): el PDF y el mensaje no muestran costo ni ganancia.

### 5.9 Capa de análisis económico (complemento de A-100)

Aprobada por el propietario como **capa complementaria** («me parece, incluyelo como capa complementaria»; [registro en #43](https://github.com/ratatecuala/calculadora-de-costos-log/issues/43#issuecomment-7271409537)). Lo aprobado es el **alcance funcional futuro**; los detalles siguientes son **propuestas técnicas** para revisión. La inspiración metodológica (costo logístico total, costo unitario y comparación costo/plazo) no trae al repositorio el trabajo académico ni sus tarifas, porcentajes, monedas o supuestos.

**Qué entrega:**
1. **Indicadores derivados de A-89:**
   - costo por km y por hora total del servicio;
   - costo por kg, caja, pallet o entrega, solo si el denominador es conocido, positivo y con unidad explícita;
   - beneficio económico por hora y por km, distinguiendo la modalidad y el significado del resultado.

   Un excedente de caja **no** se presenta como utilidad económica. Sin denominador o con datos parciales se muestra «no disponible» o «parcial», nunca cero.
2. **Comparador de rutas o escenarios equivalentes:** mismo origen y destino, alcance, carga, ida o retorno, modalidad y precio cuando proceda. Compara distancia, duración total, costos de A-89 y sus diferencias.
   - TAG y tiempos no confirmados siguen estimados o faltantes.
   - Se pueden comparar rutas **escritas a mano**, sin API pagada.
   - La valoración del tiempo en CLP/h es opcional y solo para el componente **incremental** no contabilizado en A-89. Nunca vuelve a sumar remuneración, ayudantes, gastos fijos ni horas ya imputadas. Sin valoración válida, costo y tiempo se comparan por separado.
   - Ejemplo ficticio: A cuesta $8.500 y tarda 90 min; B cuesta $11.500 y tarda 50 min. Si los servicios son equivalentes y ambos costos excluyen el valor del tiempo, el umbral de indiferencia es $3.000 / (40/60 h) = **$4.500/h**.
   - No se recomienda una ruta por ahorro si no es factible o segura.
3. **Simulación antes de aceptar un flete:** esperas, carga, descarga, desvíos y variación del combustible o del TAG. La diferencia es el costo del escenario alternativo menos el del escenario base, con las **mismas fórmulas A-89**. Si se usa tiempo adicional × tarifa por hora, solo sobre el componente incremental pertinente. Se distingue el escenario estimado del viaje observado y conciliado.

**Reglas:**
- Sección opcional «Análisis del viaje» o «Comparar alternativas», sin preguntas obligatorias nuevas en la modalidad simplificada. **Nada mientras se conduce.**
- No cambia el precio sugerido, los históricos ni el sello original. Consultar un histórico produce **cero escrituras**.
- Los escenarios no se guardan como viajes reales y **no** alimentan la calibración. Si se guardan, van en registros separados y versionados.
- Funciona sin conexión con datos manuales.

**Ubicación en las etapas:**
- MR5: indicadores sobre viajes y estimado vs real.
- MR7: comparador y simulación antes de cotizar o aceptar.
- MR8: comparaciones con datos asistidos (TAG, ruta y combustible de referencia).

Codex hace las pruebas independientes cuando se autorice implementar, sin desviar su revisión actual de A1.

---

## 6. Etapas de implementación

Cada etapa necesita **autorización propia** y entrega con datos ficticios hasta A3. La columna «35» indica con qué etapa de la arquitectura Android encaja.

| Etapa | Qué entrega | 35 | Depende de | Responsable principal (A-86) |
|---|---|---|---|---|
| **MR0 · Decisiones y contratos** | Respuestas a D-MR-1 a D-MR-14 (**hechas**, A-101); contrato detallado de [38](38-contrato-modo-ruta.md) (**v1.1**, tras la auditoría de GPT; validación de Codex pendiente); contrato de estados del viaje y de los tres costos; clases de procedencia nuevas (D-AND-5); matriz de aceptación de Codex para Modo Ruta; auditoría de GPT de este plan | — | A-100 | Propietario; Claude (contratos); Codex (matriz); GPT (auditoría) |
| **MR1 · Sistema de diseño y armazón** | Tokens, fuentes empaquetadas, 11 componentes React, navegación de cuatro pestañas, pantallas de Inicio, Permisos (solo explicación), Ajustes y Error general con datos ficticios | A2 | A1 aceptada; D-MR-1, D-MR-13 | Claude; Codex revisa |
| **MR2 · Ciclo del viaje sin GPS** | Máquina de estados; inicio y cierre explícitos con mantener presionado; parada; cancelar con deshacer y 30 días; viaje con kilometraje (odómetro); cierre de viaje; historial simple | A2–A3 | MR1; D-MR-3 | Claude (estados y pantallas); Codex (pruebas de transiciones) |
| **MR3 · GPS y modo conducción** | Servicio nativo de ubicación; recalculado; modo conducción; GPS interrumpido; Sin GPS; permiso denegado | A5 | MR2; A3 (persistencia); D-MR-2, D-MR-3 | Claude; Codex (pruebas en dispositivo) |
| **MR4 · Cámara y lectura** | Lectura de tablero y de boleta; error al leer; combustible simple | A4 | MR2; D-AND-5; Deep Research de boletas (PDF417) | Claude; Codex (exactitud y controles) |
| **MR5 · Estados del costo, historial e indicadores** | Estimado y recalculado con la frase del cambio; procedencia por partida (D-MR-4); estimado vs real; resumen del mes; indicadores derivados (§5.9); rendimiento sugerido solo si D-MR-5 | A5–A4 | MR3, MR4; D-MR-4, D-MR-5; casos dorados de Codex | Codex (cálculo y casos dorados); Claude (pantallas) |
| **MR6 · Registro con catálogo** | Búsqueda, mejor coincidencia, versiones como chips y valores de referencia con fuente; primer viaje «0 de 3» | A7b | Piloto C-1 verificado (D-MR-11, A-60); revisar primero las fuentes ya investigadas | Claude; Codex (validación de datos); Deep Research solo si falta evidencia |
| **MR7 · Cotización y comparación** | Cotización simple y completa; clientes recientes locales; PDF; WhatsApp y Compartir; error de envío; comparador de escenarios y simulación (§5.9) | A7 | MR1, MR5; contratos económicos de la cotización; numeración local segregada; privacidad y preservación de documentos; D-MR-6, D-MR-7 | Claude; Codex (regresión comercial 1.612 y no doble conteo) |
| **MR8 · Datos asistidos** | Precio de referencia de combustible; TAG por cruces dirigidos; ruta prevista; comparaciones con esos datos (§5.9) | A7b | Fuentes aprobadas (D-MR-9, D-MR-10, D-MR-12), revisando primero lo ya investigado (#20, #21, docs/12); MR3 para TAG | Claude (integración); Codex (falsos positivos y negativos); Deep Research solo si falta evidencia |
| **MR9 · Cuentas y «Por subir»** | Diseño e integración de inicio con Google nativo, sesión segura y bandeja de salida. **No autoriza nube real**: cada paso de cuentas, migraciones o staging tiene su propia autorización | A6 | D-MR-8; clientes OAuth, migraciones y staging autorizados | Claude; Codex (RLS desde la app) |

**Requisito previo de MR1:** A1 **aceptada** según su acta (dos compilaciones, firma y manifiesto efectivo, restauración y seis perfiles con la misma APK). Cada etapa MR necesita además su propia autorización: aprobar una no autoriza la siguiente, y nada de esto autoriza A2 en adelante de [35](35-arquitectura-android.md).

**Orden recomendado:** MR0 → MR1 → MR2 → MR3 → MR4 → MR5 → MR7 → MR6 → MR8 → MR9. MR6 y MR8 pueden avanzar en paralelo en cuanto lleguen sus fuentes. La cotización de MR7 puede adelantarse después de MR1 si se prioriza; su comparador y simulación esperan a MR5.

### 6.0 Candidato funcional privado frente a MVP comercial

| | Candidato funcional privado | MVP comercial |
|---|---|---|
| Etapas | MR1 a MR7 | MR1 a MR8 (o una versión reducida de MR8) más las puertas G-1 a G-5 |
| Datos | Manuales o declarados, con procedencia; datos ficticios hasta A3 y luego solo los tuyos | Asistidos con fuentes aprobadas (combustible, TAG y ruta) |
| Quién lo usa | Tú, en tus teléfonos y emuladores | Transportistas de un piloto y luego el público |
| Distribución | APK privada, sin compartir | Canal autorizado (A8) |
| Qué demuestra | Que el diseño funciona en Android con el motor real | Que el producto es útil, preciso, seguro y distribuible |

El candidato funcional privado **no** es un lanzamiento. Para el MVP comercial faltan puertas separadas, cada una con tu autorización:
- **G-1 Automatización mínima:** alcance aprobado de combustible, TAG y rutas (MR8 o una versión reducida).
- **G-2 Validación económica real:** criterios de #12 con mediciones reales; las simulaciones no la sustituyen.
- **G-3 Seguridad y privacidad:** MASVS, aviso de privacidad (#17), eliminación de datos y restauración probada.
- **G-4 Piloto:** grupo reducido con distribución privada autorizada.
- **G-5 Distribución (A8):** canal, cuenta de desarrollador, Data Safety de Play y autorización expresa.

### 6.1 Dependencias

```text
A1 aceptada ─▶ MR1 ─▶ MR2 ─▶ MR3 ─▶ MR5 ─▶ MR7 (comparador y simulación)
                │       │      └──────▶ MR8 (TAG por GPS)
                │       └─▶ MR4 ─▶ MR5
                └─▶ MR7 (cotización sin comparador, si se adelanta)
A3 (SQLite) ──▶ MR3 y cualquier dato real
C-1 aprobado ─▶ MR6
Fuentes CNE / MOP / rutas ─▶ MR8
A6 autorizada ─▶ MR9
```

---

## 7. Criterios de aceptación por etapa

Comunes a todas las etapas:
- Pruebas existentes en verde: Vitest, e2e, casos dorados 64/64 y A-89 (23 escenarios, H1–H3).
- Prueba de aislamiento del núcleo.
- `npm audit` sin avisos altos.
- Funciona en modo avión.
- Probado en la matriz de A1 (API 33–36, perfil limitado y Galaxy S24 FE).
- Revisión independiente de Codex y auditoría de GPT.
- Lo no probado queda registrado.

| Etapa | Criterios específicos |
|---|---|
| MR0 | Las 14 decisiones respondidas y registradas en #43 y docs/07 (**cumplido**, A-101). Pendientes para el cierre técnico: contratos de [38](38-contrato-modo-ruta.md) revisados por Codex después de A1 y matriz de aceptación acordada |
| MR1 | Prueba automática de que los componentes solo usan tokens. Contraste AA medido para cada par de colores usado. Toques de 48 px o más y botón principal de 60. Fuentes cargadas sin red, con licencias incluidas. El tamaño de fuente del sistema al 130 % no rompe pantallas. Lector de pantalla con nombres y estados. Botón Atrás y márgenes de sistema correctos. Sin colores literales fuera de `tokens.css` |
| MR2 | Todas las transiciones probadas, incluidas las inválidas; los cuatro ejes no se contaminan entre sí. «Es solo una parada» nunca finaliza ni cancela. Sin cierre ni cancelación automáticos. Mantener presionado: se cancela al soltar antes de 1,5 s. Cancelado sin borrado, con deshacer de 10 s y sin purga automática. Cerrar la app o caer el proceso a mitad del viaje conserva el estado. Cambio de reloj y de zona horaria, idempotencia, reinicio del TRIP y cambio de vehículo probados. «Quedó guardado» solo tras escritura confirmada. Registros sellados de solo agregar, idénticos tras exportar e importar |
| MR3 | Pantalla apagada y Maps o Waze abiertos durante 30 min en el S24 FE y un emulador. Interrupción visible si el sistema corta la captura. **Cero captura fuera del viaje**, verificado con el registro del servicio. Detención real al terminar. Revocación y ubicación aproximada manejadas. Tramo sin señal y sin evidencia registrado como desconocido, nunca con distancia inventada. Con velocidad desconocida no se cierra ni cancela nada. Sin formularios ni teclado en movimiento. Diferencia GPS/odómetro registrada. Batería medida e informada |
| MR4 | Ningún número leído se guarda sin confirmación. La lectura de odómetro menor que la anterior se rechaza con aviso. Fotos sin EXIF. Funciona sin red. Tasa de acierto medida sobre un conjunto de prueba ficticio o autorizado. Procedencia correcta en cada dato |
| MR5 | Los estados del costo se calculan con el motor existente, sin fórmulas nuevas, con casos dorados de Codex; paridad A-89 intacta. La frase del cambio suma exactamente la diferencia. Procedencia por partida, sin etiqueta global de «Comprobado». Un viaje incompleto se conserva tal cual. Un dato faltante nunca se muestra como cero. Consultar históricos produce cero escrituras. Indicadores: divisores cero o ausentes dan «no disponible»; datos parciales se rotulan. Rendimiento sugerido solo si D-MR-5, con versión, evidencia, criterio de suficiencia y calibración separada de validación |
| MR6 | Cada valor de referencia con fuente, fecha y versión. `null` cuando falta. La búsqueda encuentra con errores de escritura. Se puede seguir eligiendo solo el tipo |
| MR7 | Regresión comercial 1.612/1.612. Precio entero (A-81). A-51 respetada. Sin costos internos en el PDF ni en el mensaje. Cotización guardada antes de enviar y documento emitido preservado. Error de envío sin pérdida. Margen según D-MR-7 con casos dorados (incluido 37.000 / 0,75). Numeración local segregada. Comparador: solo servicios equivalentes; pruebas de no doble conteo de tiempo, gastos fijos, ayudantes, TAG y retorno; umbral de indiferencia y empate; escenarios fuera de los viajes reales y de la calibración; funciona sin conexión con datos manuales |
| MR8 | Procedencia y fecha visibles en cada dato asistido. La ruta prevista se invalida si cambian el origen o los tramos. Falsos positivos y negativos del TAG medidos. Nada promovido a «cobro comprobado» sin cartola. Sin scraping ni credenciales del usuario. Token solo en el servidor. Último valor con fecha cuando no hay red |
| MR9 | Pruebas de RLS A/B y anónimo desde la app. Reintentos idempotentes sin duplicados. Datos de medición privados fuera de la nube salvo decisión explícita. Restauración sin el Keystore original |

---

## 8. Decisiones pendientes del propietario

**APROBADAS las 14 el 30-11-2026, 04:18 hora de Chile (A-101, [registro en #43](https://github.com/ratatecuala/calculadora-de-costos-log/issues/43#issuecomment-7271585041)).** La columna «Recomendación» es la decisión aprobada. No autoriza programar.

| ID | Pregunta | Recomendación (aprobada) |
|---|---|---|
| D-MR-1 | ¿Modo Ruta (oscuro) reemplaza a la v4 en la app Android? | Sí, solo en Android; la web conserva la v4 (D-AND-7). Registrar la aprobación de la ronda 2 por escrito, porque hoy solo consta en el lienzo |
| D-MR-2 | ¿Pedir «Ubicación todo el tiempo» y «Actividad física»? | No por defecto: servicio en primer plano visible durante un viaje iniciado explícitamente, con permiso «mientras se usa» (35 §8.1). Evaluar «todo el tiempo» después, con la política de Play |
| D-MR-3 | ¿Umbrales del modo conducción (10 km/h; bajo 3 km/h durante 5 s) y cierre automático a los 10 min? | Umbrales solo como hipótesis de experiencia, con precisión e histéresis, sujetas a prueba. **Sin** cierre automático y **sin** cancelación con velocidad desconocida; «Es solo una parada» no finaliza. Sin GPS, flujo manual con confirmación de estar detenido. Nunca abrir un viaje automáticamente |
| D-MR-4 | ¿Qué significa «Comprobado» frente a D-AND-5? | Procedencia **por partida**, sin etiqueta global de «Comprobado» por foto, boleta ni lleno a lleno: un intervalo válido mide el rendimiento medio, no el consumo exacto del viaje. Admitir evidencia manual o documental, cargas parciales y conciliación del TAG; conservar los históricos aunque estén incompletos |
| D-MR-5 | ¿La app aprende el rendimiento sola («desde ahora calculamos con 9,1 km/L»)? | Solo **sugerido** y confirmado por el usuario, con versión y evidencia; calibración separada de validación (#12) y criterio de suficiencia; las cargas parciales válidas cuentan, sin obligar a llenar el estanque |
| D-MR-6 | ¿La cotización muestra «+ IVA» y «Total con IVA»? | No por ahora: mantener A-51. Retomar la investigación de #16 y la decisión pendiente del selector (D-7), sin activar IVA |
| D-MR-7 | ¿«¿Cuánto quieres ganar?» es margen sobre el precio (A-50) o recargo sobre el costo (como el ejemplo)? | Margen sobre el precio (A-50). El ejemplo exacto es 37.000 / 0,75 = 49.333,33… antes de redondear; aplicar la regla vigente de precio sugerido y precio final entero, sin fijar 49.333 como mínimo que garantice el 25 %. Conservar 10/15/20 % hasta decidir los presets |
| D-MR-8 | ¿Qué hace «Por subir» sin cuentas? | Guardado local, y «pendiente de respaldo» solo si el estado es verificable; sin prometer nube hasta MR9 |
| D-MR-9 | ¿Fuente del precio de combustible y frecuencia? | Manual con fecha; luego referencia CNE sujeta a fuente, licencia y seguridad (A7b) con tu autorización |
| D-MR-10 | ¿Fuente de peajes? | Manual; luego catálogo MOP con cruces dirigidos, fecha y clase, y conciliación con la cartola (A7b) |
| D-MR-11 | ¿Catálogo de vehículos? | Piloto C-1 de A-60 con hasta 15 versiones verificadas antes de importar, sin confundir el piloto con un catálogo comercial; mientras tanto, solo tipo y datos declarados |
| D-MR-12 | ¿Fuente de la ruta prevista (km y tiempo antes de salir)? | Km y minutos manuales o de un recorrido anterior revisado, que se invalida si cambian el origen o los tramos; un proveedor sin facturación solo tras aprobación; Google Routes sigue bloqueado |
| D-MR-13 | ¿Barra inferior Inicio, Viajes, Cotizar, Ajustes? | Sí, la navegación de la ronda 3, visible solo después de completar el alta. Combustible y Vehículo pasan a accesos rápidos de Inicio y a Ajustes |
| D-MR-14 | ¿Desgaste y depreciación por km? | Sin coeficientes inventados ni valor por defecto; conservar los estados de A-89 y ofrecer una ayuda opcional con los gastos del usuario (docs/26 §2.6); el $60 del diseño es solo un ejemplo |

Además siguen pendientes, fuera de este plan: el **nombre comercial** (y reemplazar `[Nombre]`), la **política de retención** de viajes cancelados (sin purga automática mientras tanto) y el **aviso de privacidad** (#17) antes de distribuir.

---

## 9. Riesgos

| Riesgo | Mitigación |
|---|---|
| Algún par de colores no alcanza contraste AA (ya detectado: `cost.estimated` como texto, 3,8:1) | Medir todos los pares en MR1; usar `cost.estimated` solo para contornos; ajustar tokens con el diseño si falla |
| Mantener presionado es difícil con guantes o vibración del vehículo | Área grande (72–80), tolerancia de movimiento del dedo, alternativa accesible |
| Fabricantes que cierran el servicio de GPS | Ya identificado en 35 §13; guía de batería, odómetro como respaldo |
| OCR poco fiable en tableros LCD o de segmentos | Solo propone; recorte y validación; escribir a mano siempre disponible |
| El usuario confunde evidencia de una partida con una auditoría del viaje | Sin etiqueta global; cada partida explica de dónde salió su número (D-MR-4) |
| Dependencias nuevas (haptics, status-bar, GPS, ML Kit) sin mantenimiento | Versiones exactas, licencias MIT, complemento propio como salida |
| Divergencia visual entre Android (Modo Ruta) y web (v4) | Mismo núcleo y contratos; la diferencia es solo visual (D-AND-7) |
| Expectativa de datos automáticos (ruta, TAG, combustible) sin fuentes | Mostrar procedencia y «sin calcular»; nunca cero ni inventado |

---

## 10. Qué no se hizo

- No se modificó código funcional, fórmulas, IVA ni márgenes.
- No se tocó A1 (#67), #57, #65, #34 ni `main`.
- No se instalaron herramientas ni dependencias.
- No se desplegó ni se crearon cuentas.
- No se subieron al repositorio los archivos de diseño ni el prototipo.
- No se hizo investigación externa de dominio (A-86).

**Siguiente paso:** con D-MR aprobadas (A-101), revisión de Codex de los contratos propuestos (§5.2, §5.9, §7) **cuando termine su frente de A1**.

---

## 11. Cambios de la versión 2

Incorporados de la [auditoría de GPT](https://github.com/ratatecuala/calculadora-de-costos-log/pull/69#issuecomment-7271458454) (favorable como base; no aprueba implementar ni cierra MR0) y del complemento económico de A-100:
- **§5.9 nueva:** capa de análisis económico, ubicada en MR5, MR7 y MR8.
- **§5.2:**
  - cuatro ejes de estado separados;
  - «Es solo una parada» vuelve a «En curso» (corrige la flecha del diagrama anterior);
  - sin cierre ni cancelación automáticos;
  - sin purga de cancelados;
  - «quedó guardado» solo tras escritura confirmada;
  - pruebas de recuperación, reloj, idempotencia, TRIP y cambio de vehículo.
- **§5.1:** un tramo sin señal y sin evidencia es desconocido, sin distancia inventada; umbrales con histéresis; flujo manual sin GPS.
- **§5.3 y §5.5:** procedencia por partida; un intervalo válido mide el rendimiento medio; se respetan los intervalos y las cargas parciales de A-91.
- **§5.7:** enviar y consultar datos externos necesita conexión.
- **§5.8:** cálculo exacto del ejemplo de margen; presets 10/15/20 % hasta decidir; contratos, numeración segregada y preservación de documentos en MR7.
- **§6:**
  - candidato funcional privado (MR1–MR7) separado del MVP comercial (§6.0);
  - puertas G-1 a G-5;
  - MR9 no autoriza nube real;
  - MR6 y MR8 revisan primero las fuentes ya investigadas.
- **§8:** recomendaciones de D-MR-2 a D-MR-14 alineadas con la auditoría; **aprobadas las 14 el 30-11-2026 (A-101)**.

### 11.1 Ajustes de coherencia (auditoría de GPT sobre `504c9b8`)

La [revisión de GPT](https://github.com/ratatecuala/calculadora-de-costos-log/pull/69#issuecomment-7272366041) fue favorable con ajustes menores. Se corrigieron:
- §0, §2.2 y §11: ya no hablan de decisiones pendientes.
- §3.2: el cierre automático ya no figura como desarrollo.
- §4.2: `CostValue` sin estado «comprobado» global.
- §5.7: compartir un archivo local frente a envío externo.
- MR0: decisiones cerradas, contratos y matriz pendientes; sin cierre técnico.
- §6: A1 aceptada como requisito de MR1, con autorizaciones separadas.

Se redactó el contrato documental de [38](38-contrato-modo-ruta.md) para la revisión de Codex después de A1. La versión 1.1 (A-100d) resuelve la auditoría de GPT 7272508412 y precisa, sin cambiar las D-MR: solo el usuario cambia el viaje (el sensor no reanuda y la pregunta de cierre es un aviso), la conducción `detenido` no asigna espera comercial y la economía reutiliza el contrato A-89 real.
- La reutilización porcentual sigue siendo una **ESTIMACIÓN**.
