# 35 · Arquitectura de migración a Android (MVP Android primero)

**Estado: A0 CERRADA con las decisiones D-AND aprobadas (A-96); resto del plan PROPUESTO. Versión conciliada de A0 (29-11-2026, hora de Chile)** tras la revisión de Codex (§19) y la auditoría conjunta de GPT (§20). Documento de investigación y arquitectura encargado por el propietario con la directiva A-95 ([07](07-decisiones.md)). **No** inicia la migración, **no** instala dependencias, **no** crea cuentas ni servicios, **no** activa facturación y **no** publica aplicaciones. Cada etapa del §15 necesita su propia autorización.

**Autor:** Claude Code (arquitectura e integración, A-86). Las afirmaciones técnicas sobre plataformas se apoyan en documentación oficial consultada el 29-11-2026 (§21). Las hipótesis de dominio (contenido de las boletas, comportamiento real del GPS en ruta) están marcadas **POR VALIDAR** y, si requieren investigación de fondo, van a Deep Research mediante GPT (AGENTS.md §1.6).

---

## 0. Resumen en lenguaje simple

1. **Recomendación: Capacitor.** Envuelve la app React que ya existe en una app Android real, con acceso a cámara, GPS, archivos y notificaciones mediante complementos. Se puede reutilizar una gran parte del código: el motor, la lógica A-89, los contratos de Codex, las pruebas y la mayor parte de las pantallas (**ESTIMACIÓN**, no medida; se comprueba en A1). React Native obligaría a reescribir todas las pantallas (unas 6.400 líneas de componentes y 1.900 de CSS) sin una ganancia que este producto necesite.
2. **La misma base sirve para iOS y web.** Capacitor genera Android, iOS y la web desde un solo proyecto. iOS queda abierto para más adelante; requiere un Mac (o un equipo macOS en la nube) y la cuenta de Apple de US$99 al año, que **no** se piden ahora.
3. **Primer candidato PRIVADO: la herramienta de medición de #57** (vehículo, viajes, recargas, presupuesto A-89, historial y respaldo). Ya funciona sin conexión, guarda todo en el teléfono y fue probada en un Android real. Es la que más gana con una app nativa (GPS en viaje, cámara, respaldos en archivos). **Ese primer APK no es el MVP comercial**: el producto comercial requiere además el cotizador A-89, las cotizaciones, el catálogo asistido y la automatización parcial de combustible, ruta y TAG (A7 y A7b). Es una decisión tuya (D-AND-1).
4. **Funciona sin conexión por diseño.** Los archivos de la app van dentro del APK; los datos se quedan en el teléfono. La nube (Supabase) se vuelve opcional para respaldo y varios dispositivos, más adelante y con tu autorización.
5. **APK de prueba gratis:** se puede generar sin pagar nada y repartir a un grupo pequeño. Desde 2027 Google exigirá que el desarrollador esté verificado para instalar APK fuera de Play en teléfonos certificados; existe una **cuenta gratuita de distribución limitada** (hasta 50 dispositivos) que cubre este caso (§11).
6. **Nada de esto cuesta dinero en las etapas A1 a A7.** Requieren solo herramientas gratuitas y los planes gratuitos actuales. Los costos aparecen solo si decides publicar en Play (US$25, pago único), iOS (US$99 al año) o servicios pagados, que este plan evita.

---

## 1. Punto de partida (inventario al 29-11-2026)

