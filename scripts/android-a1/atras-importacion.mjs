/**
 * Comprobación en Chromium móvil de las correcciones posteriores a las APK de A1 (hallazgos de Codex):
 *  1. Atrás nativo en el alta: se simula EXACTAMENTE lo que hace `MainActivity` en cada Atrás, que es
 *     evaluar `window.medicionAtras()` y salir de la app si la respuesta no es `true`.
 *  2. Importación de respaldo con almacenamiento insuficiente: se inyecta en IndexedDB (a) un abort por
 *     `QuotaExceededError` al confirmar y (b) una transacción que nunca termina.
 * La página se marca como nativa con un `androidBridge` vacío (Capacitor solo mira si existe). Sin red,
 * datos ficticios (respaldo fijo de scripts/ci-medicion/fixtures). No forma parte de CI.
 * Uso: VITE_FF_MEDICION=1 npx vite build --config vite.medicion.config.ts
 *      python3 -m http.server 5196 --bind 127.0.0.1 --directory dist-medicion &
 *      A1_ORIGEN=http://127.0.0.1:5196 node --test scripts/android-a1/atras-importacion.mjs
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { after, before, test } from 'node:test';

const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');
const origen = process.env.A1_ORIGEN;
assert.match(origen ?? '', /^http:\/\/127\.0\.0\.1:\d+$/, 'Se requiere un build local (A1_ORIGEN)');
const respaldo = readFileSync(new URL('../ci-medicion/fixtures/antes-de-a92.json', import.meta.url), 'utf8');

/** Lo que `MainActivity` hace con cada Atrás (misma expresión que CONSULTA_ATRAS). */
const ATRAS = "(function(){try{return typeof window.medicionAtras==='function'&&window.medicionAtras()===true;}catch(e){return false;}})()";

/** IndexedDB con fallos a pedido: window.__falloIDB = 'sin_espacio' | 'colgada' | 'sin_evento'. */
function inyectar() {
  window.androidBridge = { postMessage() {} };
  // Apertura de IndexedDB que nunca termina (F03): la petición no dispara ningún evento.
  if (sessionStorage.getItem('colgarApertura')) IDBFactory.prototype.open = function () { return {}; };
  const original = IDBDatabase.prototype.transaction;
  IDBDatabase.prototype.transaction = function (cols, modo, ...resto) {
    if (modo !== 'readwrite' && window.__lecturasColgadas) {
      // Como en IndexedDB: las lecturas de las mismas colecciones esperan a la escritura pendiente.
      // `window.__soltarColgadas()` las termina más tarde con datos VIEJOS (vacíos), para probar que se descartan.
      const reqs = [];
      const t = { error: null, objectStore: () => ({ get() { const r = {}; reqs.push([r, undefined]); return r; }, getAll() { const r = {}; reqs.push([r, []]); return r; } }) };
      (window.__colgadas ??= []).push(() => { for (const [r, v] of reqs) { r.result = v; r.onsuccess?.(); } t.oncomplete?.(); });
      window.__soltarColgadas ??= () => { for (const f of window.__colgadas.splice(0)) f(); };
      return t;
    }
    const fallo = modo === 'readwrite' ? window.__falloIDB : undefined;
    if (fallo === 'sin_evento') window.__lecturasColgadas = true;
    if (fallo === 'colgada' || fallo === 'sin_evento') {
      // Nunca confirma. 'colgada': abort() funciona y avisa con el evento abort; 'sin_evento': ningún evento.
      const t = { error: null, objectStore: () => ({ put() { return {}; } }) };
      t.abort = () => { if (fallo === 'colgada') setTimeout(() => { t.error = new DOMException('aborted', 'AbortError'); t.onabort?.(); }, 0); };
      return t;
    }
    const t = original.call(this, cols, modo, ...resto);
    // 'lecturas_tras_escribir' (F06): la escritura se confirma de verdad y desde ahí las lecturas se cuelgan.
    if (fallo === 'lecturas_tras_escribir') t.addEventListener('complete', () => { window.__lecturasColgadas = true; });
    if (fallo !== 'sin_espacio') return t;
    const quota = new DOMException('Disk is full (simulado)', 'QuotaExceededError');
    setTimeout(() => { try { t.abort(); } catch {} }, 0);
    return new Proxy(t, {
      get: (obj, k) => (k === 'error' ? quota : typeof obj[k] === 'function' ? obj[k].bind(obj) : obj[k]),
      set: (obj, k, v) => { obj[k] = v; return true; },
    });
  };
}

