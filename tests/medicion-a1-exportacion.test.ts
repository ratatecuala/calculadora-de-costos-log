/**
 * Auditoría independiente de Codex sobre 9a0d505, F02: exportar devuelve un resultado TIPADO. Solo un archivo
 * guardado y verificado en Documentos cuenta como copia recuperable; una descarga del navegador o un envío
 * desde un temporal quedan «por confirmar»; un temporal con el envío cancelado no guardó nada. La fecha de la
 * última copia se anota leyendo los ajustes guardados (sin pisar un cambio concurrente). Sin red ni Android:
 * los plugins de Capacitor se sustituyen.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const fs = vi.hoisted(() => ({
  documentos: 'ok' as 'ok' | 'falla' | 'tamano',
  cache: 'ok' as 'ok' | 'falla',
  compartir: 'ok' as 'ok' | 'cancelado' | 'falla',
  escritos: [] as string[],
}));

vi.mock('@capacitor/filesystem', () => ({
  Directory: { Documents: 'DOCUMENTS', Cache: 'CACHE' },
  Encoding: { UTF8: 'utf8' },
  Filesystem: {
    async writeFile(o: { path: string; directory: string; data: string }) {
      if (o.directory === 'DOCUMENTS' && fs.documentos === 'falla') throw new Error('sin permiso');
      if (o.directory === 'CACHE' && fs.cache === 'falla') throw new Error('sin espacio');
      fs.escritos.push(`${o.directory}:${o.path}`);
      return { uri: `file:///${o.directory}/${o.path}` };
    },
    async stat(o: { path: string }) {
      return { size: fs.documentos === 'tamano' ? 1 : new TextEncoder().encode(contenidoDe(o.path)).length };
    },
  },
}));
vi.mock('@capacitor/share', () => ({
  Share: {
    async share() {
      if (fs.compartir === 'cancelado') throw new Error('Share canceled');
      if (fs.compartir === 'falla') throw new Error('No Activity found');
    },
  },
}));

const CONTENIDO = '{"ñandú":"€"}';
function contenidoDe(_ruta: string) {
  return CONTENIDO;
}

import { AlmacenMemoria } from '../src/medicion/almacen';
import { AJUSTES_INICIALES, type Ajustes } from '../src/medicion/modelo';
import { anotarUltimaCopia } from '../src/medicion/pantallas/Historial';
import { guardarArchivoNativo } from '../src/medicion/plataforma';
import { descargar, puertoExportacion } from '../src/medicion/ui';

/** DOM mínimo para el aviso de exportación (las pruebas corren en Node). */
const avisos: string[] = [];
beforeEach(() => {
  avisos.length = 0;
  fs.documentos = 'ok';
  fs.cache = 'ok';
  fs.compartir = 'ok';
  fs.escritos = [];
  const el = {
    dataset: {} as Record<string, string>,
    set textContent(t: string) {
      avisos.push(t);
    },
    setAttribute() {},
    remove() {},
    className: '',
  };
  vi.stubGlobal('window', { setTimeout: () => 0, clearTimeout: () => {} });
  vi.stubGlobal('document', { querySelector: () => null, createElement: () => el, body: { appendChild() {} } });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('F02: guardarArchivoNativo distingue escritura verificada, temporal y envío', () => {
  it('Documentos verificado y envío resuelto', async () => {
    expect(await guardarArchivoNativo('a.json', CONTENIDO)).toEqual({ documentos: 'Documentos/Medición/a.json', compartir: 'resuelto' });
  });
  it('Documentos verificado y envío cancelado: la copia en Documentos sigue valiendo', async () => {
    fs.compartir = 'cancelado';
    expect(await guardarArchivoNativo('a.json', CONTENIDO)).toEqual({ documentos: 'Documentos/Medición/a.json', compartir: 'cancelado' });
  });
  it('Documentos con tamaño distinto: no cuenta como guardado; se usa el temporal', async () => {
    fs.documentos = 'tamano';
    expect(await guardarArchivoNativo('a.json', CONTENIDO)).toEqual({ documentos: null, compartir: 'resuelto' });
    expect(fs.escritos).toContain('CACHE:exportacion/a.json');
  });
  it('sin Documentos ni temporal: error', async () => {
    fs.documentos = 'falla';
    fs.cache = 'falla';
    await expect(guardarArchivoNativo('a.json', CONTENIDO)).rejects.toThrow();
  });
});

describe('F02: descargar devuelve un resultado tipado y siempre avisa', () => {
  beforeEach(() => vi.spyOn(puertoExportacion, 'nativo').mockReturnValue(true));

  const casos: [string, () => void, string][] = [
    ['Documentos verificado', () => {}, 'guardado'],
    ['Documentos verificado, envío cancelado', () => (fs.compartir = 'cancelado'), 'guardado'],
    ['solo temporal, envío resuelto', () => (fs.documentos = 'falla'), 'por_confirmar'],
    ['solo temporal, envío cancelado', () => ((fs.documentos = 'falla'), (fs.compartir = 'cancelado')), 'cancelado'],
    ['solo temporal, envío con error', () => ((fs.documentos = 'falla'), (fs.compartir = 'falla')), 'error'],
    ['nada se pudo escribir', () => ((fs.documentos = 'falla'), (fs.cache = 'falla')), 'error'],
  ];
  for (const [nombre, preparar, tipo] of casos) {
    it(`app: ${nombre} → ${tipo}`, async () => {
      preparar();
      const r = await descargar('respaldo.json', CONTENIDO, 'application/json');
      expect(r.tipo).toBe(tipo);
      expect(avisos).toEqual([r.texto]);
      if (tipo !== 'guardado') expect(r.texto).not.toMatch(/^Guardado en/);
    });
  }

  it('navegador: la descarga solo queda SOLICITADA (por confirmar), nunca «guardada»', async () => {
    vi.spyOn(puertoExportacion, 'nativo').mockReturnValue(false);
    const pedido = vi.spyOn(puertoExportacion, 'descargarNavegador').mockImplementation(() => {});
    const r = await descargar('viajes.csv', 'a;b', 'text/csv');
    expect(pedido).toHaveBeenCalledWith('viajes.csv', 'a;b', 'text/csv');
    expect(r).toMatchObject({ tipo: 'por_confirmar' });
    vi.spyOn(puertoExportacion, 'descargarNavegador').mockImplementation(() => {
      throw new Error('bloqueado');
    });
    expect((await descargar('viajes.csv', 'a;b', 'text/csv')).tipo).toBe('error');
  });
});

describe('F02: anotar la fecha de la copia', () => {
  it('lee los ajustes guardados en ese momento: no pisa un cambio concurrente', async () => {
    const a = new AlmacenMemoria();
    const enPantalla: Ajustes = { ...structuredClone(AJUSTES_INICIALES), editadoEl: '2026-12-01T10:00:00.000-03:00' };
    await a.guardar('ajustes', enPantalla);
    // Otro cambio guardado después de pintar la pantalla:
    await a.guardar('ajustes', { ...enPantalla, recordatorioCopiaDias: 7, editadoEl: '2026-12-01T10:05:00.000-03:00' });
    await anotarUltimaCopia(a, '2026-12-01T10:10:00.000-03:00');
    const g = await a.obtener<Ajustes>('ajustes', 'ajustes');
    expect(g).toMatchObject({ recordatorioCopiaDias: 7, ultimaCopia: '2026-12-01T10:10:00.000-03:00' });
  });
  it('sin ajustes guardados parte de los iniciales; si guardar falla, rechaza (la pantalla lo informa aparte)', async () => {
    const a = new AlmacenMemoria();
    await anotarUltimaCopia(a, '2026-12-01T10:10:00.000-03:00');
    expect(await a.obtener<Ajustes>('ajustes', 'ajustes')).toMatchObject({ ultimaCopia: '2026-12-01T10:10:00.000-03:00', recordatorioCopiaDias: null });
    vi.spyOn(a, 'guardar').mockRejectedValue(new DOMException('lleno', 'QuotaExceededError'));
    await expect(anotarUltimaCopia(a, '2026-12-02T10:00:00.000-03:00')).rejects.toThrow();
  });
});
