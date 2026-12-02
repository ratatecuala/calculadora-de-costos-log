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
| Botón Atrás | `MainActivity.java`, `src/medicion/atras.ts`, `App.tsx`, `pantallas/Alta.tsx` | `MainActivity` intercepta cada Atrás y consulta `window.medicionAtras()`: retrocede un paso del alta, cierra restaurar, vuelve a Inicio; en Inicio avisa y un segundo Atrás en 4 s sale. Ver §7. |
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

Encargo del propietario: corregir dos hallazgos de Codex en una rama independiente, sin modificar `1a4ea72` ni las APK, el motor económico, los históricos ni las fórmulas. No incluye Modo Ruta ni dependencias nuevas, y no se compila todavía.

| Hallazgo | Causa | Corrección | Pruebas |
|---|---|---|---|
| Atrás nativo no retrocede del paso 4 al 3 del alta | Capacitor 8 sin el plugin App no atiende el Atrás. La guardia de historial de `atras.ts` nunca recibía `popstate` y Android cerraba la app desde cualquier paso. | `MainActivity` registra un `OnBackPressedCallback` que evalúa `window.medicionAtras()`; solo un `true` retiene el Atrás. `atras.ts` ya no usa historial. El alta lee el paso vigente de una referencia, así que dos Atrás seguidos retroceden dos pasos. | `tests/medicion-a1-atras-respaldo.test.ts`, `scripts/android-a1/atras-importacion.mjs` |
| Importar respaldo con poco espacio queda sin respuesta visible | `guardarLote` podía no terminar nunca. Si fallaba, mostraba el error del navegador en inglés. La pantalla no indicaba que estaba trabajando y un error repetido no cambiaba nada en pantalla. | `guardarLote` siempre termina. Al vencer el plazo de 30 s aborta la transacción, y IndexedDB garantiza que no se escribió nada. Si ya se estaba confirmando, informa que el resultado es incierto (completo o nada). Los errores llegan traducidos (`ErrorAlmacen`). `importacion.ts` concentra la secuencia: «Importando…», una sola importación a la vez, cada resultado se vuelve a anunciar y nunca dice «no se escribió nada» si ya se escribió. | `tests/medicion-a1-importacion.test.ts`, `tests/medicion-a1-atras-respaldo.test.ts`, `scripts/android-a1/atras-importacion.mjs` |

`verificar-bases.mjs` admite `almacen.ts` y `pantallas/Respaldo.tsx` como correcciones posteriores (lista `CORRECCIONES_A1`); todo lo demás de #57 y #65 sigue cotejado byte a byte. El comportamiento en Android (Atrás físico y por gestos, espacio real agotado) queda **POR VALIDAR** en una compilación nueva, que requiere autorización.