let navegador;
before(async () => { navegador = await chromium.launch(); });
after(async () => { await navegador?.close(); });

async function abrir(t) {
  const ctx = await navegador.newContext({ ...devices['Pixel 7'], locale: 'es-CL', timezoneId: 'America/Santiago' });
  await ctx.addInitScript(inyectar);
  const p = await ctx.newPage();
  const errores = [];
  p.on('pageerror', (e) => errores.push(e.message));
  p.setDefaultTimeout(5000);
  t.after(async () => { await ctx.close(); assert.deepEqual(errores, [], 'Errores de la aplicación'); });
  await p.goto(origen + '/');
  await p.locator('[data-alta]').waitFor();
  return p;
}
const paso = (p) => p.locator('[data-alta]').getAttribute('data-paso');
/** Espera a que React pinte el paso (el Atrás cambia el estado de forma asíncrona). */
const esperarPaso = (p, n) => p.locator(`[data-alta][data-paso="${n}"]`).waitFor();
const atras = (p) => p.evaluate(ATRAS);

test('Atrás nativo: paso 4 → 3 → 2 → 1 sin perder lo escrito; en Inicio avisa y el segundo Atrás sale', async (t) => {
  const p = await abrir(t);
  await p.locator('[data-tipo="furgon"]').click();
  await p.getByRole('button', { name: 'Siguiente' }).click();
  await p.locator('#alta-marca').fill('Marca ficticia');
  await p.getByRole('button', { name: 'Siguiente' }).click();
  await p.getByRole('button', { name: 'Siguiente' }).click();
  await esperarPaso(p, 4);
  await p.getByRole('button', { name: /Conozco mi rendimiento/ }).click();
  await p.locator('#alta-consumo').fill('11,5');
  assert.equal(await atras(p), true, 'La herramienta debe atender el Atrás en el paso 4');
  await esperarPaso(p, 3);
  assert.equal(await atras(p), true);
  await esperarPaso(p, 2);
  assert.equal(await p.locator('#alta-marca').inputValue(), 'Marca ficticia');
  // Dos Atrás seguidos antes de volver a pintar: retroceden dos pasos (no se pierde uno).
  await p.getByRole('button', { name: 'Siguiente' }).click();
  await p.getByRole('button', { name: 'Siguiente' }).click();
  await esperarPaso(p, 4);
  assert.deepEqual(await p.evaluate(`[${ATRAS}, ${ATRAS}]`), [true, true]);
  await esperarPaso(p, 2);
  assert.equal(await atras(p), true);
  await esperarPaso(p, 1);
  // Primera vez (sin vehículos) no hay «Cancelar»: Atrás avisa y el segundo sale.
  assert.equal(await atras(p), true);
  await p.getByText('Pulsa Atrás otra vez para salir').waitFor();
  assert.equal(await atras(p), false, 'El segundo Atrás deja salir a Android');
  // Volver al paso 4: el valor escrito sigue ahí.
  for (let i = 0; i < 3; i++) await p.getByRole('button', { name: 'Siguiente' }).click();
  assert.equal(await p.locator('#alta-consumo').inputValue(), '11,5');
});

test('Atrás nativo cierra «Restaurar una copia» y vuelve al paso 1', async (t) => {
  const p = await abrir(t);
  await p.getByRole('button', { name: 'Restaurar una copia de seguridad' }).click();
  await p.locator('.m-restaurar').waitFor();
  assert.equal(await atras(p), true);
  await esperarPaso(p, 1);
});

async function importar(p) {
  await p.locator('[data-respaldo-importar]').setInputFiles({ name: 'respaldo-medicion-ficticio.json', mimeType: 'application/json', buffer: Buffer.from(respaldo) });
}

