# 37 · Plan técnico de Modo Ruta (MVP Android)

**Estado: PROPUESTO.** Este documento solo planifica; no autoriza implementar nada. Lo encargó el propietario con **A-100** (30-11-2026, 03:56 hora de Chile; [registro literal en #43](https://github.com/ratatecuala/calculadora-de-costos-log/issues/43#issuecomment-7271205269), [07](07-decisiones.md)). Es para la auditoría de GPT.

**Alcance de A-100:** solo planificación documental, con React, TypeScript y Capacitor. **No** se modifica código funcional, **no** se interviene A1 (#67), **no** se instalan herramientas, **no** se despliega y **no** hay gastos.

**Autor:** Claude Code (arquitectura e integración, A-86).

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
3. **Hay diez etapas, MR0 a MR9, que encajan en las etapas A2 a A8 de [35](35-arquitectura-android.md).** Cada una tiene su puerta de aprobación (§6). La primera, MR0, es solo de decisiones y contratos.
4. **Hay 14 decisiones pendientes tuyas (D-MR-1 a D-MR-14, §8).** Varias contradicen algo aprobado y deben resolverse antes de programar:
   - el tema oscuro frente a la dirección visual v4;
   - el permiso de ubicación «todo el tiempo» frente a la regla de no pedirlo (§20.4 de 35);
   - la etiqueta «Comprobado» frente a D-AND-5;
   - el IVA en la cotización frente a A-51;
   - la fórmula del margen en el ejemplo de la cotización frente a A-50.
5. **Cuatro funciones dependen de datos externos sin fuente aprobada:** ruta prevista, precio del combustible, TAG y catálogo de vehículos. Mientras falten, la app funciona con datos manuales o declarados, marcados como tales. Nunca muestra un cero ni inventa un dato.
6. **Todo funciona sin conexión.** La sincronización con la nube (lo que el diseño llama «Por subir») requiere cuentas (etapa A6) y queda fuera hasta que la autorices.

---

## 1. Qué muestra el diseño (resumen técnico)

| Bloque | Contenido |
|---|---|
| Dirección visual | Modo Ruta, versión de la ronda 2, aprobada en el lienzo como dirección oficial del MVP Android. La ronda 3 la deja «lista para implementar». Tema **siempre oscuro**, borde a borde, base Material 3 sin color dinámico |
| Tokens | 15 colores (`bg.base #15171A` … `warning #FF9B73`); tipografía Barlow Condensed 600 (cifras), Barlow 600 (títulos) e Inter 400/500/600 (textos y botones); espacios 4–32 dp; radios 12–28 dp y pill; toques mínimos de 48 dp, botón principal de 60 y modo conducción de 72–80; sin sombras; íconos de trazo 2 dp; movimiento de 200 ms *ease-out* y mantener presionado 1,5 s con vibración |
| Componentes | `AppButton`, `HoldToConfirmButton`, `CostTag`/`CostValue`, `StatusBadge`, `Chip`, `AppSwitch`, `AppTextField`, `InlineBanner`, `ListRow`/`ActionTile`, `TopBar`/`BottomNav` (Inicio, Viajes, Cotizar, Ajustes), `DriveStatusPill` |
| Modo conducción | Se activa sobre 10 km/h; una sola acción visible; iniciar y terminar con mantener presionado, solo bajo 3 km/h durante 5 s; sin formularios, teclado ni hojas en movimiento; texto de 17 sp o más y cifra de 96 sp; los avisos solo informan |
| Ciclo del viaje | Inicio explícito con el vehículo detenido; cierre explícito («¿Terminaste el viaje?»: terminar, «Es solo una parada» o cancelar); cierre automático a los 10 min detenido |
| Tres costos | **Estimado** (ruta planeada + rendimiento de referencia o aprendido), **Recalculado** (km reales del GPS, taco, desvíos) y **Comprobado** (foto del tablero y/o boleta). Solo el comprobado alimenta el historial y el rendimiento real; cada salto se explica en una línea |
| Pantallas | 23: 12 de la ronda 2 (Inicio, Primer viaje, Sin GPS, Viaje en curso, Sin conexión, Cierre de viaje, Lectura de tablero, Lectura de boleta, Error al leer foto, Historial simple, Estimado vs real, Cotización) y 11 de la ronda 3 (Permisos, Permiso denegado, Registro de vehículo, Inicio explícito, GPS interrumpido, Cierre explícito, Viaje cancelado, Estimado/recalculado/comprobado, Combustible simple, Cotización simple, Error general) |
| Errores | Siete situaciones; todo error dice qué pasó, que no se perdió nada y cómo seguir; ninguno bloquea el viaje. Incluye códigos de soporte (ejemplo E-204) |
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

Ninguna se resuelve en este plan: cada una es una decisión tuya (§8).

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
| Máquina de estados del viaje | Planificado → listo → en curso → detenido → cerrando → cerrado o cancelado; parada; sin GPS; cierre automático | MR2 |
| Puerto `Viaje`/`Ubicacion` y servicio nativo | Servicio en primer plano de tipo `location`, persistencia nativa de la traza, velocidad, interrupciones | MR3 |
| Modo conducción | Pantalla de una acción, `HoldToConfirmButton` condicionado a la velocidad y `DriveStatusPill` | MR3 |
| Puerto `LectorTexto` y cámara | ML Kit en el teléfono para el odómetro; boleta por OCR y, si se confirma, PDF417 | MR4 |
| Tres costos y explicaciones | Función pura que compara estados y produce la frase del cambio («+$600 · 4 km de desvío») | MR5 |
| Rendimiento aprendido | Solo si se aprueba D-MR-5; separado de la validación | MR5 |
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
| `CostTag` + `CostValue` | `<CostValue estado="estimado|recalculado|comprobado" monto>`; el estado viene de la procedencia, nunca del componente | Nunca ámbar |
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
- **Lo que pide el diseño además:** detección automática de partida y detención, modo conducción por velocidad, cierre automático y medición con la pantalla apagada desde el inicio. Requiere decidir D-MR-2 y D-MR-3.
- **Alternativa recomendada:** el viaje parte con mantener «Iniciar» y el permiso «mientras se usa». Una vez iniciado, el servicio sigue con la pantalla apagada. Modo conducción y cierre se activan **dentro** de un viaje iniciado, nunca fuera de él. El permiso «todo el tiempo» y la actividad física quedan para una etapa posterior, si se demuestra necesario y se cumple la política de Play.
- **Recalculado:** km por suma de tramos con filtro de precisión y saltos (35 §8.3); tiempos en movimiento y detenido; el tramo sin señal se marca como «estimado» con su procedencia.
- **Velocidad para el modo conducción:** de la ubicación (`speed`) con suavizado. Los umbrales (10 km/h, 3 km/h durante 5 s) son de experiencia, no económicos; se confirman con D-MR-3 y se miden en pruebas.
- **Privacidad:** solo el resumen se guarda por defecto; la traza completa se descarta al cerrar salvo elección explícita (35 §8.3).
- **Complemento:** `@capacitor-community/background-geolocation` (MIT) o propio en Kotlin; compatibilidad con Capacitor 8 **POR VALIDAR** en MR3.

### 5.2 Ciclo del viaje (estados)

```text
          ┌────────────┐ mantener 1,5 s (detenido)  ┌──────────┐  >10 km/h   ┌──────────────┐
 (Inicio) │ Planificado│ ─────────────────────────▶ │ En curso │ ──────────▶ │ Conduciendo  │
          └────────────┘                            └──────────┘ ◀────────── └──────────────┘
                │ cancelar                              │ GPS perdido ⇄ GPS recuperado (tramo estimado)
                ▼                                       ▼ detenido (<3 km/h · 5 s)
          ┌────────────┐   «Es solo una parada»   ┌──────────────┐  10 min sin respuesta (D-MR-3)
          │ Cancelado  │ ◀──── cancelar ──────── │ ¿Terminaste? │ ─────────────────────────────┐
          │ (30 días,  │                          └──────────────┘                              │
          │ deshacer   │                                 │ mantener para terminar               ▼
          │ 10 s)      │                                 ▼                               ┌─────────────┐
          └────────────┘                          ┌──────────────┐  foto/boleta (D-MR-4) │ Cerrado     │
                                                  │ Cerrado      │ ────────────────────▶ │ con lecturas│
                                                  │ (recalculado)│                       │ confirmadas │
                                                  └──────────────┘                       └─────────────┘
```

- Cada transición queda como un registro de **solo agregar** con hora, origen (usuario o automático) y procedencia. Cancelar no borra: anula con motivo (`anulado`, `motivoAnulacion`, ya existentes en #57).
- «Deshacer · 10 s» revierte la anulación con un registro nuevo. «Recuperar en 30 días» deja de mostrarse después de 30 días; **no** se borra sin una decisión aparte de retención.
- La máquina de estados es una función pura en el núcleo, con pruebas de todas las transiciones (Codex).

### 5.3 OCR (tablero y boleta)

- **Motor:** ML Kit Text Recognition v2 con el modelo latino **incluido** en el APK (35 §20.6); sin nube.
- **Tablero:** recorte guiado, filtro por cantidad de dígitos, lectura que no puede bajar respecto a la anterior y cotejo con el GPS («confirma contra el GPS»). El número **solo se propone**; el usuario confirma o corrige.
- **Boleta:** OCR de litros y total; PDF417 solo si Deep Research confirma qué contiene el timbre (35 §7.4). «¿Llenaste el estanque?» define si la recarga sirve para medir el rendimiento lleno a lleno (ya contemplado en el modelo de #57).
- **Error al leer:** consejos (reflejo, distancia, linterna), reintentar, escribir a mano o usar los km del GPS. Nunca bloquea.
- **Procedencia:** «leído de foto, confirmado por el usuario» (D-AND-5). Cómo se llama esto en pantalla depende de D-MR-4.
- **Fotos:** recodificadas sin EXIF (`foto.ts`); no se conservan por defecto (A-90 D-3).

### 5.4 Catálogo vehicular

- **Hoy:** el usuario elige el tipo y declara marca, modelo, año, motor, combustible y rendimiento (A-92). C-1 tiene 0 versiones completas; el diseño del catálogo y el borrador `vehicle_catalog` están en docs/21 §5.1.
- **Plan:** catálogo **local** de solo lectura dentro del APK, versionado (`catalogDataVersion`) y con procedencia por campo. Búsqueda tolerante a errores de escritura y versiones como chips. «Valores de referencia» (rendimiento, estanque, carga) solo si C-1 los trae con fuente; si no, `null` y se pide el dato.
- **Sin catálogo aprobado** (D-MR-11): el registro funciona como hoy, con el tipo de vehículo y los datos declarados, y la pantalla oculta «la más común».

### 5.5 Combustible

- **Carga:** «Combustible simple» reutiliza las recargas de #57 (litros, total, lleno o no, fuente del precio `boleta`/`surtidor`/`declaracion`). Se agrega lugar opcional (texto o km de ruta, nunca coordenadas exportadas sin aviso).
- **Precio de referencia para el estimado:** hoy manual (#20). La referencia CNE (A7b) requiere permiso comercial de la API, token solo en el servidor y autorización (D-MR-9). Sin conexión se usa el último precio guardado **con su fecha visible**; nunca se presenta como precio del día.
- **Rendimiento:** de referencia (declarado o de C-1) para el estimado; medido lleno a lleno para el comprobado. Aprenderlo automáticamente depende de D-MR-5.

### 5.6 TAG

- **Hoy:** peajes manuales con tres estados (`null` = no sabe, `0` = declaró cero, monto), correcto según docs/04 §4.
- **Plan:** A7b de 35: catálogo tarifario MOP geográfico y temporal; detección de cruces dirigidos con la traza GPS (pórtico, sentido, categoría, horario, feriados); falsos positivos y negativos medidos; reconciliación con la cartola. Hasta entonces, «con peajes» en el estimado solo puede mostrar un monto manual o «peajes sin calcular» (D-MR-10).
- Depende del informe de Deep Research de #21 y del permiso de uso de la fuente.

### 5.7 Funcionamiento sin conexión

- Todas las pantallas funcionan en modo avión: archivos dentro del APK, datos en el teléfono, OCR en el teléfono.
- **Base durable:** SQLite nativo detrás de `Almacen` (etapa A3) antes de usar datos reales; traza GPS en persistencia nativa.
- **«Por subir»:** sin cuentas no hay subida. Hasta A6, la lista muestra lo **pendiente de respaldo** (respaldo manual con Filesystem/Share) o se oculta (D-MR-8). Con A6, bandeja de salida con UUID, reintentos idempotentes y uniones sin conflicto, porque los registros son de solo agregar.
- **Precios sin conexión:** último valor guardado con fecha; si no hay ninguno, el costo queda incompleto (sin cero).

### 5.8 Cotizaciones

- **Cotización simple:** tres pasos (viaje, cliente reciente, margen) que reutilizan `clientQuote.ts` y el motor. El viaje puede venir de un viaje registrado («Cotizar uno así»).
- **Margen:** según A-50 (P = C/(1−m), sobre el precio de venta) salvo que decidas otra cosa (D-MR-7). Los chips del diseño (15, 25 y 35 %) reemplazan o se suman a los actuales (10, 15 y 20 %).
- **IVA:** A-51 manda hasta la regla verificada (D-MR-6): «Precio total» y la leyenda «Esta cotización no es factura ni boleta.» en pantalla, PDF y WhatsApp.
- **Envío:** WhatsApp con el enlace `wa.me` existente o la hoja de Compartir de Android; PDF guardado con Filesystem. Si el envío falla, la cotización queda guardada y se ofrece reintentar o compartir de otra forma (pantalla «Error general»).
- **Numeración:** local en el teléfono hasta A6; correlativa en Supabase (A-47) cuando haya cuenta. Definir el puente de anónimos y la custodia de los diferidos (35 §19.2).
- **Sin costos internos al cliente** (A-14): el PDF y el mensaje no muestran costo ni ganancia.

---

## 6. Etapas de implementación

Cada etapa necesita **autorización propia** y entrega con datos ficticios hasta A3. La columna «35» indica con qué etapa de la arquitectura Android encaja.

| Etapa | Qué entrega | 35 | Depende de | Responsable principal (A-86) |
|---|---|---|---|---|
| **MR0 · Decisiones y contratos** | Respuestas a D-MR-1 a D-MR-14; contrato de estados del viaje y de los tres costos; clases de procedencia nuevas (D-AND-5); matriz de aceptación de Codex para Modo Ruta; auditoría de GPT de este plan | — | A-100 | Propietario; Claude (contratos); Codex (matriz); GPT (auditoría) |
| **MR1 · Sistema de diseño y armazón** | Tokens, fuentes empaquetadas, 11 componentes React, navegación de cuatro pestañas, pantallas de Inicio, Permisos (solo explicación), Ajustes y Error general con datos ficticios | A2 | A1 aceptada; D-MR-1, D-MR-13 | Claude; Codex revisa |
| **MR2 · Ciclo del viaje sin GPS** | Máquina de estados; inicio y cierre explícitos con mantener presionado; parada; cancelar con deshacer y 30 días; viaje con kilometraje (odómetro); cierre de viaje; historial simple | A2–A3 | MR1; D-MR-3 | Claude (estados y pantallas); Codex (pruebas de transiciones) |
| **MR3 · GPS y modo conducción** | Servicio nativo de ubicación; recalculado; modo conducción; GPS interrumpido; Sin GPS; permiso denegado | A5 | MR2; A3 (persistencia); D-MR-2, D-MR-3 | Claude; Codex (pruebas en dispositivo) |
| **MR4 · Cámara y lectura** | Lectura de tablero y de boleta; error al leer; combustible simple | A4 | MR2; D-AND-5; Deep Research de boletas (PDF417) | Claude; Codex (exactitud y controles) |
| **MR5 · Tres costos e historial** | Estimado, recalculado y comprobado con la frase del cambio; estimado vs real; resumen del mes; rendimiento aprendido solo si D-MR-5 | A5–A4 | MR3, MR4; D-MR-4, D-MR-5; casos dorados de Codex | Codex (cálculo y casos dorados); Claude (pantallas) |
| **MR6 · Registro con catálogo** | Búsqueda, mejor coincidencia, versiones como chips y valores de referencia con fuente; primer viaje «0 de 3» | A7b | C-1 aprobado (D-MR-11, A-60) | Claude; Deep Research (C-1); Codex (validación de datos) |
| **MR7 · Cotización** | Cotización simple y completa; clientes recientes; PDF; WhatsApp y Compartir; error de envío | A7 | MR1; D-MR-6, D-MR-7 | Claude; Codex (regresión comercial 1.612) |
| **MR8 · Datos asistidos** | Precio de referencia de combustible; TAG por cruces dirigidos; ruta prevista | A7b | Fuentes aprobadas (D-MR-9, D-MR-10, D-MR-12); MR3 para TAG | Claude (integración); Deep Research (fuentes); Codex (falsos positivos y negativos) |
| **MR9 · Cuentas y «Por subir»** | Inicio con Google nativo, sesión segura y bandeja de salida | A6 | D-MR-8; clientes OAuth, migraciones y staging autorizados | Claude; Codex (RLS desde la app) |

**Orden recomendado:** MR0 → MR1 → MR2 → MR3 → MR4 → MR5 → MR7 → MR6 → MR8 → MR9. MR6 y MR8 pueden avanzar en paralelo en cuanto lleguen sus fuentes. MR7 puede adelantarse después de MR1 si se prioriza la cotización.

**MVP comercial Modo Ruta = MR1 a MR7.** MR8 y MR9 mejoran la precisión y la continuidad, pero la app es útil sin ellos con datos manuales.

### 6.1 Dependencias

```text
A1 aceptada ─▶ MR1 ─▶ MR2 ─▶ MR3 ─▶ MR5
                │       │      └──────▶ MR8 (TAG por GPS)
                │       └─▶ MR4 ─▶ MR5
                └─▶ MR7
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
| MR0 | Las 14 decisiones respondidas y registradas en #43 y docs/07; contratos de estados y costos revisados por Codex; matriz de aceptación acordada |
| MR1 | Prueba automática de que los componentes solo usan tokens. Contraste AA medido para cada par de colores usado. Toques de 48 px o más y botón principal de 60. Fuentes cargadas sin red, con licencias incluidas. El tamaño de fuente del sistema al 130 % no rompe pantallas. Lector de pantalla con nombres y estados. Botón Atrás y márgenes de sistema correctos. Sin colores literales fuera de `tokens.css` |
| MR2 | Todas las transiciones probadas, incluidas las inválidas. Mantener presionado: se cancela al soltar antes de 1,5 s. Cancelado sin borrado, con deshacer de 10 s. Cerrar la app a mitad del viaje conserva el estado. Registros sellados de solo agregar, idénticos tras exportar e importar |
| MR3 | Pantalla apagada y Maps o Waze abiertos durante 30 min en el S24 FE y un emulador. Interrupción visible si el sistema corta la captura. **Cero captura fuera del viaje**, verificado con el registro del servicio. Detención real al terminar. Revocación y ubicación aproximada manejadas. Tramo sin señal marcado como estimado. Sin formularios ni teclado en movimiento. Diferencia GPS/odómetro registrada. Batería medida e informada |
| MR4 | Ningún número leído se guarda sin confirmación. La lectura de odómetro menor que la anterior se rechaza con aviso. Fotos sin EXIF. Funciona sin red. Tasa de acierto medida sobre un conjunto de prueba ficticio o autorizado. Procedencia correcta en cada dato |
| MR5 | Los tres estados se calculan con el motor existente, sin fórmulas nuevas, con casos dorados de Codex. La frase del cambio suma exactamente la diferencia. Sin «Comprobado» si faltan las lecturas que exija D-MR-4. Un dato faltante nunca se muestra como cero. Rendimiento aprendido solo si D-MR-5, con calibración y validación separadas |
| MR6 | Cada valor de referencia con fuente, fecha y versión. `null` cuando falta. La búsqueda encuentra con errores de escritura. Se puede seguir eligiendo solo el tipo |
| MR7 | Regresión comercial 1.612/1.612. Precio entero (A-81). A-51 respetada. Sin costos internos en el PDF ni en el mensaje. Cotización guardada antes de enviar. Error de envío sin pérdida. Margen según D-MR-7 con casos dorados |
| MR8 | Procedencia y fecha visibles en cada dato asistido. Falsos positivos y negativos del TAG medidos. Nada promovido a «cobro comprobado» sin cartola. Sin scraping ni credenciales del usuario. Token solo en el servidor. Último valor con fecha cuando no hay red |
| MR9 | Pruebas de RLS A/B y anónimo desde la app. Reintentos idempotentes sin duplicados. Datos de medición privados fuera de la nube salvo decisión explícita. Restauración sin el Keystore original |

---

## 8. Decisiones pendientes del propietario

Recomendación de Claude en cada fila; **ninguna está aprobada**.

| ID | Pregunta | Recomendación |
|---|---|---|
| D-MR-1 | ¿Modo Ruta (oscuro) reemplaza a la v4 en la app Android? | Sí, solo en Android; la web conserva la v4 (D-AND-7). Registrar la aprobación de la ronda 2 por escrito, porque hoy solo consta en el lienzo |
| D-MR-2 | ¿Pedir «Ubicación todo el tiempo» y «Actividad física»? | No por ahora: servicio en primer plano iniciado con «Iniciar» y permiso «mientras se usa» (35 §8.1). Evaluar «todo el tiempo» después, con la política de Play |
| D-MR-3 | ¿Umbrales del modo conducción (10 km/h; bajo 3 km/h durante 5 s) y cierre automático a los 10 min? | Aceptar los umbrales como valores iniciales de experiencia, medidos en pruebas. Cierre automático marcado «cerrado sin confirmar», pendiente de revisión. Nunca abrir un viaje automáticamente |
| D-MR-4 | ¿Qué significa «Comprobado» frente a D-AND-5? | Mostrar «Comprobado» solo con odómetro confirmado y recarga lleno a lleno con boleta. Guardar la procedencia real («leído de foto, confirmado por el usuario»). No usarlo para el cobro ni para el TAG |
| D-MR-5 | ¿La app aprende el rendimiento sola («desde ahora calculamos con 9,1 km/L»)? | Proponerlo y que el usuario acepte; separar calibración de validación (A-91); exigir criterios de #12 y casos dorados antes de activarlo |
| D-MR-6 | ¿La cotización muestra «+ IVA» y «Total con IVA»? | No hasta la regla verificada (A-51 y A-54): «Precio total» y la leyenda obligatoria |
| D-MR-7 | ¿«¿Cuánto quieres ganar?» es margen sobre el precio (A-50) o recargo sobre el costo (como el ejemplo)? | Mantener A-50 y corregir el ejemplo: con 25 % el precio es $49.333, no $46.500. Elegir los presets (15/25/35 o 10/15/20) |
| D-MR-8 | ¿Qué hace «Por subir» sin cuentas? | Mostrar «Pendiente de respaldo» hasta A6. La subida real llega con MR9 |
| D-MR-9 | ¿Fuente del precio de combustible y frecuencia? | Manual con fecha hasta el informe de #20; luego referencia CNE vía Worker (A7b) con tu autorización |
| D-MR-10 | ¿Fuente de peajes? | Manual hasta el informe de #21; luego catálogo MOP con cruces dirigidos (A7b) |
| D-MR-11 | ¿Catálogo de vehículos? | Completar el piloto C-1 de A-60 (hasta 15 versiones con fuente) y autorizar su carga local; mientras tanto, solo tipo y datos declarados |
| D-MR-12 | ¿Fuente de la ruta prevista (km y tiempo antes de salir)? | Km y minutos manuales o de un viaje anterior; evaluar opciones sin facturación (docs/12) mediante GPT y Deep Research; Google Routes sigue bloqueado |
| D-MR-13 | ¿Barra inferior Inicio, Viajes, Cotizar, Ajustes? | Sí, en Modo Ruta. Combustible y Vehículo pasan a accesos rápidos de Inicio y a Ajustes |
| D-MR-14 | ¿Desgaste y depreciación por km? | Sin valor por defecto: dato declarado o ayuda de cálculo con los gastos del usuario (docs/26 §2.6); el $60 del diseño es solo un ejemplo |

Además siguen pendientes, fuera de este plan: el **nombre comercial** (y reemplazar `[Nombre]`), la **política de retención** de viajes cancelados después de 30 días y el **aviso de privacidad** (#17) antes de distribuir.

---

## 9. Riesgos

| Riesgo | Mitigación |
|---|---|
| Algún par de colores no alcanza contraste AA (ya detectado: `cost.estimated` como texto, 3,8:1) | Medir todos los pares en MR1; usar `cost.estimated` solo para contornos; ajustar tokens con el diseño si falla |
| Mantener presionado es difícil con guantes o vibración del vehículo | Área grande (72–80), tolerancia de movimiento del dedo, alternativa accesible |
| Fabricantes que cierran el servicio de GPS | Ya identificado en 35 §13; guía de batería, odómetro como respaldo |
| OCR poco fiable en tableros LCD o de segmentos | Solo propone; recorte y validación; escribir a mano siempre disponible |
| El usuario cree que «Comprobado» es una auditoría | Texto que explica de dónde salió cada número (D-MR-4) |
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

**Siguiente paso:** auditoría de GPT de este documento, revisión de Codex de los contratos propuestos (§5.2, §7) y decisiones D-MR del propietario (MR0).
