/** Regresión local de Mis trabajos y Ver cotización, con los tres históricos ficticios de #59. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createServer } from 'vite';

const { chromium, devices } = createRequire(import.meta.url)('playwright');
const { historicos } = JSON.parse(readFileSync(new URL('../../docs/casos-dorados-a89/historicos-y-cambio.json', import.meta.url)));
const clave = 'cotizador.trabajos.v1';
const trabajos = historicos.map(({ id, entrada }, i) => ({
  id, number: i + 1, createdAt: '2026-01-01T12:00:00Z', clientName: 'Cliente ficticio ' + id,
  serviceDescription: 'Traslado de prueba', includes: '', conditions: '', validUntil: '', serviceDate: '',
  originLabel: 'A', destinationLabel: 'B', netPrice: 47000 + i, tax: null,
  status: 'enviada', payment: 'pendiente', waypoints: [], internal: entrada,
}));
const original = JSON.stringify(trabajos, null, 1);

// Instrumentar las funciones que consume React. Cada envoltorio delega en la función original.
const observaciones = {
  '/src/engine/modalidad.ts': ['calcularModalidad', 'if (globalThis.auditoria?.activa) globalThis.auditoria.calculos++;'],
  '/src/engine/measures.ts': ['computeMeasures', 'if (globalThis.auditoria?.activa) globalThis.auditoria.calculos++;'],
  '/src/shared/snapshot.ts': ['readSnapshot', `if (globalThis.auditoria?.activa && resultado.ok) {
    const { sourceVersion, view } = resultado;
    globalThis.auditoria.lecturas.push({ sourceVersion, modalidad: view.modalidad ?? null,
      costEstimate: view.costEstimate, suggestedPrice: view.suggestedPrice });
  }`],
};
const instrumentados = new Set();
const servidor = await createServer({
  server: { host: '127.0.0.1', port: 0, hmr: false },
  plugins: [{
    name: 'observador-historicos', enforce: 'post',
    transform(code, id) {
      const ruta = Object.keys(observaciones).find(r => id.endsWith(r));
      if (!ruta) return;
      const [fn, observar] = observaciones[ruta];
      const firma = 'export function ' + fn + '(';
      assert.equal(code.split(firma).length, 2, 'Instrumentación sin coincidencia única: ' + fn);
      instrumentados.add(ruta);
      return code.replace(firma, 'function original_' + fn + '(') +
        '\nexport function ' + fn + '(...args) {const resultado=original_' + fn + '(...args);' +
        observar + 'return resultado;}';
    },
  }],
});
let browser;
try {
  await servidor.listen();
  const url = 'http://127.0.0.1:' + servidor.httpServer.address().port;
  browser = await chromium.launch();
  for (const [nombre, perfil] of [['Pixel 7', devices['Pixel 7']], ['PC', { viewport: { width: 1366, height: 768 } }]]) {
    const context = await browser.newContext(perfil);
    const pagina = await context.newPage();
    const errores = [];
    pagina.on('pageerror', error => errores.push(error.message));
    await context.route('**/*', route => new URL(route.request().url()).origin === url ? route.continue() : route.abort());
    await pagina.addInitScript(({ clave, original }) => {
      localStorage.setItem(clave, original);
      globalThis.auditoria = { activa: false, calculos: 0, escrituras: 0, lecturas: [] };
      for (const operacion of ['setItem', 'removeItem', 'clear']) {
        const originalFn = Storage.prototype[operacion];
        Storage.prototype[operacion] = function (...args) {
          if (globalThis.auditoria.activa && this === localStorage &&
              (operacion === 'clear' || args[0] === clave)) globalThis.auditoria.escrituras++;
          return originalFn.apply(this, args);
        };
      }
    }, { clave, original });
    await pagina.goto(url, { waitUntil: 'networkidle' });
    await pagina.evaluate(() => { globalThis.auditoria.activa = true; });
    await pagina.getByRole('button', { name: 'Mis trabajos' }).click();
    for (const { id, esperado } of historicos) {
      const fila = pagina.locator('.job').filter({ hasText: 'Cliente ficticio ' + id });
      await pagina.evaluate(() => { globalThis.auditoria.lecturas = []; });
      await fila.getByRole('button', { name: 'Ver cotización' }).click();
      await pagina.locator('article.doc').getByText('Cliente ficticio ' + id, { exact: true }).waitFor();
      const { escrituras, calculos, lecturas } = await pagina.evaluate(() => globalThis.auditoria);
      const { escrituras: e, recalculos: c, ...vista } = esperado;
      assert.equal(escrituras, e);
      assert.equal(calculos, c);
      assert.ok(lecturas.length > 0, 'La vista debe abrir el snapshot ' + id);
      for (const lectura of lecturas) assert.deepEqual(lectura, vista);
      await pagina.getByRole('button', { name: 'Volver', exact: true }).click();
      await fila.waitFor();
    }
    assert.equal(await pagina.evaluate(k => localStorage.getItem(k), clave), original);
    const final = await pagina.evaluate(() => globalThis.auditoria);
    assert.deepEqual([final.escrituras, final.calculos], [0, 0]);
    assert.equal(instrumentados.size, 3);
    assert.deepEqual(errores, []);
    await context.close();
    console.log(nombre + ': 3 históricos, cero escrituras y cero recálculos');
  }
} finally {
  await browser?.close();
  await servidor.close();
}