test('importación sin espacio: mensaje en español, se repite al reintentar, nada escrito', async (t) => {
  const p = await abrir(t);
  await p.getByRole('button', { name: 'Restaurar una copia de seguridad' }).click();
  await p.evaluate(() => { window.__falloIDB = 'sin_espacio'; });
  await importar(p);
  const msj = p.locator('[data-resultado-importar]');
  await assert.doesNotReject(msj.waitFor());
  assert.match(await msj.textContent(), /No hay espacio suficiente.*No se importó nada/);
  const primero = await msj.elementHandle();
  await importar(p);
  await p.waitForFunction((e) => !e.isConnected, primero);
  assert.match(await msj.textContent(), /No hay espacio suficiente/);
  // Sin fallo: la misma copia se importa entera (prueba de que antes no quedó nada a medias).
  await p.evaluate(() => { window.__falloIDB = undefined; });
  await importar(p);
  await p.getByText(/^Importado: \d+ nuevos/).waitFor();
});

test('importación colgada: panel «Guardando…», Atrás retenido y, tras el evento abort, error visible sin escribir nada', { timeout: 60_000 }, async (t) => {
  const p = await abrir(t);
  await p.getByRole('button', { name: 'Restaurar una copia de seguridad' }).click();
  await p.evaluate(() => { window.__falloIDB = 'colgada'; });
  await importar(p);
  await p.locator('[data-importando="escritura"]').waitFor();
  await p.locator('[data-panel-importacion]').waitFor();
  assert.equal(await p.locator('[data-respaldo-importar]').isDisabled(), true, 'No se admite otra importación mientras tanto');
  assert.equal(await atras(p), true, 'Atrás se retiene durante la importación');
  await p.getByText('Espera a que termine la importación de la copia').waitFor();
  await p.locator('[data-panel-importacion]').waitFor();
  await p.locator('[data-resultado-importar]').waitFor({ timeout: 40_000 });
  assert.match(await p.locator('[data-resultado-importar]').textContent(), /no terminó de guardar la copia a tiempo.*No se importó nada/);
  assert.doesNotMatch(await p.locator('[data-resultado-importar]').textContent(), /No hay espacio/);
  await p.evaluate(() => { window.__falloIDB = undefined; });
  await importar(p);
  await p.getByText(/^Importado: \d+ nuevos/).waitFor();
});

test('sin evento final: queda incierto, bloquea, «Comprobar de nuevo» reconcilia y libera', { timeout: 120_000 }, async (t) => {
  const p = await abrir(t);
  await p.getByRole('button', { name: 'Restaurar una copia de seguridad' }).click();
  await p.evaluate(() => { window.__falloIDB = 'sin_evento'; });
  await importar(p);
  await p.locator('[data-importacion-incierta]').waitFor({ timeout: 75_000 });
  assert.match(await p.locator('[data-importacion-incierta]').textContent(), /nunca a medias/);
  assert.doesNotMatch(await p.locator('[data-importacion-incierta]').textContent(), /No se importó nada/);
  assert.equal(await p.locator('[data-respaldo-importar]').isDisabled(), true, 'Sin reintentos mientras es incierto');
  assert.equal(await atras(p), true);
  assert.ok(await p.evaluate(() => localStorage.getItem('medicion.importacionPendiente')), 'Marca para reconciliar al reabrir');
  await p.evaluate(() => { window.__falloIDB = undefined; window.__lecturasColgadas = false; });
  await p.locator('[data-importacion-comprobar]').click();
  await p.getByText(/encontró todo como estaba antes: no se importó nada/).waitFor();
  assert.equal(await p.evaluate(() => localStorage.getItem('medicion.importacionPendiente')), null);
  await importar(p);
  await p.getByText(/^Importado: \d+ nuevos/).waitFor();
});

