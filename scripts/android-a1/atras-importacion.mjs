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

/** IndexedDB con fallos a pedido: window.__falloIDB = 'sin_espacio' | 'colgada'. */
function inyectar() {
  window.androidBridge = { postMessage() {} };
  const original = IDBDatabase.prototype.transaction;
  IDBDatabase.prototype.transaction = function (cols, modo, ...resto) {
    const fallo = modo === 'readwrite' ? window.__falloIDB : undefined;
    if (fallo === 'colgada') {
      window.__transaccionesColgadas = (window.__transaccionesColgadas ?? 0) + 1;
      return { objectStore: () => ({ put() { return {}; } }), abort() {} };
    }
    const t = original.call(this, cols, modo, ...resto);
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
const atras = (p) => p.evaluate(ATRAS);

test('Atrás nativo: paso 4 → 3 → 2 → 1 sin perder lo escrito; en Inicio avisa y el segundo Atrás sale', async (t) => {
  const p = await abrir(t);
  await p.locator('[data-tipo="furgon"]').click();
  await p.getByRole('button', { name: 'Siguiente' }).click();
  await p.locator('#alta-marca').fill('Marca ficticia');
  await p.getByRole('button', { name: 'Siguiente' }).click();
  await p.getByRole('button', { name: 'Siguiente' }).click();
  assert.equal(await paso(p), '4');
  await p.getByRole('button', { name: /Conozco mi rendimiento/ }).click();
  await p.locator('#alta-consumo').fill('11,5');
  assert.equal(await atras(p), true, 'La herramienta debe atender el Atrás en el paso 4');
  assert.equal(await paso(p), '3');
  assert.equal(await atras(p), true);
  assert.equal(await paso(p), '2');
  assert.equal(await p.locator('#alta-marca').inputValue(), 'Marca ficticia');
  // Dos Atrás seguidos antes de volver a pintar: retroceden dos pasos (no se pierde uno).
  await p.getByRole('button', { name: 'Siguiente' }).click();
  await p.getByRole('button', { name: 'Siguiente' }).click();
  assert.equal(await paso(p), '4');
  assert.deepEqual(await p.evaluate(`[${ATRAS}, ${ATRAS}]`), [true, true]);
  assert.equal(await paso(p), '2');
  assert.equal(await atras(p), true);
  assert.equal(await paso(p), '1');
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
  assert.equal(await paso(p), '1');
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

test('importación colgada: «Importando…» de inmediato y, al vencer el plazo, error visible sin escribir nada', { timeout: 60_000 }, async (t) => {
  const p = await abrir(t);
  await p.getByRole('button', { name: 'Restaurar una copia de seguridad' }).click();
  await p.evaluate(() => { window.__falloIDB = 'colgada'; });
  await importar(p);
  await p.locator('[data-importando]').waitFor();
  assert.equal(await p.locator('[data-respaldo-importar]').isDisabled(), true, 'No se admite otra importación mientras tanto');
  await p.locator('[data-resultado-importar]').waitFor({ timeout: 40_000 });
  assert.match(await p.locator('[data-resultado-importar]').textContent(), /no terminó de guardar la copia a tiempo.*No se importó nada/);
  await p.evaluate(() => { window.__falloIDB = undefined; });
  await importar(p);
  await p.getByText(/^Importado: \d+ nuevos/).waitFor();
});
