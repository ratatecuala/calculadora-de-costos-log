/**
 * Importación de respaldo con poco espacio (hallazgo de Codex tras aprobar las APK de A1): la secuencia que
 * usa la pantalla siempre termina con un mensaje en español y nunca dice «no se escribió nada» si ya se
 * escribió. Datos ficticios; almacén en memoria con fallos inyectados.
 */
import { describe, expect, it } from 'vitest';
import { AlmacenMemoria, ErrorAlmacen, MENSAJE_FALLO, MENSAJE_SIN_ESPACIO, type Escritura } from '../src/medicion/almacen';
import { importarArchivo, importarRespaldo, MENSAJE_LECTURA, MENSAJE_RECARGA, mensajeErrorImportacion } from '../src/medicion/importacion';
import { exportarRespaldo, leerRespaldo } from '../src/medicion/repositorio';
import { T0, vehiculo } from './medicion-fixtures';

class AlmacenSinEspacio extends AlmacenMemoria {
  constructor(private readonly error: unknown) {
    super();
  }
  override async guardarLote(_e: Escritura[]): Promise<void> {
    throw this.error;
  }
}

async function copiaConUnVehiculo(): Promise<string> {
  const origen = new AlmacenMemoria();
  await origen.guardar('vehiculos', vehiculo());
  return JSON.stringify(await exportarRespaldo(origen, T0));
}

describe('importación: siempre hay una respuesta visible y veraz', () => {
  it('sin espacio (error crudo del navegador): mensaje en español y nada escrito', async () => {
    const a = new AlmacenSinEspacio(new DOMException('QuotaExceededError: disk is full', 'QuotaExceededError'));
    const r = await importarArchivo(a, async () => copiaConUnVehiculo(), async () => {});
    expect(r).toEqual({ tipo: 'error', texto: MENSAJE_SIN_ESPACIO });
    expect(await a.listar('vehiculos')).toEqual([]);
  });

  it('error del almacén ya traducido: se muestra tal cual', async () => {
    const a = new AlmacenSinEspacio(new ErrorAlmacen('El dispositivo no terminó de guardar la copia a tiempo. No se importó nada.', 'plazo'));
    const r = await importarArchivo(a, async () => copiaConUnVehiculo(), async () => {});
    expect(r.texto).toMatch(/a tiempo/);
  });

  it('otro error técnico del navegador no se muestra en inglés', async () => {
    const a = new AlmacenSinEspacio(new DOMException('Internal error committing transaction', 'UnknownError'));
    const r = await importarArchivo(a, async () => copiaConUnVehiculo(), async () => {});
    expect(r).toEqual({ tipo: 'error', texto: MENSAJE_FALLO });
  });

  it('no se pudo leer el archivo (también por falta de espacio)', async () => {
    const a = new AlmacenMemoria();
    expect(await importarArchivo(a, async () => Promise.reject(new DOMException('x', 'NotReadableError')), async () => {})).toEqual({ tipo: 'error', texto: MENSAJE_LECTURA });
    expect(await importarArchivo(a, async () => Promise.reject(new DOMException('x', 'QuotaExceededError')), async () => {})).toEqual({ tipo: 'error', texto: MENSAJE_SIN_ESPACIO });
  });

  it('respaldo inválido: se conserva el detalle de validación', async () => {
    const r = await importarArchivo(new AlmacenMemoria(), async () => '{}', async () => {});
    expect(r.tipo).toBe('error');
    expect(r.texto).toMatch(/^Respaldo inválido, no se importó nada/);
  });

  it('escritura confirmada pero falla el refresco: no se dice «no se escribió nada»', async () => {
    const a = new AlmacenMemoria();
    const r = await importarArchivo(a, async () => copiaConUnVehiculo(), async () => Promise.reject(new DOMException('x', 'QuotaExceededError')));
    expect(r.tipo).toBe('importado');
    expect(r.texto).toMatch(/^Importado: 1 nuevos/);
    expect(r.texto).toContain(MENSAJE_RECARGA);
    expect(r.texto).not.toMatch(/no se escribió nada|No se importó nada/);
    expect(await a.listar('vehiculos')).toHaveLength(1);
  });

  it('conflictos: se informan sin escribir y «tomar lo más reciente» con poco espacio también responde', async () => {
    const a = new AlmacenMemoria();
    await a.guardar('vehiculos', vehiculo({ editadoEl: '2026-11-20T09:00:00.000-03:00' }));
    const origen = new AlmacenMemoria();
    await origen.guardar('vehiculos', vehiculo({ editadoEl: '2026-11-21T09:00:00.000-03:00', capacidadEstanqueL: 55 }));
    const respaldo = leerRespaldo(JSON.stringify(await exportarRespaldo(origen, T0)));
    const r = await importarRespaldo(a, respaldo, false, async () => {});
    expect(r.tipo).toBe('conflictos');
    const lleno = new AlmacenSinEspacio({ name: 'QuotaExceededError' });
    await lleno.guardar('vehiculos', vehiculo({ editadoEl: '2026-11-20T09:00:00.000-03:00' }));
    expect(await importarRespaldo(lleno, respaldo, true, async () => {})).toEqual({ tipo: 'error', texto: MENSAJE_SIN_ESPACIO });
  });

  it('mensajeErrorImportacion: valores que no son Error', () => {
    expect(mensajeErrorImportacion('x')).toBe(MENSAJE_FALLO);
    expect(mensajeErrorImportacion(undefined)).toBe(MENSAJE_FALLO);
    expect(mensajeErrorImportacion({ code: 22 })).toBe(MENSAJE_SIN_ESPACIO);
  });
});
