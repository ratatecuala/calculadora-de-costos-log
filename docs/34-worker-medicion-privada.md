# 34 · Worker privado `medicion-privada` (A-91 Frente B)

**Estado (30-11-2026, 21:45 hora de Chile): ACCESO ABIERTO TEMPORAL (A-94).** La dirección funciona **sin usuario ni contraseña**, por autorización temporal del propietario ([A-94 en #43](https://github.com/ratatecuala/calculadora-de-costos-log/issues/43#issuecomment-7265515864)). Mientras dure, cualquiera que conozca la dirección abre la app. Los datos siguen solo en cada teléfono. Detalles y cómo reactivar la contraseña en §4.4. **Antes:** **actualizado a `b84cfe4`** (alta guiada A-92) el 29-11 a las 21:24, con [A-93](https://github.com/ratatecuala/calculadora-de-costos-log/issues/43#issuecomment-7265167726). Misma dirección y misma contraseña (la definitiva que el propietario puso en el panel el 26-11, no reenviada ni leída). Resultados en §4.3. **Antes (26-11-2026):** **desplegado** en la cuenta del propietario (plan Workers Free confirmado por él) a las 04:21, desde `77e5c31` (CI de #57 en verde). La dirección privada **no se publica** en el repositorio. Token exclusivo del propietario, limitado a este Worker y con caducidad de 7 días, inyectado por el proxy del entorno (nunca visible para el agente). El despliegue se hizo con la API REST de scripts (`PUT …/workers/scripts/medicion-privada`), sin tocar otros Workers. Contraseña temporal solo para las pruebas; el propietario la reemplaza por la definitiva en el panel (§6). Autorización: [A-91 en #43](https://github.com/ratatecuala/calculadora-de-costos-log/issues/43#issuecomment-7183824623). Propuesta original: [31 §7](31-herramienta-medicion-implementacion.md).

## 1. Qué es

Un Worker de Cloudflare **nuevo y separado** que sirve solo el build de la herramienta de medición (`dist-medicion/`, con `VITE_FF_MEDICION=1` **solo en este build**), protegido con usuario y contraseña.

| Pieza | Archivo |
|---|---|
| Worker (control de acceso y servicio de archivos) | `src/medicion-worker/worker.ts` |
| Empaquetado (incrusta `dist-medicion/` en el script) | `scripts/medicion-worker/empaquetar.mjs` → `build-medicion/` (artefacto, ignorado por Git) |
| Configuración de Wrangler | `workers/medicion-privada/wrangler.jsonc` (sin secretos) |
| Pruebas unitarias | `tests/medicion-worker.test.ts` |
| Comprobación de acceso (local o desplegado) | `scripts/medicion-worker/probar-acceso.mjs` |
| Comando de build | `npm run build:medicion-privada` |

## 2. Garantías

- **Contraseña en todo:** `/`, `index.html`, cada archivo de `assets/`, `sw.js`, rutas inexistentes, métodos no permitidos y errores responden **401** sin credenciales válidas. No hay respaldo público ni página de error con contenido.
- **Archivos incrustados en el script**, no en Static Assets de Cloudflare: Static Assets se sirven **antes** del Worker y se saltarían la contraseña.
- **Falla cerrado:** sin el secreto `MEDICION_BASIC_AUTH` (o si no tiene la forma `usuario:contraseña`) responde **503** y no sirve nada.
- **HTTPS:** fuera de `localhost`, HTTP se redirige a HTTPS (308) y se envía HSTS.
- **Sin servidor de datos:** sin Durable Objects, KV, D1, R2, Supabase, analítica, observabilidad ni APIs externas. Los datos quedan solo en el navegador del teléfono (IndexedDB). CSP `connect-src 'self'`.
- **Separado del staging:** otro nombre (`medicion-privada`), otro script, otro secreto y otra configuración. No toca `wrangler.jsonc` de la raíz, el Worker de staging ni su dominio.
- `noindex`, `no-referrer`, `Cache-Control: private, no-store` en todas las respuestas.

## 3. Limitaciones que el propietario debe conocer

- **Revocar la contraseña no borra las copias locales.** Impide nuevas descargas, pero la aplicación y los datos que ya están en un navegador siguen ahí y la copia sin conexión sigue abriendo. Para eliminarlos: en ese navegador, borrar los datos del sitio (Chrome Android: Configuración → Configuración de sitios → Todos los sitios → el sitio → Borrar y restablecer).
- **IndexedDB depende de la dirección.** Si la URL cambia, el teléfono la trata como otro sitio y no ve los datos anteriores: **exportar la copia de seguridad antes** de cambiar de dirección.
- Contraseña compartida (no por persona). Si se filtra, se cambia el secreto (`wrangler secret put MEDICION_BASIC_AUTH`) y se entrega la nueva.
- Safari en iPhone: Basic Auth con service worker **POR VALIDAR** en el dispositivo real.

## 4. Pruebas ejecutadas (Claude, 26-11-2026)

- `tests/medicion-worker.test.ts`: 7/7 (401 en siete rutas y POST, credenciales incorrectas o mal formadas, falla cerrado, tipos de contenido, 404 y 405 autenticados, cabeceras, redirección HTTPS).
- `wrangler dev` local con el build real y `probar-acceso.mjs`: **15/15**. Sin credenciales, `/`, `/index.html`, `/sw.js`, los dos assets y una ruta inexistente → 401; POST y contraseña incorrecta → 401. Con credenciales en Chromium (Pixel 7): la app carga, el service worker toma el control, IndexedDB conserva un registro y la app vuelve a abrir sin conexión. 0 peticiones a otros orígenes.
- Sobre el HEAD integrado (contrato de Codex y cierre de A-91, `ea767b1` + este Worker): regresión `npm test` **941/941**; el **e2e completo de la herramienta a través del Worker local con contraseña** (`MEDICION_AUTH`, Pixel 7 y PC): **82 comprobaciones, 0 fallas**, incluidos sin conexión, exportación, importación con la CLI de Codex y respaldo todo o nada.
- **No ejecutado:** despliegue real, plan de la cuenta, teléfono físico. Las pruebas unitarias del Worker corren en la CI de #57 con `npm test`; la comprobación con `wrangler dev` todavía no está en esa CI (pedido para Codex, dueño del workflow).

## 4.1 Pruebas sobre el Worker desplegado (Claude, 26-11-2026)

- `probar-acceso.mjs` contra la dirección privada: sin credenciales, `/`, `/index.html`, `/sw.js`, los dos assets y una ruta inexistente → **401**; POST y contraseña incorrecta → 401. Con credenciales en Chromium (Pixel 7): la app carga, el service worker toma el control, IndexedDB conserva un registro y la app vuelve a abrir **sin conexión**. 0 peticiones a otros orígenes. Cabeceras: HSTS, `noindex`, `no-referrer`, `private, no-store`.
- e2e completo de la herramienta contra la dirección privada con contraseña: **82 comprobaciones, 0 fallas** (Pixel 7 y PC), incluidos sin conexión, exportación, importación del paquete con la CLI de Codex y respaldo todo o nada.
- La redirección HTTP → HTTPS no se pudo comprobar desde el entorno (sin salida HTTP); la cubre la prueba unitaria.
- Configuración comprobada por la API: un solo secreto (`MEDICION_BASIC_AUTH`), sin otros bindings, sin observabilidad ni logpush.
- **Pendiente:** teléfono físico del propietario y cambio a su contraseña definitiva.

## 4.3 Actualización a `b84cfe4` (A-93, Claude, 29/30-11-2026)

**Antes de subir:**
- Plan y configuración comprobados por la API: un solo binding (`MEDICION_BASIC_AUTH`, secreto), sin observabilidad ni logpush, `workers.dev` activo y vistas previas apagadas. Sin servicios nuevos: costo $0.
- Versión en servicio: la **número 3** (26-11, 10:18 UTC, cambio de contraseña del propietario en el panel). Su código se descargó y coincide byte a byte con el build de `77e5c31` (SHA-256 `cd3fdac8…`). Copia guardada fuera del repositorio para volver atrás.
- **Ensayo local de la actualización con datos** (`wrangler dev`, mismo origen, Pixel 7): versión anterior → se crea un vehículo → se cambia al build nuevo → se recarga. IndexedDB **idéntico** antes y después, la caché pasa a la versión nueva, la app nueva muestra el vehículo existente y abre sin conexión. 0 peticiones a otros orígenes. La base `medicion.v1` no cambia de versión y nada borra datos al actualizar.

**Subida:** `PUT …/workers/scripts/medicion-privada` con `keep_bindings: ["secret_text"]`. El secreto **no se envía ni se toca**. Observabilidad apagada y logpush desactivado de forma explícita. El despliegue nuevo apunta a la versión 4 al 100 %. El código publicado coincide byte a byte con el build de `b84cfe4` (SHA-256 `d98395b7…`).

**Después de subir, contra la dirección privada:**
- Sin credenciales, `/`, `/index.html`, `/sw.js`, los dos assets y una ruta inexistente responden **401**. POST, la contraseña temporal antigua y una contraseña falsa también dan 401. Como el Worker responde 401 y no 503, el secreto sigue presente y bien formado.
- Cabeceras: HSTS, `noindex`, `no-referrer`, `private, no-store`.
- **No verificado en la dirección real con contraseña:** el agente no conoce la contraseña definitiva y no la pide. Lo cubre el mismo build servido localmente por el Worker con una contraseña de prueba:
  - `probar-acceso.mjs`: 15/15, incluidos el service worker, la persistencia en IndexedDB y la apertura sin conexión;
  - e2e completo: **145 comprobaciones, 0 fallas** (Pixel 7 y PC), con sin conexión, CSV, paquete importado por la CLI de #55, reimportación idempotente y vehículo del formato anterior.

**Hallazgo: la actualización en un teléfono que ya tiene la app.** El service worker anterior responde todo desde su caché. El navegador busca un `sw.js` nuevo, pero **no siempre envía la contraseña** en esa petición:
- con la sesión del navegador viva (credenciales recordadas), la actualización llega en la primera recarga y conserva los datos (probado);
- después de cerrar el navegador por completo, la petición de `sw.js` recibe 401 y el teléfono **sigue con la versión anterior**, sin perder datos (probado en Chromium). En Chrome Android real queda **POR VALIDAR**.

Si en el teléfono no aparece la pantalla nueva («Inicio · Mi vehículo · Iniciar viaje · Registrar recarga»), **no borrar los datos del sitio sin copia**:
1. «Exportar» → descargar la copia de seguridad (JSON).
2. Borrar los datos del sitio en Chrome (§3).
3. Abrir la dirección, escribir usuario y contraseña.
4. Importar la copia. La importación es todo o nada y acepta el formato anterior.

Para que las próximas actualizaciones lleguen solas, una opción es servir **solo `sw.js`** sin contraseña. No contiene datos, solo los nombres de los archivos y la versión. Cambia la garantía «contraseña en todo» y requiere la aprobación del propietario: **PROPUESTO**.

**Volver a la versión anterior:**
- **Panel:** Workers & Pages → `medicion-privada` → Deployments → versión 3 → «Rollback».
- **API:** `POST …/workers/scripts/medicion-privada/deployments` con la versión 3 al 100 %.

La versión 3 conserva la contraseña definitiva. Los datos del teléfono no dependen de la versión del Worker.

## 4.4 Acceso abierto temporal (A-94, Claude, 30-11-2026)

**Cambio:** commit `8392867`. El Worker acepta la variable `MEDICION_ACCESO_ABIERTO`, que solo abre el acceso con el valor exacto `"1"`; cualquier otro valor o su ausencia mantiene la contraseña. El código de Basic Auth y el secreto `MEDICION_BASIC_AUTH` **se conservan intactos**. Siguen igual las cabeceras (`noindex`, `no-store`, HSTS), el 404, el 405 y la redirección a HTTPS.

**Despliegue:** versión 5. Bindings: la variable de texto `MEDICION_ACCESO_ABIERTO="1"` y el secreto conservado (`keep_bindings`). Observabilidad apagada, logpush desactivado y costo $0. En el plan gratuito, superar el límite diario de peticiones produce errores, no cobros.

**Pruebas**
- Unitarias: `medicion-worker` 8/8, con un caso nuevo de valores que no deben abrir. Vitest completo: 957/957.
- **Local, actualización desde la versión del 26-11** con contraseña y datos, después de **reiniciar el navegador** (el caso que en §4.3 quedaba detenido): sin credenciales, el service worker se actualiza solo, IndexedDB queda idéntico, la app nueva muestra el vehículo y abre sin conexión.
- **Dirección real sin credenciales:**
  - las 5 rutas de la app responden 200, una ruta inexistente 404 y POST 405;
  - e2e completo: **145 OK, 0 fallas**, sin que se pidiera contraseña;
  - Pixel 7 emulado: abre el paso 1 del alta, sin ningún 401; el service worker toma el control y la app vuelve a abrir sin conexión.

**Reactivar la contraseña** (sin código nuevo): en el panel, Workers & Pages → `medicion-privada` → Settings → Variables and Secrets → borrar `MEDICION_ACCESO_ABIERTO` → guardar y desplegar. Vuelve a pedir el usuario y la contraseña definitiva del propietario. Los datos del teléfono no se tocan. Al reactivarla vuelve el detalle de §4.3: una actualización posterior puede no llegar sola tras reiniciar el navegador.

## 5. Procedimiento de despliegue (para la sesión que tenga el token)

Requisitos previos (A-91): observaciones de GPT corregidas, integración con Codex completa y **CI independiente de #57 en verde** sobre el HEAD a desplegar.

1. **Comprobar costo $0 antes de nada.** Con el token (variables `CLOUDFLARE_API_TOKEN` y `CLOUDFLARE_ACCOUNT_ID` del entorno), consultar las suscripciones de la cuenta y confirmar que Workers está en el plan **gratuito** y que crear un Worker no exige contratar ni aceptar cobros. Si exige pago: **detenerse** y avisar.
2. `npm ci && npm run build:medicion-privada`.
3. Generar la contraseña fuera del repositorio (`openssl rand -base64 24`) y cargarla: `npx wrangler secret put MEDICION_BASIC_AUTH --config workers/medicion-privada/wrangler.jsonc` (valor `tomas:<contraseña>`). No escribirla en ningún archivo del repositorio.
4. `npx wrangler deploy --config workers/medicion-privada/wrangler.jsonc`.
5. `MEDICION_URL=<url> MEDICION_AUTH=<usuario:contraseña> node scripts/medicion-worker/probar-acceso.mjs` → todo ✓. Además, el e2e completo de la herramienta contra la URL (`MEDICION_AUTH=… node scripts/e2e-medicion.mjs <url>`), que cubre exportación e importación.
6. Entregar al propietario **solo por un canal privado** la dirección, el usuario y la contraseña. Nunca en GitHub, el README ni el chat del proyecto sin confirmar con él.

**Revertir:** `npx wrangler delete --config workers/medicion-privada/wrangler.jsonc` (borra el Worker y su secreto) y revocar el token en Cloudflare.

## 6. Contraseña definitiva (la configura el propietario)

En el panel de Cloudflare: Workers & Pages → `medicion-privada` → Settings → Variables and Secrets → `MEDICION_BASIC_AUTH` → editar. Valor: `usuario:contraseña` (el usuario sin «:»; contraseña larga, idealmente de un gestor de contraseñas). Guardar y desplegar. La contraseña temporal deja de servir en ese momento. Si el valor no tiene «:», el Worker responde 503 y no abre nada.

## 7. Primera prueba desde el teléfono (para el propietario)

1. Abre la dirección privada en Chrome del teléfono y escribe el usuario y la contraseña cuando lo pida.
2. Menú ⋮ → «Agregar a la pantalla principal», para abrirla como una app.
3. Crea tu vehículo y un viaje corto de prueba con datos inventados; registra una carga de combustible.
4. Activa el modo avión, cierra y vuelve a abrir la app: debe abrir y mostrar el viaje.
5. Quita el modo avión y descarga la copia de seguridad y el CSV desde «Exportar»; abre el CSV en Excel.
6. Antes del viaje de diciembre, borra los datos de prueba o guárdalos como copia.
