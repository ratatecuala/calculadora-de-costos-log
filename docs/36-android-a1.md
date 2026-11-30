# 36 · Android A1: primera APK privada de medición

**Fecha:** 30-11-2026 (hora de Chile) · **Autorización:** A-97 y actualización de compatibilidad del 30-11 ([07](07-decisiones.md)) · **Arquitectura:** [35](35-arquitectura-android.md) · **Rama aislada:** `claude/android-a1`.

**Estado:** PREPARADO. El código y el proyecto Android están listos. La APK **no se compiló todavía**: el entorno en la nube de Claude no puede descargar el SDK de Android (dl.google.com bloqueado). La compila el propietario en su computador (D-AND-3), con las instrucciones de §5.

**Límites (A-97):** solo datos ficticios; A-89 intacto; sin cuentas, gastos, despliegues ni merge. El rediseño «Modo Ruta» queda para después.

## 1. Qué se construyó

| Pieza | Archivos | Qué hace |
|---|---|---|
| Capacitor 8 | `capacitor.config.ts`, `package.json` | Versiones exactas: core, android y cli 8.6.2; filesystem 8.1.5; share 8.0.3. `appId` `app.medicion.privada`, contenido desde `dist-medicion`. |
| Proyecto Android | `android/` | minSdk **33** (Android 13), target y compile 36. **Sin permiso INTERNET**. `allowBackup=false` y reglas que excluyen todo de la copia en la nube y de la transferencia entre equipos. |
| Exportar copias | `src/medicion/plataforma.ts`, `ui.tsx` | En el teléfono, la copia JSON se guarda en `Documentos/Medición/` y se abre el menú Compartir. Aviso en pantalla, nunca `alert()`. |
| Botón Atrás | `src/medicion/atras.ts`, `App.tsx`, `pantallas/Alta.tsx` | Atrás retrocede un paso del alta, cierra restaurar, vuelve a Inicio; en Inicio pide pulsar otra vez para salir. |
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

Criterios de Codex ([comentario](https://github.com/ratatecuala/calculadora-de-costos-log/pull/66#issuecomment-7267067860)), resumidos y ajustados a la matriz anterior:

| Criterio | Cómo se comprueba | Resultado hasta hoy |
|---|---|---|
| **A1-01** APK trazable | `npm run android:apk` deja `salida-android/medicion-a1-debug.apk` y un JSON con SHA-256, commit, árbol limpio o sucio y huellas del bundle. | Script listo. Sin compilar (§0). |
| **A1-02** Motor A-89 en el WebView | Con la app abierta: `npm run android:conectar` y luego `aceptar.py` con `adaptador-webview.mjs`. Debe dar 23 escenarios, 184/184 cifras, 115/115 estados, H1–H3 y los 4 pasos de GM-7. Los resultados esperados viven **en el computador**, no en la APK. | ✔ Mismo bundle en Chromium por CDP: salida 0. ✔ Adaptador del computador: salida 0. Pendiente en emuladores y S24 FE. |
| **A1-03** Medición sin conexión | Modo avión: alta guiada, cargar combustible ficticio, historial. Cerrar y abrir la app: los datos siguen ahí. | Pendiente en dispositivo. |
| **A1-04** Copia y restauración | Exportar la copia (Documentos/Medición + Compartir), borrar los datos de la app, restaurar: mismos registros. | Pendiente en dispositivo. |
| **A1-05** Privacidad del paquete | Sin permiso INTERNET, sin respaldo en la nube ni transferencia D2D, sin cuentas ni claves. Se revisa en el manifiesto final (Android Studio, «Analyze APK»). | ✔ Configurado en el manifiesto fuente. Pendiente revisar la APK compilada. |
| **A1-06** Navegación Android | Atrás retrocede pasos, cierra pantallas y pide confirmación antes de salir. Girar la pantalla no pierde datos. | Implementado. Pendiente en dispositivo. |
| **A1-07** Sin regresiones y bases intactas | `npm run android:bases`; `npm test`; e2e de medición. | ✔ Bases: 30 archivos de #65 y 37 de #57, **0 diferencias**. ✔ Vitest 1009/1009. ✔ tsc. ✔ alta-a92 5/5. e2e: 145 OK y 2 hallazgos (§4). |

## 4. Hallazgo para Codex

El e2e de medición da 2 fallos: «CLI de #55: motores idénticos (VERSION_MOTOR) — distintos». La causa es combinar #65 (motor cambiado) con la huella de contrato de #57 (`VERSION_MOTOR` motor-1.0.1 en `src/shared/campo/huella.js`). **No se modificó**: decidir cómo reconciliar la huella corresponde a la revisión de Codex, no a A1.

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
5. Si aparece **Bloqueador automático** (Auto Blocker): Ajustes → Seguridad y privacidad → Bloqueador automático → desactivar, instalar, y **volver a activarlo** después.
6. Android puede mostrar un aviso de Play Protect por ser una app desconocida: elegir «Instalar de todas formas». Es esperable en una APK privada sin firma de tienda.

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
Con `A1_EVIDENCIA=archivo.json`, el adaptador guarda además el entorno de la WebView (versión, BigInt, Object.hasOwn) y, por cada histórico H1–H3, el SHA-256 de los bytes leídos en el computador (`host`) junto a las lecturas hechas **dentro de la WebView** (`enWebView.recibido`, `antes`, `despues`, `escrituras`). Se cumple si `host = recibido`, `antes = despues` y `escrituras = 0`. Así la conservación se demuestra en Android, no solo en el archivo del computador (observación de Codex). Va por un canal aparte porque la captura de `aceptar.py` exige claves exactas.

Requiere Python 3 (https://www.python.org). Debe terminar sin errores. Codex o Claude pueden guiar este paso.

## 6. Qué queda fuera
Cámara, OCR, GPS, mapas, Supabase, cuentas, firma de publicación, Play Store y «Modo Ruta». Ver etapas A2 en adelante en [35 §15](35-arquitectura-android.md).