test('reapertura con una importación sin confirmar: se reconcilia sola al abrir', async (t) => {
  const p = await abrir(t);
  // El registro previsto no existía antes (antes = null) y sigue sin existir: rollback demostrado.
  const marca = JSON.stringify({ v: 1, iniciada: 'x', r: [['vehiculos', 'no-existe', null, 'a'.repeat(32)]] });
  await p.evaluate((m) => localStorage.setItem('medicion.importacionPendiente', m), marca);
  await p.reload();
  await p.locator('[data-resultado-reapertura]').getByText(/La importación anterior, que había quedado sin confirmar, no se guardó/).waitFor();
  assert.equal(await p.evaluate(() => localStorage.getItem('medicion.importacionPendiente')), null);
});

test('marca dañada al abrir: cuarentena de solo lectura, exportación disponible, Atrás retenido, marca conservada', async (t) => {
  const p = await abrir(t);
  await p.evaluate(() => localStorage.setItem('medicion.importacionPendiente', '{dañada'));
  // Como hace el puente nativo de la app: Filesystem y Share responden por `nativePromise`. Se registra la
  // ruta pedida para comprobar que la exportación leyó los datos y llegó a escribir el archivo.
  await p.addInitScript(() => {
    window.__exportado = null;
    window.Capacitor = {
      PluginHeaders: [
        { name: 'Filesystem', methods: [{ name: 'writeFile', rtype: 'promise' }, { name: 'stat', rtype: 'promise' }] },
        { name: 'Share', methods: [{ name: 'share', rtype: 'promise' }] },
      ],
      nativePromise: (plugin, metodo, opciones) => {
        const tam = (window.__tamanos ??= {});
        if (plugin === 'Filesystem' && metodo === 'writeFile') {
          window.__exportado ??= opciones.path;
          tam[opciones.path] = new TextEncoder().encode(opciones.data).length;
          return Promise.resolve({ uri: 'file:///x' });
        }
        if (plugin === 'Filesystem' && metodo === 'stat') return Promise.resolve({ size: tam[opciones.path] ?? -1 });
        return Promise.resolve({});
      },
    };
  });
  await p.reload();
  await p.locator('[data-importacion-cuarentena]').waitFor();
  assert.match(await p.locator('[data-importacion-cuarentena]').textContent(), /solo lectura/);
  assert.equal(await p.locator('[data-respaldo-importar]').isDisabled(), true);
  assert.equal(await atras(p), true);
  await p.locator('[data-exportar-cuarentena]').click();
  await p.waitForFunction(() => window.__exportado !== null, null, { timeout: 10_000 });
  assert.match(await p.evaluate(() => window.__exportado), /^Medición\/respaldo-medicion-revision-.*\.json$/);
  await p.locator('[data-aviso-exportacion]').getByText(/^Guardado en Documentos\/Medición\/respaldo-medicion-revision-/).waitFor();
  await p.locator('[data-importacion-recomprobar]').click();
  await p.locator('[data-importacion-cuarentena]').waitFor();
  assert.equal(await p.evaluate(() => localStorage.getItem('medicion.importacionPendiente')), '{dañada');
});

test('arranque con lecturas colgadas: aviso visible en lugar de «Cargando…» indefinido', { timeout: 60_000 }, async (t) => {
  const p = await abrir(t);
  await p.evaluate(() => sessionStorage.setItem('colgarLecturas', '1'));
  await p.addInitScript(() => { if (sessionStorage.getItem('colgarLecturas')) window.__lecturasColgadas = true; });
  await p.reload();
  await p.locator('[data-carga-lenta]').waitFor({ timeout: 30_000 });
  await p.evaluate(() => sessionStorage.removeItem('colgarLecturas'));
});

test('con vehículo: navegar desarma la salida pendiente; dos Atrás rápidos desde una sección no salen', async (t) => {
  const p = await abrir(t);
  await p.locator('[data-tipo="furgon"]').click();
  for (let i = 0; i < 3; i++) await p.getByRole('button', { name: 'Siguiente' }).click();
  await p.getByRole('button', { name: 'Guardar vehículo' }).click();
  await p.locator('.m-nav').waitFor();
  assert.equal(await atras(p), true); // Inicio: aviso
  await p.getByText('Pulsa Atrás otra vez para salir').waitFor();
  await p.locator('.m-nav').getByRole('button', { name: 'Historial' }).click();
  assert.equal(await atras(p), true, 'Desde Historial vuelve a Inicio');
  assert.equal(await atras(p), true, 'La salida armada antes de navegar ya no vale: vuelve a avisar');
  assert.equal(await atras(p), false, 'Ahora sí: segundo Atrás seguido sale');
  await p.locator('.m-nav').getByRole('button', { name: 'Combustible' }).click();
  assert.deepEqual(await p.evaluate(`[${ATRAS}, ${ATRAS}]`), [true, true], 'Sección → Inicio → aviso, sin salir');
});

