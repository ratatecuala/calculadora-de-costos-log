# 36 · Android A1: primera APK privada de medición

**Fecha:** 30-11-2026 (hora de Chile) · **Autorización:** A-97 y actualización de compatibilidad del 30-11 ([07](07-decisiones.md)) · **Arquitectura:** [35](35-arquitectura-android.md) · **Rama aislada:** `claude/android-a1`.

**Estado:** PREPARADO. El código y el proyecto Android están listos. La APK **no se compiló todavía**: el entorno en la nube de Claude no puede descargar el SDK de Android (dl.google.com bloqueado). La compila el propietario en su computador (D-AND-3), con las instrucciones de §5.

**Límites (A-97):** solo datos ficticios; A-89 intacto; sin cuentas, gastos, despliegues ni merge. El rediseño «Modo Ruta» queda para después.

## 1. Qué se construyó

| Pieza | Archivos | Qué hace |
|---|---|---|
| Capacitor 8 | `capacitor.config.ts`, `package.json` | Versiones exactas: core, android y cli 8.6.2; filesystem 8.1.5; share 8.0.3. `appId` `app.medicion.privada`, contenido desde `dist-medicion`. |
| Proyecto Android | `android/` | minSdk **33** (Android 13), target y compile 36. **Sin permiso INTERNET**. `allowBackup=false` y reglas que excluyen todo de la copia en la nube y de la transferencia entre equipos. |
| Exportar copias | `src/medicion/plataforma.ts`, `ui.tsx` | En el teléfono, la copia JSON se guarda en `Documentos/Medición/` y se abre el menú Compartir; si el sistema no deja escribir en Documentos, se usa un archivo temporal de la app y Compartir, sin pedir permisos. Aviso en pantalla, nunca `alert()`. |
| Botón Atrás | `MainActivity.java`, `ControlAtras.java`, `src/medicion/atras.ts`, `App.tsx`, `pantallas/Alta.tsx` | `MainActivity` intercepta cada Atrás y consulta `window.medicionAtras()`: retrocede un paso del alta, cierra restaurar, vuelve a Inicio; en Inicio avisa y un segundo Atrás en 4 s sale. Ver §7. |
| Service worker | `src/medicion/main.tsx` | No se registra dentro de la app nativa. |
| Ensayo A-89 | `src/ensayo-android/a89.ts`, `medicion/ensayo-a89.*`, `vite.medicion.config.ts` | Página de ensayo, solo con `VITE_ENSAYO_A89=1`, que ejecuta el motor A-89 congelado (#65) **dentro del WebView** y cuenta cálculos y escrituras. |
| Aceptación | `scripts/android-a1/` | `compilar.mjs` (APK + huellas), `conectar.mjs` (enlace adb al WebView), `adaptador-webview.mjs` y `adaptador-host.mjs` (para `aceptar.py`), `verificar-bases.mjs` (cotejo con #57 y #65). |

## 2. Matriz de compatibilidad (actualización del 30-11)

| Entorno | Versión | Uso | Estado |
|---|---|---|---|
| Emulador | Android 13 (API 33) | Versión mínima: los 7 criterios completos | POR EJECUTAR (propietario) |
| Emulador | Android 14 (API 34) | A1-02, A1-03, A1-05, A1-06 | POR EJECUTAR |
| Emulador | Android 15 (API 35) | A1-02, A1-03, A1-05, A1-06 | POR EJECUTAR |
| Emulador | Android 16 (API 36) | Versión objetivo: los 7 criterios completos | POR EJECUTAR |
| Emulador de bajos recursos | API 33, 2 GB de RAM, 2 núcleos, pantalla 720×1600 | A1-02, A1-03 (duración y fluidez), A1-06 | POR EJECUTAR |
| **Samsung Galaxy S24 FE** (físico, principal) | El que tenga instalado | Los 7 criterios completos | POR EJECUTAR |
| Chromium de escritorio (CDP) | El del entorno de Claude | Prueba previa del adaptador con el bundle real | ✔ EJECUTADO por Claude |

No se compran teléfonos (presupuesto $0). Un equipo con Android 12 o anterior **no puede instalar** la APK; es una decisión aprobada, no un fallo.

## 3. Criterios de aceptación A1-01 a A1-07

IDs y exigencias del **acta vigente de Codex** ([#66, comentario 7267220023](https://github.com/ratatecuala/calculadora-de-costos-log/pull/66#issuecomment-7267220023)), que sustituye al acta base. Esta tabla **no resume ni rebaja** el acta: cada criterio exige toda la evidencia allí descrita, y **ninguna prueba es opcional** para la aceptación. La misma APK (mismo SHA-256) se usa en los seis perfiles E33, E34, E35, E36, L33 y S24.

| Criterio (acta) | Herramienta disponible en esta rama | Resultado hasta hoy |
|---|---|---|
| **A1-01** Dos compilaciones locales limpias, identificación y hashes; diferencias de empaquetado/firma explicadas; contenido ejecutable igual | `npm run android:apk` (APK + JSON con SHA-256, commit, árbol limpio/sucio y huellas del bundle) | Sin compilar (§0) |
| **A1-02** Compatibilidad: matriz de seis perfiles por separado; arranque, recorrido manual, respaldo, motor y reapertura; WebView, ABI, BigInt y Object.hasOwn; en L33, interrupción y poco espacio | `A1_EVIDENCIA` registra entorno de la WebView (§5.5) | Pendiente en Android |
| **A1-03** Sin conexión: primera apertura en frío sin red, alta de cuatro pasos, ida y vuelta, recarga parcial e historial persistentes, sin duplicados al interrumpir o reintentar | App de medición sin permiso INTERNET | Pendiente en Android |
| **A1-04** Respaldos v1/v2 ficticios restaurados en instalación limpia; actualización y reimportación idempotentes; seis colecciones y sellos intactos; entradas inválidas o disco lleno sin escritura parcial | Exportación nativa (Documentos/Medición o, si falla, archivo temporal) + Compartir | Pendiente en Android. En navegador, Codex verificó restauración idempotente y rechazo atómico |
| **A1-05** Revisión de APK y manifiesto **combinado**; copia en nube y D2D en el rango soportado; cero credenciales, ubicación, tráfico externo del flujo o cruce de almacenes; permisos efectivos iguales a los declarados | Manifiesto fuente sin INTERNET, `allowBackup=false`, reglas de extracción; FileProvider acotado a `Documents/Medición/` y a `cache/exportacion/` | Configurado en la fuente. Pendiente el binario |
| **A1-06** Paridad económica: en **cada** perfil, 23 escenarios, 184/184 cifras, 115/115 estados, 4 observaciones GM-7, ambos redondeos ($30.777 y $30.778), cero diferencias; esperados fuera de la APK; motor #65 en `3dfd932` | `npm run android:conectar` + `aceptar.py` con `adaptador-webview.mjs` | ✔ Bundle real en Chromium por CDP, salida 0 (no es evidencia Android). Pendiente en los seis perfiles |
| **A1-07** Históricos H1–H3 sin escrituras ni cálculo al reabrir, integridad y proyección v4; regresión previa en host con orígenes y SHA de cada suite | Lecturas dentro de la WebView vía `A1_EVIDENCIA`; `npm run android:bases`; `npm test`; e2e | ✔ Bases 0 diferencias (con la excepción A-98 verificada); Vitest 1010/1010; alta-a92 5/5; e2e 145/0 tras A-98 (§4). La instrumentación H1–H3 usa almacén en memoria: **falta acreditar persistencia tras reapertura en Android** |

Además, sobre el teléfono: el botón Atrás (retrocede pasos, cierra pantallas, confirma antes de salir) y girar la pantalla sin perder datos se revisan dentro de A1-02 y A1-03.

## 4. VERSION_MOTOR (resuelto con A-98)

El e2e daba 2 fallos «motores idénticos — distintos»: la huella de contrato de #57 (`VERSION_MOTOR`, motor-1.0.1 con SHA `5743dc91…`) correspondía al motor de #57, no al de #65. Con la autorización **A-98** (30-11, [#43](https://github.com/ratatecuala/calculadora-de-costos-log/issues/43#issuecomment-7269266087)), **solo en esta rama**:

- `src/shared/campo/huella.js`: único cambio, el SHA-256 pasa a la identidad real del motor (`24bcfed6…`), calculada como la CLI de #55. La etiqueta no cambia (`ENGINE_VERSION` de #65 sigue en motor-1.0.1).
- Las ramas de #57 y #65, las fórmulas y los sellos históricos no se tocan. Cada presupuesto guarda su propia versión del motor.
- `npm run android:bases` admite **solo** ese delta y lo recalcula: rechaza otra etiqueta, otro SHA o cualquier otro cambio del archivo (3 controles negativos comprobados).
- `tests/a1-version-motor.test.ts` falla si el motor cambia sin actualizar la huella.
- Resultado: e2e de medición 145 OK y 0 fallos; interoperabilidad Chromium↔CLI en ambos sentidos; Vitest 1010/1010.

### 4.1 Zod 4 y herramientas (A-99)

Con la decisión **A-99** (30-11, [#43](https://github.com/ratatecuala/calculadora-de-costos-log/issues/43#issuecomment-7270097496)) se integró en esta rama la evaluación del [PR #68](https://github.com/ratatecuala/calculadora-de-costos-log/pull/68): Zod 4.6.7 (corrige GHSA-mrhx-c7xc-m3w5), vite 6.4.6, vitest 4.1.12, @vitejs/plugin-react 4.7.0 y vite-node 3.2.4. `npm audit`: 0 vulnerabilidades.

- Segunda excepción controlada en #57: `src/medicion/repositorio.ts` solo puede diferir en las dos líneas de `z.record` con clave explícita. `npm run android:bases` lo comprueba sustituyendo esas líneas sobre el original (3 controles negativos comprobados).
- Ajustes de Zod 4 en `src/shared/cargo.ts` y `src/shared/resources.ts` (`invalid_type_error` → `error`). Sin cambios de fórmulas ni sellos.
- Para reinstalar dependencias desde cero usar `npm ci` (funciona con el npm de Node 22). Para cambiar dependencias, `npx npm@11.6.2 install`, porque npm 10.9 falla al resolver este árbol.

## 5. Instrucciones para el propietario (Windows 11)

Copia también en la carpeta del proyecto: `android-a1/instrucciones-apk.md`.

### 5.1 Preparar el computador (una sola vez, todo gratis)
1. Instalar **Git**: https://git-scm.com/download/win (aceptar las opciones por defecto).
2. Instalar **Node.js 22 LTS**: https://nodejs.org (botón «LTS»).
3. Instalar **Android Studio**: https://developer.android.com/studio. Abrirlo una vez y aceptar el asistente («Standard»). Eso descarga el SDK de Android y trae Java incluido. No hay que crear ninguna cuenta.

### 5.2 Compilar la APK
Abrir **PowerShell** y pegar, una línea a la vez:
```
cd $HOME\Documents
git clone https://github.com/ratatecuala/calculadora-de-costos-log.git
cd calculadora-de-costos-log
git checkout claude/android-a1
npm ci
npm run android:apk
```
La primera vez tarda entre 5 y 15 minutos. Al final aparece la ruta de `salida-android\medicion-a1-debug.apk`.

Para una versión nueva de la rama: `git pull` y luego `npm ci` y `npm run android:apk`.

### 5.3 Instalar en el Samsung Galaxy S24 FE
1. Conectar el teléfono por USB. En el aviso del teléfono, elegir «Transferir archivos».
2. Copiar `medicion-a1-debug.apk` a la carpeta **Download** del teléfono.
3. En el teléfono, abrir **Mis archivos → Descargas** y tocar el archivo.
4. Si pide permiso: «Ajustes» → permitir instalar desde **Mis archivos**.
5. **Antes de saltar cualquier aviso, comprueba que el archivo es el tuyo.** En PowerShell: `Get-FileHash salida-android\medicion-a1-debug.apk` y compara el resultado con el `sha256` del archivo JSON que dejó la compilación en la misma carpeta. Si no coinciden, no instales y avísanos.
6. Si aparece **Bloqueador automático** (Auto Blocker) y el SHA-256 coincide: Ajustes → Seguridad y privacidad → Bloqueador automático → desactivar, instalar, y **volver a activarlo** enseguida.
7. Play Protect puede advertir que es una app desconocida, porque es una APK de prueba firmada con un certificado de desarrollo y no viene de la tienda. Solo si el SHA-256 coincidió, elige «Más detalles → Instalar de todas formas». Si el aviso habla de **software dañino** (no solo «app desconocida»), no instales y avísanos.

### 5.4 Emuladores (Android 13, 14, 15 y 16, y uno de bajos recursos)
1. En Android Studio: **More Actions → Virtual Device Manager → +**.
2. Elegir «Pixel 7» y la imagen del sistema **API 33**. Repetir con API 34, 35 y 36.
3. Equipo de bajos recursos: «Medium Phone», imagen API 33; en «Advanced settings», RAM 2048 MB y 2 núcleos.
4. Encender el emulador y **arrastrar el archivo APK** sobre su ventana para instalarlo.

### 5.5 Prueba del motor A-89 (A1-02, opcional para el propietario)
Con la app abierta en el teléfono (depuración USB activada) o en el emulador:
```
npm run android:conectar
python docs/casos-dorados-a89/aceptar.py scripts/android-a1/adaptador-webview.mjs
```
Con `A1_EVIDENCIA=archivo.json`, el adaptador guarda además el entorno de la WebView (versión, BigInt, Object.hasOwn) y, por cada histórico H1–H3, el SHA-256 de los bytes leídos en el computador (`host`) junto a las lecturas hechas **dentro de la WebView** (`enWebView.recibido`, `antes`, `despues`, `escrituras`). Se cumple si `host = recibido`, `antes = despues` y `escrituras = 0`; el adaptador lo **coteja en el host** y detiene la aceptación ante cualquier discrepancia (control negativo comprobado). Así la conservación se demuestra en Android, no solo en el archivo del computador (observación de Codex). Va por un canal aparte porque la captura de `aceptar.py` exige claves exactas.

Requiere Python 3 (https://www.python.org). Debe terminar sin errores. Codex o Claude pueden guiar este paso.

## 6. Qué queda fuera
Cámara, OCR, GPS, mapas, Supabase, cuentas, firma de publicación, Play Store y «Modo Ruta». Ver etapas A2 en adelante en [35 §15](35-arquitectura-android.md).

## 7. Correcciones posteriores a las APK aprobadas (01-12-2026)

Encargo del propietario: corregir dos hallazgos de Codex en una rama independiente (`claude/project-thread-n0vi8z`), sin modificar `1a4ea72` ni las APK, el motor económico, los históricos ni las fórmulas. No incluye Modo Ruta ni dependencias nuevas, y no se compila. La primera entrega (`e8f6db3`) recibió la [auditoría de GPT](https://github.com/ratatecuala/calculadora-de-costos-log/pull/67#issuecomment-7331924176); la segunda (`1d90291`) recibió [observaciones finales](https://github.com/ratatecuala/calculadora-de-costos-log/pull/67#issuecomment-7332675713) (02-12-2026). La tercera (`9a0d505`) pasó la [auditoría independiente de Codex](https://github.com/ratatecuala/calculadora-de-costos-log/pull/67#issuecomment-7351197991) (hallazgos F01–F09); el propietario autorizó corregir F01–F08 y preparar la validación de F09 (§7.4). Esta sección describe el estado después de resolverlo todo.

### 7.1 Atrás nativo

**Causa (POR CONFIRMAR con los registros de Codex).** Capacitor 8 sin el plugin App no atiende el Atrás. En `1a4ea72` la guardia de historial de `atras.ts` nunca recibía `popstate` y Android cerraba la app desde cualquier paso, también desde el 4.

| Pieza | Comportamiento |
|---|---|
| `MainActivity.java` | Registra un `OnBackPressedCallback` en el despachador de androidx. Recibe el botón, el gesto y el gesto predictivo. Cuando hay que salir, se deshabilita un instante y deja actuar a Android. Al volver a primer plano (`onResume`) se rearma. |
| `ControlAtras.java` (sin Android, probado en JVM) | Evalúa `window.medicionAtras()`. Con «atendido» no hace nada más. Con «salir» (segundo Atrás en Inicio) o «ausente» (la página todavía carga) actúa Android. Un «error» o una respuesta nula se retiene una vez, y un segundo error seguido deja salir. Las pulsaciones rápidas se responden en orden, con una sola salida. |
| `atras.ts` | Último manejador montado primero. Durante una importación en curso o sin confirmar, retiene el Atrás con un aviso. Un manejador que falla retiene el Atrás. La salida se arma por 4 s con reloj monotónico, y se desarma al cambiar de pantalla o pasar a segundo plano. |
| `App.tsx`, `Alta.tsx` | La vista y el paso se leen de referencias que el manejador actualiza, así que varios Atrás antes de volver a pintar avanzan en orden. El alta cancela una sola vez y el siguiente Atrás lo atiende la app. |

### 7.2 Importación de respaldo con poco espacio

**Causa.** `guardarLote` podía no terminar nunca. Cuando fallaba, mostraba el error crudo en inglés. Ninguna etapa anterior ni posterior tenía plazo.

| Etapa (`importacion.ts`) | Plazo | Si vence o falla |
|---|---|---|
| Lectura del archivo | 20 s | Se abandona. No hubo escritura: «No se importó nada». |
| Preparación (validación, sellos y lecturas previas) | 30 s | Se abandona, y una **guardia** impide que la operación abandonada entre después a escribir. «No se importó nada». |
| Escritura (una transacción) | 30 s + 30 s | Al vencer se pide `abort()`. **El reloj no decide el desenlace:** «escrito» solo con `complete`, «nada escrito» solo con `abort` (y, si la causa es `QuotaExceededError`, «sin espacio»). Un error de petición se guarda como causa. Sin evento final, el estado es **incierto**, y el evento tardío se atiende cuando llega. |
| Recarga de pantalla | 15 s | La copia ya está escrita: se dice así y se sugiere reabrir. |
| Reconciliación | 15 s | Sigue incierto (no se afirma nada). |

- **Antes de escribir** se guarda una marca compacta (`localStorage`, como máximo 1 MB) con cada registro que se escribirá: colección, id, huella **anterior** (o ninguna si no existía) y huella **nueva**. La huella es SHA-256 canónica de 128 bits que incluye los **bytes** de las fotos, no solo su tamaño. El límite se mide en **bytes UTF-8 reales**. Con cualquier id válido caben al menos **2.000** registros nuevos o cambiados (peor caso: ids de 64 caracteres que JSON escapa), y con los ids UUID que crea la app, unos 8.000. Si la marca no cabe, o la cuota real la rechaza, no se escribe nada y se explica en español. Un lote vacío (copia ya presente) no escribe marca ni abre transacción.
- **Mientras está ocupada o incierta:**
  - el controlador es único para toda la app, así que cambiar de pantalla no pierde el bloqueo ni el resultado;
  - `AlmacenExclusivo` rechaza cualquier otra escritura;
  - la app muestra solo el panel de importación, sin barra inferior;
  - no admite otra importación y retiene el Atrás.
- **Reconciliación:** compara la huella actual de cada registro con la anterior y la nueva. Todos con la nueva: completa. Todos con la anterior: no se importó nada. Cualquier otra mezcla (o un registro que no coincide con ninguna) es **parcial o inconsistente**. En IndexedDB, esas lecturas esperan a que termine la escritura pendiente. Se puede pedir con «Comprobar de nuevo». Al **reabrir** la herramienta se hace sola con la marca, antes de cargar los datos, y el resultado se muestra en la pantalla de inicio.
- **Cuarentena (parcial, inconsistente o marca ilegible):** nunca se dice «nada importado» ni se borra la marca. La app queda en **solo lectura** (sin importar, sin escribir y con el Atrás retenido), muestra un diagnóstico (cuántos registros quedaron nuevos, anteriores o desconocidos) y ofrece **exportar una copia de este dispositivo** para revisión, que no escribe nada, y «Comprobar de nuevo».
- **Arranque:** la reconciliación termina **antes** de cargar los datos. El aviso de 20 s cuenta desde **antes de abrir** IndexedDB, así que también cubre una apertura que no termina. Si la importación queda incierta o en cuarentena sin datos cargados, su panel (comprobar, exportar) se muestra igual, sin pantallas editables.
- **Recargas:** se aplican en orden y solo con la app montada. Con datos en pantalla, una recarga que pasa 15 s queda **vencida** aunque no empiece otra: su resultado se descarta y la pantalla pasa a «no está al día», sin editar, hasta que «Actualizar ahora» termine bien. Esto evita mostrar datos viejos; no implica que se hayan perdido datos guardados.

### 7.3 Exportación con resultado verificado (F02)

`descargar` devuelve un resultado tipado y siempre avisa en la página. Lo usan las 6 exportaciones (copia de seguridad, viajes, cargas, comparación, paquete para la CLI y estado en cuarentena).

| Resultado | Cuándo | Fecha de la última copia |
|---|---|---|
| guardado | App: el archivo quedó en Documentos/Medición y se **verificó** (existe y tiene el tamaño esperado). Cancelar Compartir después no lo invalida. | Se anota |
| por_confirmar | Navegador: la descarga solo se **solicitó**. App: solo hubo un temporal y se compartió. | Solo si la persona confirma «Sí, la tengo guardada» |
| cancelado | App: solo temporal y se canceló Compartir. | No |
| error | No se pudo escribir ni compartir. | No |

La fecha se anota leyendo los ajustes **guardados** en ese momento (no los de la pantalla), así que no pisa otro cambio. Si anotarla falla, se informa aparte: la copia sigue guardada.

### 7.4 Auditoría independiente de Codex sobre `9a0d505` (02-12-2026)

| Hallazgo | Corrección |
|---|---|
| F01 Cuarentena liberada al recomprobar; marca ausente o ilegible tomada como desenlace | «Comprobar de nuevo» no sale del bloqueo mientras comprueba. Usa la marca si es legible y, si no, el último resumen conocido en memoria. Solo sale con todo importado o todo como antes. Sin ninguna evidencia, la cuarentena sigue: **no hay salida automática**, y desbloquear sin evidencia requiere una decisión del propietario. |
| F02 Exportación sin resultado verificado | §7.3. |
| F03 Plazo del arranque después de abrir; reconciliación en paralelo a la carga | §7.2, «Arranque». |
| F04 Lote vacío escribía una marca `r: []` que luego se leía como dañada | Ni marca ni transacción; una marca vacía ya existente se reconcilia como completa. |
| F05 Límite medido en unidades UTF-16; garantía universal de 8.000 | §7.2, «Antes de escribir». |
| F06 Lectura vencida aplicable más tarde | §7.2, «Recargas». |
| F07 Respuestas nativas de otro ciclo | Cada respuesta va ligada a su ciclo y su consulta. El ciclo cambia al volver a primer plano y al delegar la salida; las respuestas de un ciclo anterior se descartan. |
| F08 Errores contados entre ciclos | El conteo empieza de cero en cada ciclo. Dentro del mismo ciclo se mantiene la regla de dos errores seguidos. |
| F09 Salida delegada que no ocurre | Tras delegar en Android no queda nada retenido: si la app sigue en primer plano, el siguiente Atrás se consulta como cualquier otro. Probado en JVM con stubs; **POR VALIDAR en Android** (gesto predictivo cancelado, raíz de tarea en API 33 a 36). No se afirma un fallo real en Android. |

### 7.5 Pruebas

| Prueba | Qué cubre | Resultado |
|---|---|---|
| `tests/medicion-a1-atras-respaldo.test.ts` (20) | Contrato nativo, decisión JS (bloqueo, errores, desarme, reloj, alta inicial y edición), `guardarLote` (abort confirmado o sin evento, commit tardío, causa de petición) y `AlmacenExclusivo` | Verde (local) |
| `tests/medicion-a1-importacion.test.ts` (36) | Etapas y plazos, guardia contra escrituras tardías, marca (bytes UTF-8, 2.000 en el peor caso, copia válida al 95 % del límite, rechazo en bytes antes de escribir, dañada o ilegible), huellas, incierto, reapertura, cuarentena (bloqueo mientras comprueba, marca perdida o dañada, sin evidencia, plazo), lote vacío, conflictos | Verde (local) |
| `tests/medicion-a1-exportacion.test.ts` (13) | F02: Documentos verificado o no, temporal, envío resuelto, cancelado o con error, navegador, fecha sin pisar ajustes y su fallo | Verde (local) |
| `scripts/android-a1/atras-jvm/ejecutar.sh` (20) | `MainActivity` + `ControlAtras` contra stubs de androidx y Capacitor: atendido, salir, ausente, error, nulo, pulsaciones en cola, `onResume`, sin WebView, F07 a F09 | Verde (local; también dentro de vitest si hay `javac`) |
| `scripts/android-a1/atras-importacion.mjs` (12, Chromium Pixel 7) | App real con nativo simulado: alta, restaurar, desarme, sin espacio, colgada, incierto, reapertura, cuarentena con exportación verificada, arranque colgado (apertura, lecturas, reconciliación) y recarga vencida que termina con datos viejos | Verde (local) |
| `scripts/ci-medicion/navegador.sh` (e2e de Codex) | 147 comprobaciones; la copia en el navegador se anota al confirmar | Verde (local) |

**Controles negativos.** Contra `9a0d505` fallan 23 pruebas unitarias nuevas (en parte porque faltan las funciones nuevas), 4 de la JVM (F07, F08 y F09) y 3 de navegador (F03 y F06). Las demás pruebas nuevas protegen comportamiento que ya era correcto.

**Límites.** Las pruebas JVM usan stubs: modelan el despachador de androidx, no lo ejecutan. Queda **POR VALIDAR** en dispositivos, con una APK nueva que requiere autorización:
- botones y gestos en API 33 a 36;
- teclado visible (Android lo cierra con el primer Atrás, antes del callback);
- carga en frío y reanudación;
- espacio realmente agotado y presión de memoria en el perfil de bajos recursos;
- selector de archivos real (SAF).

`verificar-bases.mjs` mantiene el cotejo original con #57 y #65 y agrega una **lista exacta** contra `1a4ea72`: cada archivo agregado, modificado o eliminado debe figurar con su blob exacto, y no se admite ningún otro cambio.
