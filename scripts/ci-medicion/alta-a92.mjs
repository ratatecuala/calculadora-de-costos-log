/**
 * A-92. Aceptación independiente en Chromium móvil, contra el build servido por loopback.
 * Solo datos ficticios. El respaldo fijo reproduce el formato anterior al asistente (962f065).
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { after, before, test } from 'node:test';

const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');
const { expect } = require('playwright/test');
const origen = process.env.A92_ORIGEN;
assert.match(origen ?? '', /^http:\/\/127\.0\.0\.1:\d+$/, 'Se requiere un build local');
const anterior = JSON.parse(readFileSync(new URL('./fixtures/antes-de-a92.json', import.meta.url), 'utf8'));
const sha256 = datos => createHash('sha256').update(JSON.stringify(datos)).digest('hex');
assert.equal(sha256(anterior.presupuestos[0].datos), anterior.presupuestos[0].sha256);

let navegador;
before(async () => { navegador = await chromium.launch(); });
after(async () => { await navegador?.close(); });

async function enTelefono(t, ensayo) {
  const ctx = await navegador.newContext({ ...devices['Pixel 7'], locale: 'es-CL', timezoneId: 'America/Santiago' });
  const externas = [];
  const errores = [];
  ctx.on('request', req => {
    const url = new URL(req.url());
    if (['http:', 'https:', 'ws:', 'wss:'].includes(url.protocol) && url.origin !== origen) externas.push(url.origin);
  });
  const p = await ctx.newPage();
  p.on('pageerror', e => errores.push(e.message));
  p.setDefaultTimeout(5000);
  t.after(async () => {
    try {
      assert.deepEqual(errores, [], 'Errores de la aplicación');
      assert.deepEqual(externas, [], 'Peticiones fuera del origen local');
    } finally { await ctx.close(); }
  });
  return ensayo(p, ctx);
}

const boton = (p, nombre) => p.getByRole('button', { name: nombre });
const siguiente = p => boton(p, /^(siguiente|continuar|avanzar)/i).click();
const volver = p => boton(p, /^(atrás|volver|anterior|retroceder)/i).click();
const nav = p => p.getByRole('navigation');
const desconocido = p => boton(p, /no (?:lo )?s[eé]|no estoy segur/i);

async function sinPatente(p) {
  const nombre = /patente|matrícula|turbo/i;
  for (const role of ['textbox', 'spinbutton', 'combobox', 'checkbox', 'radio', 'switch', 'button']) {
    await expect(p.getByRole(role, { name: nombre })).toHaveCount(0);
  }
  await expect(p.getByPlaceholder(nombre)).toHaveCount(0);
}
async function paso(p, numero) {
  await expect(p.getByText(new RegExp('(?:paso\\s*)?' + numero + '\\s*(?:de|/)\\s*4', 'i')).first()).toBeVisible();
  await expect(nav(p)).toHaveCount(0);
  await sinPatente(p);
}

async function comenzar(p) {
  await p.goto(origen);
  await paso(p, 1);
  for (const nombre of [/auto\s*\/?\s*suv/i, /camioneta/i, /furgón/i, /camión liviano/i]) {
    await expect(boton(p, nombre)).toBeVisible();
  }
  await boton(p, /furgón/i).click();
  await siguiente(p);
  await paso(p, 2);
}

const campo = (p, texto) => p.getByLabel(texto);
async function tablero(p) {
  await siguiente(p);
  await paso(p, 3);
  await expect(p.getByText(/\btrip\b/i).first()).toBeVisible();
  await expect(p.getByText(/kilometraje total|kilómetros totales|odómetro|cuentakilómetros/i).first()).toBeVisible();
}

async function desconozcoTablero(p) {
  const opciones = desconocido(p);
  assert.ok(await opciones.count() > 0, 'El tablero debe admitir información desconocida');
  for (const b of await opciones.all()) await b.click();
}

async function consumo(p) {
  await siguiente(p);
  await paso(p, 4);
  await expect(boton(p, /conozco mi rendimiento|sé (?:mi|cuántos)/i)).toBeVisible();
  await expect(boton(p, /tablero.*(?:consumo|muestra)/i)).toBeVisible();
  await desconocido(p).click();
}
async function terminar(p) {
  await boton(p, /^(guardar|terminar|finalizar|listo|comenzar|ir a inicio)/i).click();
  await expect(nav(p)).toBeVisible();
  for (const nombre of ['Inicio', 'Combustible', 'Historial', 'Vehículo']) {
    await expect(boton(nav(p), new RegExp('^' + nombre + '$', 'i'))).toBeVisible();
  }
}
async function altaSinDatos(p) {
  await comenzar(p);
  await tablero(p);
  await desconozcoTablero(p);
  await consumo(p);
  await terminar(p);
}

async function registros(p, coleccion) {
  return p.evaluate(async nombre => {
    const solicitar = r => new Promise((ok, error) => {
      r.onsuccess = () => ok(r.result);
      r.onerror = () => error(r.error);
    });
    const bd = await solicitar(indexedDB.open('medicion.v1'));
    try { return await solicitar(bd.transaction(nombre).objectStore(nombre).getAll()); }
    finally { bd.close(); }
  }, coleccion);
}

function verificarDesconocido(v) {
  assert.equal(v.tipoVehiculo, 'furgon');
  assert.match(v.alias, /^veh-\d+$/);
  assert.equal(v.porDefecto.kmL.valor, null, 'El rendimiento desconocido debe seguir faltante, incluso frente a cero');
  assert.equal(v.porDefecto.kmL.procedencia.clase, 'faltante');
  assert.equal(v.resolucionOdometroKm, null);
  assert.equal(v.resolucionTripKm, null);
}

test('cuatro pasos, barra oculta, campos opcionales y rendimiento faltante en IndexedDB', t =>
  enTelefono(t, async p => {
    await altaSinDatos(p);
    const vehiculos = await registros(p, 'vehiculos');
    assert.equal(vehiculos.length, 1);
    verificarDesconocido(vehiculos[0]);
    assert.equal(vehiculos[0].perfil.motor, null);
    await expect(p.getByText(/mi vehículo/i).first()).toBeVisible();
    for (const nombre of [/iniciar (?:un )?viaje/i, /registrar (?:una )?recarga/i, /mis viajes/i]) {
      await expect(boton(p, nombre)).toBeVisible();
    }
    await p.reload();
    await expect(nav(p)).toBeVisible();
    assert.deepEqual(await registros(p, 'vehiculos'), vehiculos);
  }));

test('retroceder y recargar conservan el motor escrito y distinguen TRIP decimal de odómetro entero', t =>
  enTelefono(t, async p => {
    await comenzar(p);
    await campo(p, /marca/i).fill('Marca de prueba');
    await campo(p, /modelo/i).fill('Modelo de prueba');
    await campo(p, /año/i).fill('2019');
    const motor = campo(p, /motor|cilindrada/i);
    await motor.fill('1.6');
    await volver(p);
    await paso(p, 1);
    await siguiente(p); // Debe recordar el furgón sin volver a seleccionarlo.
    await paso(p, 2);
    await expect(campo(p, /marca/i)).toHaveValue('Marca de prueba');
    await expect(campo(p, /modelo/i)).toHaveValue('Modelo de prueba');
    await expect(campo(p, /año/i)).toHaveValue('2019');
    await expect(motor).toHaveValue('1.6');
    await tablero(p);
    const trip = p.getByRole('group', { name: /tu TRIP muestra decimales/i });
    const odometro = p.getByRole('group', { name: /y el kilometraje total/i });
    const decimal = boton(trip, /sí, con decimal/i);
    const entero = boton(odometro, /solo enteros/i);
    await decimal.click();
    await entero.click();
    await consumo(p);
    await volver(p);
    await paso(p, 3);
    await expect(decimal).toHaveAttribute('aria-pressed', 'true');
    await expect(entero).toHaveAttribute('aria-pressed', 'true');
    await siguiente(p);
    await paso(p, 4);
    await terminar(p);
    await p.reload();
    await boton(nav(p), /^vehículo$/i).click();
    await expect(p.getByText('1.6', { exact: true })).toBeVisible();
    const [v] = await registros(p, 'vehiculos');
    assert.equal(v.perfil.marca, 'Marca de prueba');
    assert.equal(v.perfil.modelo, 'Modelo de prueba');
    assert.equal(v.perfil.anio, 2019);
    assert.equal(v.perfil.motor, '1.6');
    assert.equal(v.perfil.trip, 'decimal');
    assert.equal(v.resolucionTripKm, 0.1);
    assert.equal(v.perfil.odometro, 'entero');
    assert.equal(v.resolucionOdometroKm, 1);
  }));

async function descargarRespaldo(p) {
  const [d] = await Promise.all([p.waitForEvent('download'), p.locator('[data-respaldo-exportar]').click()]);
  return JSON.parse(readFileSync(await d.path(), 'utf8'));
}

async function abrirHistorial(p) {
  await boton(nav(p), /^historial$/i).click();
}
async function restaurarDesdeAlta(p, copia) {
  await p.goto(origen);
  await paso(p, 1);
  await boton(p, /restaurar una copia de seguridad/i).click();
  await p.locator('[data-respaldo-importar]').setInputFiles({
    name: 'respaldo-ficticio.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(copia)),
  });
  await expect(p.locator('[data-resultado-importar]')).toContainText(/Importado: [1-9]\d* nuevos/);
  await boton(p, /^ir al inicio$/i).click();
  await expect(nav(p)).toBeVisible();
  await p.reload();
  await expect(nav(p)).toBeVisible();
}

async function guardarTrip(p, momento, valor) {
  const lectura = p.locator('[data-lectura="' + momento + '-trip"]');
  await lectura.getByRole('textbox').fill(String(valor));
  await boton(lectura, /^guardar lectura$/i).click();
  await expect(lectura.getByText(/guardado:/i)).toBeVisible();
}

test('sin red completa un viaje ficticio y una recarga parcial y restaura ambos en un dispositivo vacío', t =>
  enTelefono(t, async (p, ctx) => {
    await p.goto(origen);
    await p.evaluate(() => navigator.serviceWorker.ready.then(() => true));
    await p.reload();
    await p.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
    await ctx.setOffline(true);
    await p.reload();
    await altaSinDatos(p);
    await boton(p, /iniciar (?:un )?viaje/i).click();
    await p.getByText('Más opciones', { exact: true }).click();
    await boton(p, /simulación \(ficticia\)/i).click();
    await boton(p, /^iniciar viaje$/i).click();
    await guardarTrip(p, 'inicial', 18.5);
    await boton(p, /^finalizar viaje$/i).click();
    await guardarTrip(p, 'final', 43.5);
    await boton(nav(p), /^inicio$/i).click();
    await boton(p, /registrar recarga/i).click();
    await campo(p, /^litros/i).fill('7,5');
    await campo(p, /^precio por litro/i).fill('1200');
    await campo(p, /^kilometraje total/i).fill('14525');
    await expect(boton(p, /^parcial$/i)).toHaveAttribute('aria-pressed', 'true');
    await boton(p, /^guardar recarga$/i).click();
    await expect(p.locator('[data-cargas] li')).toHaveCount(1);
    const cargas = await registros(p, 'cargas');
    const viajes = await registros(p, 'viajes');
    const vehiculos = await registros(p, 'vehiculos');
    assert.equal(viajes.length, 1);
    assert.equal(viajes[0].estado, 'cerrado');
    assert.equal(viajes[0].uso, 'simulacion');
    assert.ok(viajes[0].fin);
    assert.equal(viajes[0].lecturas.inicial.trip.valor, 18.5);
    assert.equal(viajes[0].lecturas.final.trip.valor, 43.5);
    assert.equal(cargas.length, 1);
    assert.equal(cargas[0].vehiculoId, vehiculos[0].id);
    assert.equal(cargas[0].litros, 7.5);
    assert.equal(cargas[0].odometro, 14525);
    assert.equal(cargas[0].lleno, false);
    assert.equal(cargas[0].totalClp, 9000);
    assert.equal(viajes[0].vehiculoId, vehiculos[0].id);
    verificarDesconocido(vehiculos[0]);
    await p.reload();
    await expect(nav(p)).toBeVisible();
    assert.equal(await p.evaluate(() => navigator.onLine), false);
    assert.deepEqual(await registros(p, 'viajes'), viajes);
    assert.deepEqual(await registros(p, 'cargas'), cargas);
    await abrirHistorial(p);
    const copia = await descargarRespaldo(p);
    assert.deepEqual(copia.cargas, cargas);
    assert.deepEqual(copia.viajes, viajes);
    assert.deepEqual(copia.vehiculos, vehiculos);
    await enTelefono(t, async limpio => {
      await restaurarDesdeAlta(limpio, copia);
      assert.deepEqual(await registros(limpio, 'vehiculos'), vehiculos);
      assert.deepEqual(await registros(limpio, 'viajes'), viajes);
      assert.deepEqual(await registros(limpio, 'cargas'), cargas);
    });
  }));

test('importa respaldo anterior y conserva su sello histórico sin recalcularlo', t =>
  enTelefono(t, async p => {
    await restaurarDesdeAlta(p, anterior);
    await comprobarAnterior(p);
  }));

async function comprobarAnterior(p) {
  await abrirHistorial(p);
  await expect(p.locator('[data-viaje="viaje-001"]')).toBeVisible();
  const exportado = await descargarRespaldo(p);
  assert.deepEqual(exportado.viajes, anterior.viajes);
  assert.equal(exportado.vehiculos[0].porDefecto.kmL.valor, 12.4);
  assert.deepEqual(exportado.presupuestos, anterior.presupuestos);
  assert.equal(sha256(exportado.presupuestos[0].datos), anterior.presupuestos[0].sha256);
}
test('un dispositivo con IndexedDB anterior abre Inicio sin repetir el alta y puede exportar sus originales', t =>
  enTelefono(t, async p => {
    // Abrir solo un documento del mismo origen, antes de que la aplicación pueda inicializarse.
    await p.route(origen + '/preparar', r => r.fulfill({ contentType: 'text/html', body: '<title>Dispositivo de prueba</title>' }));
    await p.goto(origen + '/preparar');
    await p.evaluate(async copia => {
      const apertura = indexedDB.open('medicion.v1', 1);
      apertura.onupgradeneeded = () => {
        for (const nombre of ['vehiculos', 'presupuestos', 'viajes', 'cargas', 'fotos', 'ajustes']) {
          apertura.result.createObjectStore(nombre, { keyPath: 'id' });
        }
      };
      const bd = await new Promise((ok, error) => {
        apertura.onsuccess = () => ok(apertura.result);
        apertura.onerror = () => error(apertura.error);
      });
      try {
        const tx = bd.transaction(['vehiculos', 'presupuestos', 'viajes'], 'readwrite');
        for (const nombre of ['vehiculos', 'presupuestos', 'viajes']) {
          for (const registro of copia[nombre]) tx.objectStore(nombre).add(registro);
        }
        await new Promise((ok, error) => {
          tx.oncomplete = ok; tx.onabort = () => error(tx.error);
        });
      } finally { bd.close(); }
    }, anterior);
    await p.goto(origen);
    await expect(nav(p)).toBeVisible();
    await comprobarAnterior(p);
  }));