// ---------- Auditoría independiente de Codex sobre 9a0d505 (F03, F06) ----------

test('F03: abrir IndexedDB se cuelga: el aviso aparece igual (el plazo empieza antes de abrir)', { timeout: 60_000 }, async (t) => {
  const p = await abrir(t);
  await p.evaluate(() => sessionStorage.setItem('colgarApertura', '1'));
  await p.reload();
  await p.locator('[data-cargando]').waitFor();
  await p.locator('[data-carga-lenta]').waitFor({ timeout: 30_000 });
  await p.evaluate(() => sessionStorage.removeItem('colgarApertura'));
});

test('F03: al abrir, la reconciliación colgada deja el estado visible y recuperable sin datos cargados', { timeout: 60_000 }, async (t) => {
  const p = await abrir(t);
  const marca = JSON.stringify({ v: 1, iniciada: 'x', r: [['vehiculos', 'no-existe', null, 'a'.repeat(32)]] });
  await p.evaluate((m) => { localStorage.setItem('medicion.importacionPendiente', m); sessionStorage.setItem('colgarLecturas', '1'); }, marca);
  await p.addInitScript(() => { if (sessionStorage.getItem('colgarLecturas')) window.__lecturasColgadas = true; });
  await p.reload();
  await p.locator('[data-importacion-incierta]').waitFor({ timeout: 30_000 });
  assert.equal(await p.locator('[data-cargando]').count(), 1, 'Los datos siguen sin cargar');
  assert.equal(await p.locator('.m-nav').count(), 0, 'Sin navegación ni pantallas editables');
  assert.equal(await atras(p), true, 'Atrás retenido');
  // Al soltarse las lecturas, «Comprobar de nuevo» reconcilia (rollback demostrado) y la app carga.
  await p.evaluate(() => { sessionStorage.removeItem('colgarLecturas'); window.__lecturasColgadas = false; });
  await p.reload();
  await p.locator('[data-resultado-reapertura]').waitFor();
  assert.equal(await p.evaluate(() => localStorage.getItem('medicion.importacionPendiente')), null);
});

test('F06: una recarga vencida con datos en pantalla se descarta y la pantalla pide actualizar', { timeout: 60_000 }, async (t) => {
  const p = await abrir(t);
  await p.getByRole('button', { name: 'Restaurar una copia de seguridad' }).click();
  await p.evaluate(() => { window.__falloIDB = 'lecturas_tras_escribir'; });
  await importar(p);
  await p.locator('[data-pantalla-desactualizada]').waitFor({ timeout: 30_000 });
  assert.equal(await p.locator('.m-nav').count(), 0, 'Sin editar hasta actualizar');
  // La lectura vencida termina más tarde con datos VIEJOS (vacíos): se descarta, no vuelve al alta.
  await p.evaluate(() => { window.__falloIDB = undefined; window.__lecturasColgadas = false; window.__soltarColgadas(); });
  await p.waitForTimeout(500);
  assert.equal(await p.locator('[data-pantalla-desactualizada]').count(), 1, 'La lectura vencida no se aplicó');
  assert.equal(await p.locator('[data-alta]').count(), 0, 'Los datos viejos (sin vehículos) no pisaron la pantalla');
  await p.locator('[data-actualizar-pantalla]').click();
  await p.getByRole('button', { name: 'Ir al inicio' }).click(); // ya con los datos importados
  await p.locator('.m-nav').waitFor();
  assert.equal(await p.locator('[data-pantalla-desactualizada]').count(), 0);
});