| Pieza | Dónde | Tamaño aprox. | Depende del navegador |
|---|---|---|---|
| Motor de costos | `src/engine/` | 390 líneas | No (puro) |
| Contratos compartidos (ruta, vehículo, cotización, snapshot v3, procedencia, enlace a Maps) | `src/shared/` | 1.580 líneas | No |
| Contrato de campo de Codex (huellas, paquetes, intervalos) | `src/shared/campo/` (rama de #57) | 730 líneas | No |
| Lógica de la herramienta de medición: modelo, cálculos, presupuesto A-89, repositorio con inmutabilidad, sellos, exportación CSV, respaldo | `src/medicion/*.ts` (rama de #57) | 2.460 líneas | Solo `almacen.ts` (IndexedDB) y `foto.ts` (canvas) |
| Motor A-89 experimental de Codex: modalidades, estados por partida, snapshot v4, adaptador real | PR #65 (`codex/a89-motor-experimental`, `3dfd932`), flag `VITE_FF_MODALIDADES_A89` apagada | 3.100 líneas añadidas | No (cálculo); sus pantallas sí |
| Pantallas de la herramienta de medición | `src/medicion/**/*.tsx` + CSS | 3.090 + 930 líneas | Sí (React DOM) |
| App comercial (cotizador): pantallas, almacenamiento local, cuentas | `src/web/` | 7.080 líneas + 1.000 de CSS | Sí |
| Worker de Cloudflare (`/api/route`, contador en Durable Object) | `src/server/` | 1.270 líneas | No aplica (servidor) |
| Worker privado de medición | `src/medicion-worker/` (rama de #57) | 110 líneas | No aplica |
| Base Supabase con RLS | `supabase/migrations/` | 7 migraciones | No aplica |

La arquitectura existente ya separa el núcleo puro de la interfaz y del almacenamiento (`Almacen`, `QuoteRepository`, `KeyValueStore`), con adaptadores en memoria para las pruebas. **Esa separación es lo que hace barata la migración.**

---

## 2. Alternativas evaluadas

Criterios, en orden de peso: reutilización del código y de las pruebas existentes; acceso a cámara, GPS en segundo plano, archivos y notificaciones; funcionamiento sin conexión; costo $0; camino a iOS y web; mantenimiento por un equipo de agentes con revisión independiente; riesgo de dependencia de un proveedor.

| Opción | Qué es | Reutilización | Nativo (cámara, GPS en viaje, archivos) | iOS / web | Costo | Veredicto |
|---|---|---|---|---|---|---|
| **Capacitor 8** (Ionic, MIT) | La app web corre en un WebView dentro de una app nativa; complementos para las funciones del teléfono | **Muy alta:** motor, lógica, pantallas React, CSS, pruebas Vitest y e2e | Sí, con complementos oficiales y comunitarios; se puede escribir uno propio en Kotlin | iOS y web desde el mismo código | $0 | **Recomendada** |
| React Native + Expo | Interfaz con componentes nativos, lógica en JS/TS | Alta en lógica; **nula en pantallas y CSS** (no hay DOM) | Muy bueno (`expo-location` con tareas en segundo plano, cámara) | iOS sí; web con `react-native-web`, con diferencias | $0 con compilación local; EAS en la nube tiene cupo gratuito limitado | Descartada para el MVP: reescribe unas 8.000 líneas de interfaz y sus pruebas e2e |
| PWA instalable / TWA (Bubblewrap) | La web actual instalada desde Chrome, o envuelta para Play | Total | **No** hay GPS en segundo plano ni servicio en primer plano; cámara solo por el navegador | Sí | $0 | Insuficiente para viajes con GPS; útil como respaldo |
| Flutter | Interfaz y lógica en Dart | **Nula** (motor y contratos se reescriben en Dart y se pierden los casos dorados) | Muy bueno | Sí | $0 | Descartada |
| Kotlin nativo / Kotlin Multiplatform | App nativa; KMP comparte lógica en Kotlin | Nula para TS | Excelente | KMP: iOS sí, web inmaduro | $0 | Descartada: duplica el motor en otro lenguaje |
| Tauri 2 (móvil) | WebView con núcleo en Rust | Alta | Ecosistema móvil aún pequeño | Sí | $0 | Descartada por madurez de complementos |

**Por qué Capacitor y no React Native, en concreto:**
- La herramienta de medición pasó por una ronda de usabilidad con pruebas en un teléfono real (A-92). Con Capacitor esas pantallas se conservan; con React Native se rehacen y hay que repetir la validación.
- Las pruebas de aceptación de Codex (`tests/medicion-*.test.ts`, #60) y los e2e con Playwright siguen funcionando contra el mismo código web.
- Lo que React Native hace mejor (animaciones nativas, listas muy largas) no es crítico aquí. Lo que sí es crítico (GPS con la pantalla apagada) Capacitor lo resuelve con un servicio en primer plano (§8).
- Si algún día una pantalla concreta necesitara rendimiento nativo, Capacitor permite escribir esa parte en Kotlin sin abandonar el resto.

---

## 3. Arquitectura recomendada

```text
┌──────────────────────────── App Android (Capacitor) ────────────────────────────┐
│  WebView (https://localhost, archivos dentro del APK, sin servidor remoto)       │
│  ┌──────────────────────────── Interfaz React ────────────────────────────────┐ │
│  │  Pantallas de medición (A-92) · después: cotizador · componentes comunes   │ │
│  └───────────────────────────────┬────────────────────────────────────────────┘ │
│  ┌───────────────── Núcleo puro (sin red, sin DOM, sin plataforma) ───────────┐ │
│  │  src/engine · src/shared · src/shared/campo · lógica de src/medicion       │ │
│  └───────────────────────────────┬────────────────────────────────────────────┘ │
│  ┌──────────────── Puertos (interfaces TypeScript) ───────────────────────────┐ │
│  │ Almacen · Archivos/Respaldo · Camara · LectorTexto · Ubicacion/Viaje       │ │
│  │ Navegacion externa · Sesion/Auth · Red/Sincronizacion · Permisos           │ │
│  └───────┬───────────────────────────────────────────────┬────────────────────┘ │
│   Adaptadores web (navegador, pruebas)          Adaptadores Capacitor (Android/iOS)│
│   IndexedDB, <input type=file>, canvas,         SQLite, Filesystem/Share, Camera,  │
│   navigator.geolocation, window.open            ML Kit, servicio de ubicación,     │
│                                                 AppLauncher, almacenamiento seguro │
└───────────────────────────────────────────────────────────────────────────────────┘
          │ (opcional, etapa A6, con autorización)         │ (opcional, cotizador)
          ▼                                                 ▼
   Supabase (Auth + Postgres con RLS)               Cloudflare Worker /api/route
   respaldo y varios dispositivos                   (contador de presupuesto)
```

**Reglas de diseño:**
1. **El núcleo no sabe en qué plataforma corre.** Nada de `@capacitor/*` dentro de `src/engine`, `src/shared` ni de la lógica de `src/medicion`. Se agrega una prueba de aislamiento como la que ya existe para la medición (`tests/medicion-aislamiento.test.ts`).
2. **Una interfaz, dos adaptadores.** Cada función del teléfono se usa a través de un puerto con adaptador web y adaptador nativo, elegido al arrancar con `Capacitor.isNativePlatform()`. Así la web sigue funcionando (y probándose) y iOS reutiliza los mismos puertos.
3. **Primero sin conexión.** La app no necesita red para ninguna función del MVP. La red solo sirve para sincronizar y, en el cotizador, para rutas.
4. **Un repositorio, una compilación web.** Se agrega la carpeta `android/` que genera Capacitor y un `capacitor.config.ts`. La app web compilada por Vite (`dist-medicion/` hoy) es lo que se copia al APK. No se crea un segundo repositorio.
5. **Las flags siguen apagadas por defecto.** El APK de pruebas se compila con la flag de medición encendida **solo** en esa compilación, igual que hoy el Worker privado.

---

## 4. Componentes reutilizables

| Componente | Reutilización | Cambio necesario |
|---|---|---|
| Motor de costos (`src/engine`) y casos dorados 64/64 | 100 % | Ninguno |
| Contratos y snapshot v3 (`src/shared`) | 100 % | Ninguno |
| Motor A-89 de #65 (snapshot v4, 23 escenarios con 184 cifras y 115 estados, históricos H1–H3, dos convenciones de redondeo) | 100 % | Ninguno; se fija como referencia la versión `3dfd932` antes de A1 (§19.1) |
| Contrato de campo de Codex (`src/shared/campo`) y paquete para la CLI de #55 | 100 % | Ninguno |
| Lógica de medición A-89 (cálculos, presupuesto, repositorio inmutable, sellos, CSV) | ~100 % | Ninguno; el repositorio ya recibe un `Almacen` |
| `Almacen` (IndexedDB) | Interfaz 100 % | Adaptador SQLite nativo en la etapa A3 (opcional en A1) |
| `foto.ts` (recodificación que borra EXIF y GPS) | 100 % | Recibe la foto desde `@capacitor/camera` en vez de `<input type=file>` |
| Respaldo e importación JSON, exportación CSV | Lógica 100 % | Guardar y compartir con `Filesystem` + `Share` en vez de descarga del navegador |
| Pantallas de medición (A-92) y CSS | ~90 % | Márgenes de sistema (*edge-to-edge* de Android 15+), botón Atrás de Android, quitar el registro del service worker en nativo |
| Service worker de medición | No se usa en nativo | Los archivos ya vienen en el APK; se conserva para la web |
| Pantallas del cotizador (`src/web`) | ~85 % | Etapa 6; PDF y WhatsApp con complementos nativos |
| Cuentas Supabase (`src/web/cloud`) | ~80 % | Almacenamiento de sesión seguro e inicio con Google nativo (§6) |
| Enlace a Google Maps (`src/shared/mapsUrl.ts`) | 100 % | Se abre con `AppLauncher` |
| Worker `/api/route` y contador | 100 % | CORS para el origen de la app (§6) |
| Pruebas Vitest y e2e Playwright | ~100 % | Se agregan pruebas en emulador o teléfono para lo nativo |

**Estimación:** se podría reutilizar la mayor parte del código existente (orden de magnitud: 90 %). Lo nuevo son adaptadores (unas pocas centenas de líneas por función nativa) y la configuración Android. **ESTIMACIÓN**, sin medición de esfuerzo real; no es un hecho probado. Además, el presupuesto de la herramienta de medición **no equivale** al motor comercial de #65: la evidencia del motor real empaquetado en el APK se obtiene aparte (§20.1).

---

## 5. Almacenamiento local, funcionamiento sin conexión y respaldos

### 5.1 Dónde se guardan los datos

| Opción | Ventajas | Límites | Uso propuesto |
|---|---|---|---|
| IndexedDB en el WebView (lo actual) | Cero cambios; el código y las pruebas ya existen | En Android vive en la carpeta privada de la app y solo se borra al desinstalar o con «Borrar datos». En iOS, WebKit puede expulsarlo con poco espacio | Etapas 1 y 2 |
| SQLite nativo (`@capacitor-community/sqlite`, MIT) | Durable en Android e iOS, transacciones reales, consultas, cifrado opcional | Dependencia nueva; requiere adaptador y migraciones locales del esquema | Desde la etapa A3, detrás del mismo `Almacen` |
| `@capacitor/preferences` | Simple | Solo pares clave-valor pequeños | Ajustes |
| `@capacitor/filesystem` | Archivos grandes fuera de la base | — | Fotos y respaldos |

**Fotos:** hoy se guardan como `Blob` en IndexedDB. En nativo conviene guardarlas como archivos en la carpeta privada de la app y conservar en la base solo la ruta y la huella. La recodificación que elimina EXIF y GPS se mantiene (D-3).

### 5.2 Sin conexión

- Todo el MVP funciona en modo avión: los archivos están en el APK y los datos en el teléfono.
- Cuando exista sincronización (etapa A6), se usa una **bandeja de salida**: cada registro nuevo queda marcado como pendiente y se envía cuando hay red, con identificadores UUID generados en el teléfono y reintentos idempotentes.
- Los registros sellados de la medición son **de solo agregar** (no se editan, se corrigen con un registro nuevo). Eso simplifica mucho la sincronización: no hay conflictos de edición, solo uniones.

### 5.3 Respaldos (tres capas)

1. **Respaldo manual que ya existe** (JSON con huella, importación atómica): en nativo se guarda en Descargas o se comparte con la hoja de Android (Drive, WhatsApp, correo). Disponible desde la etapa A2 (en A1 funciona como en la web).
2. **Copia de seguridad de Android** (*Auto Backup* en la nube y transferencia entre dispositivos, D2D): se configura con `dataExtractionRules`. **Por defecto se excluyen** de ambas la base con datos sensibles, las fotos, los tokens y las trazas GPS (§19.2, §20.3). Lo que entre se decide explícitamente y se prueba en otro equipo. No reemplaza al respaldo manual.
   - **Regla:** el respaldo manual debe poder **recuperarse sin el Keystore del teléfono original** (las claves del Keystore no viajan). Si se cifra, se cifra con una clave derivada de una contraseña del usuario, no con una clave del Keystore.
   - **IndexedDB nunca es la única copia** de datos reales: antes de A3 solo se usan datos ficticios o datos con respaldo manual verificado.
3. **Nube propia (Supabase)**, opcional y con cuenta: etapa A6, requiere autorizar migraciones y staging. Las fotos **no** suben por defecto.

**Aviso para el usuario:** desinstalar la app borra los datos que no estén respaldados. La app debe recordar el último respaldo, como ya lo hace la pantalla Respaldo.

---

## 6. Compatibilidad con Supabase y Cloudflare

### 6.1 Supabase

- `@supabase/supabase-js` funciona igual dentro del WebView. RLS, migraciones y numeración atómica no cambian.
- **Sesión:** en el navegador se guarda en `localStorage`. En nativo se recomienda un adaptador de almacenamiento propio sobre almacenamiento seguro (Keystore de Android) para que el *refresh token* no quede en texto plano.
- **Inicio con Google en Android**, dos caminos gratuitos:
  - **Nativo** (recomendado): Credential Manager de Android entrega un *ID token* de Google y la app llama a `supabase.auth.signInWithIdToken`. Requiere un cliente OAuth tipo Android con la huella SHA-1 de la llave de firma, además del cliente web que ya está pendiente (A-53).
  - **Navegador del sistema con PKCE** y regreso a la app por enlace profundo. Más simple de configurar; la experiencia es menos fluida.
- Crear esos clientes OAuth es una acción tuya en tu Google Cloud. No genera cargos, pero cae bajo «crear o conectar servicios» y queda para la etapa A6.
- **No** se pone ninguna clave secreta en el APK: un APK se puede descompilar. Solo la clave publicable, igual que en la web.

### 6.2 Cloudflare

- El Worker `/api/route` y su contador siguen igual. La app nativa llama desde el origen `https://localhost` (esquema por defecto de Capacitor en Android), así que el Worker necesita **CORS** para ese origen. El origen se puede falsificar fuera de la app: el control de consumo sigue siendo el contador por cliente y origen de red, que ya existe.
- El **Worker privado de medición** (`medicion-privada`): debe quedar **protegido antes de cualquier distribución** del APK, y se conserva su origen hasta que los datos del navegador se hayan exportado y restaurado en la app (los almacenamientos del navegador y del APK son distintos). Es una decisión tuya (D-AND-6), no se hace ahora.
- Google Routes real sigue **bloqueado**. La app no lo necesita para el MVP.

---

## 7. Cámara y reconocimiento de odómetro y boletas

### 7.1 Cámara

- `@capacitor/camera` (oficial, MIT) abre la cámara o la galería. En Android moderno el selector de fotos no requiere permiso de almacenamiento.
- La foto pasa por la recodificación existente (`foto.ts`), que elimina EXIF, GPS y modelo del equipo.

### 7.2 Reconocimiento de texto en el teléfono (sin nube)

- **Google ML Kit Text Recognition v2**: corre en el teléfono, sin red y sin costo. El modelo latino puede ir dentro del APK (unos MB más) o descargarse con Play Services.
- Complementos para Capacitor: existen opciones comunitarias (por ejemplo, `@pantrist/capacitor-plugin-ml-kit-text-recognition`) y de Capawesome. **POR VALIDAR** licencia (algunos paquetes de Capawesome son solo para patrocinadores), mantenimiento y compatibilidad con Capacitor 8. Si ninguno sirve, un complemento propio en Kotlin que envuelva ML Kit es pequeño.
- OCR en la nube (Google Vision, AWS, etc.): **descartado** por costo, privacidad y dependencia de red.

### 7.3 Odómetro y TRIP

- Los tableros con dígitos de segmentos o LCD se leen con errores frecuentes. Por eso el número leído **solo se propone**: el usuario siempre confirma o corrige antes de guardar.
- Procedencia: se propone una marca nueva, «leído de foto, confirmado por el usuario», distinta de «escrito a mano». Cambia el contrato de procedencia y los paquetes de Codex: **requiere decisión** (D-AND-5) y coordinación con Codex.
- Ayudas simples antes del OCR: recorte guiado sobre el número, filtro por cantidad de dígitos y comparación con la lectura anterior (no puede bajar).

### 7.4 Boletas de combustible

- **Hipótesis POR VALIDAR:** las boletas electrónicas chilenas traen un código de barras PDF417 (timbre electrónico) que contiene, entre otros, RUT del emisor, folio, fecha y monto total. ML Kit Barcode Scanning (gratis, en el teléfono) lee PDF417. Si se confirma, el monto y la fecha se leerían sin OCR y con mucha mayor fiabilidad.
- Los **litros y el precio por litro** probablemente no vienen en el timbre: se leerían por OCR del cuerpo de la boleta o se escribirían a mano.
- Confirmar qué trae el timbre, si aplica a boletas de estaciones de servicio y qué restricciones de privacidad tiene el RUT es **investigación de dominio**: corresponde a un encargo de Deep Research mediante GPT antes de implementar.
- Las fotos y los datos de boletas no salen del teléfono por defecto.

---

## 8. GPS durante viajes y en segundo plano

### 8.1 Modelo recomendado: «viaje activo» con servicio en primer plano

- El usuario toca «Iniciar viaje». La app arranca un **servicio en primer plano de tipo `location`** con una notificación fija («Viaje en curso · 12,4 km»). El GPS sigue registrando con la pantalla apagada o con otra app abierta (Maps, Waze). Al tocar «Terminar viaje» se detiene.
- Como el servicio se inicia mientras la app está visible, basta el permiso de ubicación **«mientras se usa la app»**. **No** se pide `ACCESS_BACKGROUND_LOCATION` («permitir siempre»), que en Play exige una declaración especial y un video, y que asusta al usuario.
- El servicio se inicia **solo con una actividad visible** y la captura se guarda en **persistencia nativa** (archivo o SQLite del lado nativo), independiente del WebView: si Android cierra el WebView, el viaje no se pierde.
- Interrupción visible (si el sistema detiene la captura, la notificación y la app lo dicen), salida manual siempre disponible, **cero captura fuera del viaje** y detención real al terminar.
- Pruebas obligatorias: batería, pérdida de señal, cierre de la app, caída del proceso, revocación y ubicación aproximada. **No se garantiza GPS continuo**: se mide y se informa.
- Los requisitos de Play para ubicación se comprueban antes de cualquier publicación.
- Permisos en el manifiesto: `ACCESS_FINE_LOCATION`, `ACCESS_COARSE_LOCATION`, `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_LOCATION` (obligatorio desde Android 14) y `POST_NOTIFICATIONS` (Android 13+).

### 8.2 Complemento

| Opción | Licencia y costo | Comentario |
|---|---|---|
| `@capacitor-community/background-geolocation` | MIT, gratis | Usa servicio en primer plano. **POR VALIDAR** compatibilidad con Capacitor 8 y mantenimiento |
| Complemento propio en Kotlin (FusedLocationProvider + servicio) | Gratis | Control total, más trabajo; es la salida si el comunitario falla |
| Transistorsoft | **De pago** para compilaciones de lanzamiento en Android | Descartado (sin servicios de pago) |
| Capawesome Background Geolocation | Patrocinio | Descartado salvo autorización |
| `@capacitor/geolocation` (oficial) | MIT | Solo con la app visible; sirve para «ubicación actual», no para viajes |

### 8.3 Qué hace la app con el GPS

- Calcula **km recorridos por GPS** (suma de tramos con filtro de precisión y de saltos) y tiempos en movimiento y detenido.
- **No reemplaza al odómetro:** es otra fuente con su propia clase de procedencia («medido por GPS»). La comparación GPS frente a odómetro es justamente un dato útil para la validación 0B. Es la «Fase 4 · GPS opcional» de la [hoja de ruta](08-hoja-de-ruta.md), adelantada si lo autorizas.
- **Privacidad:** la traza queda en el teléfono. Por defecto se guarda solo el resumen (km, minutos, inicio y fin redondeados) y la traza completa se descarta al cerrar el viaje, salvo que el usuario elija conservarla. Nada se exporta con coordenadas sin aviso.
- **Batería y fabricantes:** algunas marcas (Xiaomi, Huawei, Samsung con ahorro agresivo) cierran servicios en segundo plano. Hay que probar en teléfonos reales y guiar al usuario para excluir la app del ahorro de batería. **RIESGO** principal de esta función.

---

## 9. Integración con Google Maps y Waze

Sin SDK, sin clave y sin costo, coherente con A-35 (sin mapa integrado):

| Destino | Cómo se abre | Notas |
|---|---|---|
| Google Maps, ruta con paradas | URL universal `https://www.google.com/maps/dir/?api=1&origin=…&destination=…&waypoints=…` (ya existe en `src/shared/mapsUrl.ts`) | Android la abre en la app de Maps si está instalada |
| Google Maps, navegación directa | `google.navigation:q=<destino>` | Solo Android; empieza a guiar de inmediato |
| Waze | `https://waze.com/ul?q=<dirección>&navigate=yes` o `?ll=<lat>,<lng>&navigate=yes` | **Waze no acepta paradas intermedias**: se navega a la próxima parada |

- Se abren con `@capacitor/app-launcher`. En Android 11+ hay que declarar en el manifiesto (`<queries>`) qué apps se consultan para saber si están instaladas.
- Combinado con el §8: el usuario inicia el viaje en la app, salta a Maps o Waze para navegar, y el GPS de la app sigue midiendo en segundo plano.
- La ruta que muestre Maps o Waze puede diferir de la usada en el cálculo (el aviso actual se mantiene).
- **Navegación externa y plan de viaje son cosas distintas.** Abrir Maps o Waze no entrega datos a la app: los km reales los mide el GPS propio (§8). No se registra telemetría de los enlaces.
- **Ruta prevista (km, tiempo, con o sin peajes):** requiere una fuente de rutas. Google Routes y Navigation Connect (*Preview*) siguen **bloqueados** por facturación. Las alternativas sin facturación (por ejemplo, motores sobre OpenStreetMap) tienen límites de licencia, atribución y uso que deben evaluarse antes ([12](12-alternativas-mapas.md)). **No se promete cálculo automático de ruta** sin una fuente aprobada; mientras tanto, km y minutos manuales como hoy.

---

## 10. Seguridad, autenticación y permisos

### 10.1 Permisos, pedidos solo cuando se necesitan

| Permiso | Cuándo se pide | Si se niega |
|---|---|---|
| Cámara | Al tocar «Fotografiar tablero/boleta» | Se escribe a mano |
| Ubicación precisa (mientras se usa) | Al tocar «Iniciar viaje con GPS» | Viaje sin GPS (como hoy, con odómetro) |
| Notificaciones | Al iniciar el primer viaje con GPS | El servicio funciona igual; Android oculta la notificación |
| Almacenamiento | **No se pide**: Filesystem y Share usan carpetas propias y el selector del sistema | — |
| Internet | Declarado; no se usa en el MVP salvo la sincronización futura | — |

Cada pedido va precedido de una pantalla corta que explica para qué, en lenguaje simple (criterio A-92).

### 10.2 Seguridad de la app

- **Sin secretos en el APK** (se puede descompilar). Solo claves publicables y RLS.
- **Llave de firma:** la crea y guarda el propietario, con copia de seguridad cifrada fuera del repositorio. Si se pierde, no se pueden publicar actualizaciones de la misma app. Nunca va al repositorio público ni a un chat.
- Compilación de lanzamiento con depuración del WebView apagada, tráfico sin cifrar prohibido (`usesCleartextTraffic=false`) y CSP como la actual (`connect-src` limitado).
- Sesión en almacenamiento seguro (Keystore). Bloqueo con huella o PIN del teléfono: opcional en una etapa posterior.
- Datos en reposo: Android cifra el almacenamiento del dispositivo, pero los datos sensibles (medición privada, trazas, boletas) llevan **cifrado explícito** de la app (SQLCipher o cifrado por campo con clave en Keystore). Esas claves no viajan en las copias automáticas, por eso esos datos se excluyen de Auto Backup/D2D y se recuperan con el respaldo portable del §5.3.
- Enlaces profundos: un esquema propio (`app.<nombre>://`) no requiere dominio. Los *App Links* verificados requieren publicar `assetlinks.json` en un dominio propio, que aún no existe (#13).

### 10.3 Autenticación

- El MVP **no necesita cuenta**: todo es local, como la herramienta actual.
- Las cuentas llegan en la etapa A6, con Google nativo (§6.1) y la misma base Supabase.

---

## 11. Generación de APK para pruebas privadas gratuitas

### 11.1 Cómo se compila

- Con el SDK de Android (gratis) y Gradle: `npx cap sync android` y luego `./gradlew assembleRelease` (o `assembleDebug` para la primera prueba). Se puede hacer en tu PC con Android Studio o en un entorno de agente con el SDK instalado (**POR VALIDAR** que la red del entorno permita descargar el SDK y las dependencias de Gradle).
- Un APK firmado con **tu** llave es lo que se reparte. Un APK *debug* sirve para la primera prueba tuya.

### 11.2 Cómo se reparte, sin costo

| Vía | Costo | Ventajas | Cuidados |
|---|---|---|---|
| **Enlace privado** (Drive u otro) a testers conocidos, instalando «de fuentes desconocidas» | $0 | Inmediato, sin cuentas nuevas | Ver §11.3 desde 2027 |
| GitHub Actions en este repositorio | $0 (repositorio público) | Compilación reproducible | **El repositorio es público:** los artefactos los puede descargar cualquier usuario de GitHub con sesión. La llave iría como secreto del repositorio. No se recomienda para APK privados |
| Firebase App Distribution | $0 | Invitaciones por correo, avisos de versión | Es un servicio nuevo: requiere tu autorización y tu cuenta |
| Google Play, prueba interna | **US$25** pago único | Instalación desde Play, actualizaciones automáticas | No es gratis. Para pasar a producción, las cuentas personales nuevas exigen una prueba cerrada con **12 testers durante 14 días seguidos** |

### 11.3 Verificación de desarrolladores de Android (cambio de 2026-2027)

Según la documentación oficial de Google (§21), consultada el 29-11-2026:
- Desde el 30-09-2026, los teléfonos Android certificados en Brasil, Indonesia, Singapur y Tailandia solo instalan apps de desarrolladores verificados. **El despliegue global comienza en enero de 2027** y se extiende gradualmente a todos los países y a todas las fuentes de instalación durante varios meses. Chile no tiene una fecha propia publicada: queda en la expansión global.
- Existe una **cuenta de distribución limitada, gratuita y sin documento de identidad**, para estudiantes y aficionados, que permite repartir apps a **hasta 50 dispositivos autorizados** (la guía antigua decía 20; el anuncio del 19-11-2026 lo amplió). La cuenta completa cuesta **US$25**.
- La instalación por **ADB** (cable y modo desarrollador) sigue funcionando sin verificación, y existe un «flujo avanzado» para usuarios expertos que aceptan el riesgo (con una espera única de un día).

**Consecuencia:** para pruebas privadas en 2026 basta un enlace privado. Antes de que la verificación llegue a Chile en 2027, conviene registrar la **cuenta gratuita de distribución limitada** a tu nombre (D-AND-4). Crearla es «crear una cuenta» y requiere tu autorización.

---

## 12. Compatibilidad futura con iOS y web

- **Web:** la misma compilación de Vite sigue sirviendo la web. Los adaptadores web de cada puerto mantienen todo funcionando en el navegador y en las pruebas e2e actuales.
- **iOS:** Capacitor genera el proyecto `ios/` con los mismos complementos (cámara, Filesystem, SQLite, AppLauncher; ML Kit también existe para iOS). Diferencias a prever:
  - GPS en segundo plano en iOS usa el modo *background location* con reglas propias de la App Store;
  - WebKit puede expulsar IndexedDB: por eso SQLite desde la etapa A3;
  - compilar exige macOS (un Mac o los equipos macOS de GitHub Actions, gratuitos en repositorios públicos) y probar en TestFlight exige la cuenta de Apple (**US$99 al año**). Nada de eso se pide ahora.
- Regla para no cerrar puertas: ninguna función se implementa solo en Kotlin si existe un camino equivalente para iOS. Cada complemento elegido debe soportar Android **e** iOS.

---

## 13. Riesgos

| Riesgo | Probabilidad | Impacto | Mitigación |
|---|---|---|---|
| Fabricantes que cierran el servicio de GPS en segundo plano | Alta | Alto (viajes con km incompletos) | Servicio en primer plano, guía de exclusión de ahorro de batería, pruebas en 2-3 marcas, odómetro siempre como respaldo |
| Complementos comunitarios sin mantenimiento o incompatibles con Capacitor 8 | Media | Medio | Elegir solo complementos con soporte Android e iOS; complemento propio en Kotlin como salida; fijar versiones exactas |
| OCR de tableros poco fiable | Alta | Bajo (siempre se confirma) | Solo propone; recorte guiado; validación contra la lectura anterior |
| Pérdida de datos al desinstalar o cambiar de teléfono | Media | Alto | Respaldo manual visible, Auto Backup, recordatorio de respaldo; nube en la etapa A6 |
| Pérdida de la llave de firma | Baja | Alto (no se puede actualizar la app) | La custodia el propietario, con copia cifrada en dos lugares |
| Verificación de desarrolladores en 2027 bloquea la instalación de APK | Alta (es un cambio anunciado) | Medio | Cuenta gratuita de distribución limitada antes de 2027; ADB para pruebas propias |
| APK filtrado por publicarlo en un lugar público (artefactos de GitHub) | Media | Medio | No usar artefactos del repositorio público para APK privados |
| Divergencia entre la web y Android | Media | Medio | Puertos con adaptadores; la misma suite de pruebas para ambos; prueba de aislamiento del núcleo |
| Contradicción con A-49 (paridad teléfono y PC) | Segura | Bajo | La directiva A-95 suspende funciones web nuevas; A-49 se mantiene para lo existente. Confirmar (D-AND-7) |
| Políticas de Play para ubicación si algún día se publica | Media | Medio | No pedir ubicación «siempre»; servicio en primer plano iniciado por el usuario |
| Privacidad de trazas GPS y boletas (RUT) | Media | Alto | Datos solo en el teléfono, resumen por defecto, fotos nunca exportadas; aviso de privacidad (#17) antes de cualquier distribución amplia |

---

## 14. Dependencias (ninguna instalada)

| Dependencia | Etapa (§15) | Licencia | Costo | Para qué |
|---|---|---|---|---|
| `@capacitor/core`, `@capacitor/cli`, `@capacitor/android` (8.x) | 1 | MIT | $0 | Base de la app |
| Android SDK, Gradle, JDK 21 | 1 | Gratis (Google / Apache) | $0 | Compilar el APK |
| `@capacitor/app` | 1 | MIT | $0 | Botón Atrás, ciclo de vida |
| `@capacitor/filesystem`, `@capacitor/share` | 2 | MIT | $0 | Respaldos y CSV |
| `@capacitor/app-launcher` | 2 | MIT | $0 | Abrir Maps y Waze |
| `@capacitor/camera` | 4 | MIT | $0 | Fotos |
| ML Kit Text Recognition v2 y Barcode Scanning (con su complemento) | 4 | Términos de ML Kit (gratis) | $0 | OCR y PDF417 en el teléfono |
| `@capacitor-community/background-geolocation` o complemento propio | 5 | MIT | $0 | GPS en viaje |
| `@capacitor/local-notifications` (si hace falta) | 5 | MIT | $0 | Avisos |
| `@capacitor-community/sqlite` | 3 | MIT | $0 | Base local durable |
| Almacenamiento seguro (complemento de Keystore) | 6 | Por elegir (MIT) | $0 | Sesión |
| Credential Manager (inicio con Google) | 6 | Gratis | $0 | Cuentas |

Cada dependencia se justifica en su etapa (AGENTS.md §6.3), con versión exacta fijada.

---

## 15. Plan de migración por etapas (cada una con puerta de aprobación)

Ninguna etapa se desbloquea sola. Las etapas A1 a A5 no tocan Supabase, Cloudflare ni la app comercial.

| Etapa | Qué entrega | Aceptación | Autorización necesaria | Costo |
|---|---|---|---|---|
| **A0 · Decisiones** | Respuestas a D-AND-1 a D-AND-7 (§16); condiciones de Codex (§19); auditoría de GPT de este documento | Decisiones registradas en #43 y docs/07; referencia del motor fijada en #65 `3dfd932`; matriz de pruebas y seguridad de Codex conciliada | Tuya | $0 |
| **A1 · Esqueleto Android** | Capacitor 8 en el repositorio, carpeta `android/`, la herramienta de medición **tal cual** dentro del APK, botón Atrás y márgenes de sistema. APK *debug* para ti, **solo con datos ficticios** hasta probar la recuperación | Criterios de §20.1b; compilación *debug* reproducible; abre en modo avión; alta, viaje, recarga, historial y respaldo funcionan igual que en la web; pruebas existentes en verde; prueba de aislamiento del núcleo y [matriz A1 revisada](https://github.com/ratatecuala/calculadora-de-costos-log/pull/66#issuecomment-7267220023) en AVD API 33–36, perfil limitado y S24 FE | Instalar dependencias y crear la carpeta `android/` | $0 |
| **A2 · Plataforma y respaldos** | Puertos con adaptadores web y nativo; respaldo portable y CSV con Filesystem/Share; abrir Maps y Waze; APK firmado con tu llave (**candidato privado**: firmarlo no autoriza compartirlo) | Respaldo exportado e importado entre dos teléfonos sin el Keystore original; hash y certificado comprobados; Waze y Maps abren con el destino | Crear la llave de firma (la creas tú) | $0 |
| **A3 · Base local durable** | Adaptador SQLite para `Almacen`, migración desde IndexedDB con transacción y reversión, fotos como archivos, exclusiones de Auto Backup/D2D, cifrado explícito de lo sensible | Los datos sobreviven a la actualización del APK; migración probada (seis colecciones, sellos, respaldos v1/v2); exclusiones probadas en otro equipo. **Antes de migrar datos reales:** puente de anónimos, diferidos e idempotencia resueltos | Tuya | $0 |
| **A4 · Cámara y lectura** | Cámara nativa; OCR del odómetro que propone el número; lectura del PDF417 de boletas si Deep Research lo confirma | El número propuesto nunca se guarda sin confirmación; procedencia nueva acordada con Codex | Tuya + encargo de Deep Research (boletas) + cambio de contrato de procedencia (D-AND-5) | $0 |
| **A5 · GPS en viaje** | Servicio en primer plano, km por GPS junto al odómetro, resumen privado | Viaje de prueba con pantalla apagada y Waze abierto en 2-3 marcas; diferencia GPS/odómetro registrada | Tuya (adelanta la Fase 4 de la hoja de ruta) | $0 |
| **A6 · Cuentas y sincronización** | Inicio con Google nativo, sesión segura, bandeja de salida hacia Supabase | Pruebas de RLS con la app; sin datos de un usuario en otro | Clientes OAuth (tuyos), migraciones y staging (A-59 o nueva) | $0 en planes gratuitos |
| **A7 · Cotizador en la app** | Pantallas del cotizador, PDF y WhatsApp nativos, `/api/route` con CORS | Flujo completo del cotizador en el teléfono | Tuya; Google Routes real sigue aparte | $0 |
| **A7b · Datos de costo asistidos** | Catálogo C-1 de vehículos; precio de referencia de combustible CNE (es referencia, **no** el pago efectivo); TAG con catálogo tarifario MOP geográfico y temporal: cruces dirigidos (no geocercas genéricas), dirección, categoría, enlaces, horario y feriados; reconciliación posterior con la cartola | Falsos positivos y negativos medidos; cada dato con su procedencia; nada promovido a «cobro comprobado» sin cartola | Tuya; permiso comercial de cada API confirmado; token solo en el servidor; **sin scraping ni credenciales del usuario** | $0 si las fuentes lo permiten |
| **A8 · Distribución ampliada / iOS** | Cuenta de distribución limitada o Play; proyecto iOS | Según el canal elegido | Tuya; Play US$25, Apple US$99/año. Antes de publicar: diseño UX comercial aprobado, sección de seguridad de datos de Play (*Data Safety*), eliminación de cuenta si hay cuentas, permisos y aviso de privacidad (#17) | Según canal |

**Orden recomendado:** A0 → A1 → A2 (primer candidato privado firmado) → A3 → A5 → A4 → A6 → A7 → A7b → A8. **MVP comercial = A7 + A7b** con el diseño aprobado; la medición privada va primero. El GPS va antes que la cámara porque responde a la pregunta central de A-85 (cuánto cuesta realmente cada viaje) y la cámara solo ahorra escritura.

**Reparto sugerido (A-86):** Claude, la arquitectura, los puertos, Capacitor y las integraciones; Codex, las pruebas de aceptación, la CI de Android y la revisión independiente; GPT, la auditoría de cada puerta; Deep Research, el contenido de las boletas y las fuentes de A7b.

---

## 16. Decisiones pendientes del propietario

**APROBADAS las siete recomendaciones el 29-11-2026 (A-96, [07](07-decisiones.md)). A0 cerrada; A1 requiere autorización aparte.**

| ID | Pregunta | Recomendación |
|---|---|---|
| D-AND-1 | ¿Qué app es el primer APK? | La herramienta de medición de #57 como candidato **privado**; el producto comercial integrado después (A7 + A7b) |
| D-AND-2 | ¿Aprobar Capacitor como base de la app móvil? | Sí, **condicionado a la prueba de A1** (motor real empaquetado y WebView mínimo) |
| D-AND-3 | ¿Dónde se compila el APK? | **Compilación local en tu PC** con Android Studio; no en artefactos del repositorio público |
| D-AND-4 | ¿Cuándo crear cuentas (distribución limitada de Android, Play, cuentas de usuario)? | **Diferir**: no crear cuentas hasta que haya un candidato probado y un canal autorizado; revisar antes de enero de 2027 |
| D-AND-5 | ¿Agregar la procedencia «leído de foto, confirmado por el usuario» y «medido por GPS»? | Sí, como **fuentes distintas** que nunca se promueven a «cobro» o «consumo comprobado»; coordinado con Codex antes de A4/A5 |
| D-AND-6 | ¿Qué hacer con el Worker de medición en acceso abierto (A-94)? | **Protegerlo antes de cualquier distribución** y conservar su origen hasta restaurar los datos en la app |
| D-AND-7 | ¿Qué papel tiene la web (A-49) durante el MVP Android? | **Web complementaria**: conserva lo existente y recibe lo nuevo gracias a los adaptadores, sin funciones web nuevas propias |

---

## 17. Qué no se hizo

_(§18 quedó sin uso al reordenar; las fuentes están en §21.)_

- No se instaló ninguna dependencia ni se creó la carpeta `android/`.
- No se modificó código, fórmulas, IVA ni márgenes.
- No se tocó Supabase, Cloudflare, `main` ni el PR #34.
- No se crearon cuentas (Play, Android Developer Console, Firebase, Apple) ni clientes OAuth.
- No se generó ni publicó ningún APK.

---

## 19. Observaciones de Codex incorporadas (revisión del 29-11-2026)

Codex revisó este documento en `252354b` ([comentario en #66](https://github.com/ratatecuala/calculadora-de-costos-log/pull/66#issuecomment-7266619367)) y coincide en Capacitor con recursos locales, puertos de plataforma y #57 como primer candidato privado, sujeto a D-AND-1. Sus puntos quedan como **condiciones para cerrar A0**, a conciliar por GPT y el propietario con la matriz de pruebas y seguridad que entrega Codex:

### 19.1 Referencia fija del motor y tipos de evidencia
- Antes de A1 se fija como referencia del motor **#65 en `3dfd932`**: snapshot v4, 23 escenarios con 184 cifras y 115 estados, históricos H1–H3 y las dos convenciones de redondeo. El APK debe reproducir exactamente esos resultados.
- La prueba de #57 en un teléfono por el navegador y una APK nativa son **evidencias distintas**: lo validado en la web no se da por validado en el APK.

### 19.2 Caminos de datos y respaldos
- Se distinguen dos caminos: **Chrome/PWA → APK**, que solo se puede hacer exportando e importando el respaldo desde el origen web (son almacenamientos separados), y **WebView A1 → SQLite A3**, una migración interna del mismo paquete y del mismo dueño.
- Falta diseñar el **puente comercial para usuarios anónimos** (historial local del cotizador hacia la app) y la **custodia de los diferidos** (cotizaciones pendientes de copiar a la cuenta).
- SQLCipher/Keystore y Auto Backup requieren acordar: qué datos entran, qué pasa al cambiar de teléfono, al iniciar una sesión nueva y al restaurar **sin la clave del teléfono de origen** (las claves del Keystore no viajan en las copias). Por defecto quedan fuera de las copias automáticas los tokens, la medición sensible, las fotos y las trazas.

### 19.3 Autenticación (A6)
- Con Credential Manager: probar que el token es para el **cliente correcto** (audiencia) y la **cuenta correcta**.
- Con OAuth web: navegador del sistema con PKCE y retorno verificado; **no** heredar `window.location.origin` (en la app es `https://localhost`).
- Repetir las pruebas de cuentas A/B, anónimo, RPC y proyección pública (`client_quotes`) desde la app.
- Decisión explícita: si alguna medición privada podrá salir del teléfono. **Por defecto permanece local.**

### 19.4 GPS y entorno de ejecución
- Definir la interrupción visible (notificación y aviso en la app si el sistema corta la captura), la salida manual y que la captura **se cierre de verdad** al terminar, también con la pantalla bloqueada.
- Acordar la versión mínima de Android y de WebView y validar en el entorno real lo que usa el núcleo (por ejemplo, `BigInt`).
- El APK firmado de A2 sigue siendo un **candidato privado**: compartirlo requiere prueba en dispositivo, revisión de privacidad y autorización del canal de distribución.

### 19.5 Matriz de aceptación de Codex

Codex verificó §19 en `3e86b7c` y entregó la [matriz de aceptación para la auditoría de A0](https://github.com/ratatecuala/calculadora-de-costos-log/pull/66#issuecomment-7266672194). Cada etapa debe aportar la evidencia de su bloque:

| Bloque | Evidencia (resumen) |
|---|---|
| ECO-1 a ECO-6 | Motor de #65 `3dfd932` empaquetado en el APK; comparador externo de #61; 23 escenarios, 184/184 cifras y 115/115 estados; H1–H3 sin escrituras ni cálculos al reabrir; v4 con cobertura privada y lista blanca pública |
| Conservación | Chrome/PWA → APK por exportación e importación; WebView → SQLite con transacción y reversión; seis colecciones de #57, respaldos v1/v2, sellos e históricos intactos; reimportación idempotente; diferidos conservados |
| PER-1, GPS-1/2, CAM-1 | Denegación, revocación, ubicación aproximada, pantalla bloqueada, cambio de app y caída del proceso; cero captura fuera del viaje; lectura manual siempre disponible; fotos opcionales sin EXIF |
| OFF-1, INT-1/2/3, UX-1 | Inicio sin red, doble guardado, reinicio, archivo inválido, falta de espacio, cambio de cuenta y actualización; lote completo o estado previo |
| Seguridad | Ocho grupos de OWASP MASVS; Keystore y cifrado explícito para datos sensibles; exclusiones de respaldo probadas en otro equipo; RLS/RPC con A/B, anónimo y enlaces vigentes o revocados |
| Aptitud | Compilación *debug* reproducible; candidato firmado con hash y certificado comprobados, prueba física y restauración; autorización del canal antes de compartir |

Pendientes de A0 según Codex: decisiones D-AND, versiones mínimas de Android y WebView, puente comercial de anónimos y custodia de diferidos.

## 20. Conciliación de A0 tras la auditoría conjunta de GPT (29-11-2026)

GPT revisó este documento en `83878eb`, la matriz de Codex (§19.5), su expediente técnico y la investigación de Deep Research ([auditoría en #66](https://github.com/ratatecuala/calculadora-de-costos-log/pull/66#issuecomment-7266979843)). **Favorable** a Capacitor 8, recursos empaquetados, puertos y un primer candidato **privado** de medición. **A0 no estaba cerrado en ese momento** (texto histórico de la auditoría): las D-AND se aprobaron después con A-96, que cerró A0. Cómo quedó incorporada cada corrección:

### 20.1 Bases fijas e integración sin fusionar
- Bases exactas para A1: **#57 `751b718`**, **#65 `3dfd932`** y **#34 `60d7fc6`**. La integración se diseña **sin fusionar** esos PR (rama de trabajo propia que los combina para el APK).
- La evidencia del **motor real empaquetado** (los 23 escenarios de #65 ejecutados dentro del APK) es obligatoria; el presupuesto de la herramienta de medición no se da por equivalente.
- Paquetes y almacenes privados de la medición **separados** del comercial, como hoy (`medicion.v1` frente al almacenamiento del cotizador).

### 20.1b Criterios de evidencia de A1 (acta de coordinación)

Acordado en la [revisión de coordinación sobre `9cd99de`](https://github.com/ratatecuala/calculadora-de-costos-log/pull/66#issuecomment-7267036748); se aplica junto con §15 A1:
- El paquete privado de medición ejecuta el **motor inalterado de #65** mediante instrumentación de ensayo en **ese mismo artefacto y runtime**; los resultados esperados de #59/#61 quedan **fuera del teléfono** y se comparan afuera. La interfaz comercial permanece apagada.
- Se distingue la **restauración de un JSON ficticio en instalación limpia** (A1) de la **portabilidad cifrada** (A2/A3), que debe estar probada antes de usar datos reales.
- Registrar SO/API, ABI y proveedor/versión completa de WebView en cada perfil. El mínimo verificable depende del build y la ejecución en la WebView seleccionada. Documentar la emulación y el S24 FE por separado.
- D-AND y la autorización de programación siguen siendo decisiones del propietario.
- **Criterios definitivos de A1:** [acta base](https://github.com/ratatecuala/calculadora-de-costos-log/pull/66#issuecomment-7267067860) y [revisión de compatibilidad](https://github.com/ratatecuala/calculadora-de-costos-log/pull/66#issuecomment-7267220023). Misma APK, motor #65 inalterado y comparador de #59 `1a6c54b` y #61 `34637f9` fuera del dispositivo.

### 20.2 Versiones mínimas
- Para A1 se propone **minSdk 33 (Android 13), targetSdk 36 y compileSdk 36**. La compatibilidad demostrada se limitará a los perfiles ensayados.
- Ensayar Android 13, 14, 15 y 16 en emuladores API 33/34/35/36, un AVD adicional API 33 con recursos limitados y el **Samsung Galaxy S24 FE** del propietario como físico principal. Registrar configuración efectiva, versión del sistema y proveedor/versión de WebView, con `BigInt` y `Object.hasOwn` o sus equivalentes efectivos. Repetir la paridad económica completa en cada perfil. Datos ficticios, presupuesto $0 y sin compra de teléfonos. La validación física de otros fabricantes para GPS/batería se revisa en su etapa.

### 20.3 Datos reales, respaldos y cifrado
- A1 *debug* solo con **datos ficticios** hasta probar la recuperación; el APK firmado de A2 **no implica permiso para compartir**.
- §5.3, §10.2 y §19.2 armonizados: base sensible, fotos, tokens y trazas **fuera** de Auto Backup/D2D por defecto; cifrado explícito de lo sensible; respaldo portable recuperable **sin el Keystore original**.
- Puente de anónimos, diferidos e idempotencia **antes** de migrar datos reales. IndexedDB nunca como única copia.

### 20.4 GPS
- Servicio en primer plano de tipo `location` iniciado con actividad visible, interrupción visible, cero captura fuera del viaje, detención real y persistencia nativa independiente del WebView (§8.1). Sin permiso «siempre» por defecto; requisitos de Play comprobados antes de publicar.

### 20.5 Motor, mapas y rutas
- Se **mantiene el motor en TypeScript**; no se migra a Kotlin Multiplatform solo por la recomendación de Deep Research (duplicaría el motor y sus casos dorados).
- GPS propio + enlaces a Maps/Waze, sin telemetría de enlaces; Navigation Connect (*Preview*) y la facturación de Routes siguen **bloqueadas**. Ruta prevista con o sin peajes solo con una fuente aprobada; no se promete cálculo automático (§9).

### 20.6 Combustible, TAG y catálogo (nueva etapa A7b)
- Etapa explícita A7b (§15): C-1, CNE y catálogo tarifario MOP geográfico y temporal; cruces dirigidos; dirección, categoría, enlaces, horario y feriados; falsos positivos y negativos; reconciliación con la cartola.
- El precio CNE es **referencia**, no pago efectivo. Confirmar el permiso comercial de cada API; token solo en el servidor; sin scraping ni credenciales del usuario.
- ML Kit con el **modelo incluido** en el APK y lecturas siempre confirmadas; PDF417 sigue siendo hipótesis pendiente (§7.4).

### 20.7 Antes de publicar
- Diseño UX comercial aprobado antes de implementarlo; navegación externa separada del plan de viaje; sección de seguridad de datos de Play, eliminación de cuenta si aplica, permisos y privacidad (§15, fila A8).
- No se presenta la reutilización como hecho probado ni se garantiza GPS continuo.

**Estado posterior:** D-AND-1 a D-AND-7 aprobadas (A-96); A0 cerrada con dictamen favorable de GPT. A1 requiere autorización aparte; su instrumentación de ensayo queda fuera de cualquier compilación distribuible y el emulador no sustituye la prueba física.

---

## 21. Fuentes técnicas consultadas (29-11-2026, hora de Chile)

- Capacitor: [actualización a 8.0](https://capacitorjs.com/docs/updating/plugins/8-0), [SDK de destino en Android](https://capacitorjs.com/docs/android/setting-target-sdk), [política de soporte](https://capacitorjs.com/docs/next/main/reference/support-policy).
- Verificación de desarrolladores de Android: [anuncio del 19-03-2026](https://android-developers.googleblog.com/2026/03/android-developer-verification.html), [despliegue a todos los desarrolladores](https://developer.android.com/blog/posts/android-developer-verification-rolling-out-to-all-developers-on-play-console-and-android-developer-console), [anuncio de 2027 (19-11-2026)](https://developer.android.com/blog/posts/android-developer-verification-2027), [guía y regiones](https://developer.android.com/developer-verification/guides#locations), [ayuda de Android Developer Console](https://support.google.com/android-developer-console/answer/16561738).
- Play: [requisito de prueba cerrada para cuentas personales nuevas](https://support.google.com/googleplay/android-developer/answer/14151465).
- Servicios en primer plano: [tipos obligatorios desde Android 14](https://developer.android.com/about/versions/14/changes/fgs-types-required), [tipos de servicio](https://developer.android.com/develop/background-work/services/fgs/service-types).
- GPS en Capacitor: [@capacitor-community/background-geolocation](https://www.github.com/capacitor-community/background-geolocation), [Capawesome Background Geolocation](https://capawesome.io/docs/sdks/capacitor/background-geolocation/).
- ML Kit: [reconocimiento de texto v2 en Android](https://developers.google.com/ml-kit/vision/text-recognition/v2/android), [complemento comunitario](https://github.com/Pantrist-dev/capacitor-plugin-ml-kit-text-recognition), [Capawesome Text Recognition](https://capawesome.io/docs/sdks/capacitor/mlkit/text-recognition/).
- Supabase: [inicio de sesión con Google (incluye nativo)](https://supabase.com/docs/guides/auth/social-login/auth-google); Android: [Sign in with Google con Credential Manager](https://developer.android.com/identity/sign-in/credential-manager-siwg-implementation).
