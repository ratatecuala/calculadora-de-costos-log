/**
 * Importación de respaldo con poco espacio (hallazgo de Codex) y auditoría de GPT sobre e8f6db3: el
 * controlador único de `importacion.ts` controla cada etapa con su plazo, no deja escrituras tardías ni
 * duplicadas, no permite reintentos mientras el resultado es incierto, reconcilia (también al reabrir) y
 * siempre termina con un mensaje veraz en español. Datos ficticios; almacén en memoria con fallos inyectados.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AlmacenExclusivo, AlmacenMemoria, ErrorAlmacen, MENSAJE_SIN_ESPACIO, type Desenlace, type Escritura } from '../src/medicion/almacen';
import {
  ControlImportacion,
  huellaRegistro,
  MENSAJE_ANTERIOR_COMPLETA,
  MENSAJE_ANTERIOR_NADA,
  MENSAJE_INCIERTO_UI,
  MENSAJE_INCONSISTENTE,
  MENSAJE_MARCA_GRANDE,
  MENSAJE_MARCA_ILEGIBLE,
  MAX_MARCA_BYTES,
  escribirMarca,
  leerMarca,
  MENSAJE_LECTURA,
  MENSAJE_LECTURA_PLAZO,
  MENSAJE_PREPARACION_PLAZO,
  MENSAJE_RECARGA,
  MENSAJE_SIN_MARCA,
  mensajeErrorImportacion,
  resumir,
  type Marcas,
  type Plazos,
} from '../src/medicion/importacion';
import { exportarRespaldo } from '../src/medicion/repositorio';
import { carga, T0, vehiculo } from './medicion-fixtures';

const PL: Plazos = { lectura: 1000, preparacion: 1000, escritura: 1000, recarga: 1000, reconciliacion: 1000 };
const nunca = <T,>() => new Promise<T>(() => {});

class MarcasMemoria implements Marcas {
  v: string | null = null;
  falla = false;
  leer = () => this.v;
  escribir = (x: string) => {
    if (this.falla) throw new DOMException('x', 'QuotaExceededError');
    this.v = x;
  };
  borrar = () => {
    this.v = null;
  };
}

/** Almacén en memoria con lote y lecturas controlables (las lecturas de IndexedDB esperan a la escritura). */
class AlmacenControlado extends AlmacenMemoria {
  lote: ((e: Escritura[]) => Promise<void>) | null = null;
  lotes = 0;
  lecturas: Promise<void> | null = null;
  override async obtener<T>(c: Parameters<AlmacenMemoria['obtener']>[0], id: string): Promise<T | null> {
    if (this.lecturas) await this.lecturas;
    return super.obtener<T>(c, id);
  }
  override async listar<T>(c: Parameters<AlmacenMemoria['listar']>[0]): Promise<T[]> {
    if (this.lecturas) await this.lecturas;
    return super.listar<T>(c);
  }
  override async guardarLote(e: Escritura[]): Promise<void> {
    this.lotes++;
    return this.lote ? this.lote(e) : super.guardarLote(e);
  }
  /** Escribe de verdad (para simular un commit tardío). */
  escribirYa(e: Escritura[]) {
    return super.guardarLote(e);
  }
}

async function copia(): Promise<string> {
  const origen = new AlmacenMemoria();
  await origen.guardar('vehiculos', vehiculo());
  return JSON.stringify(await exportarRespaldo(origen, T0));
}

function preparar() {
  const a = new AlmacenControlado();
  const marcas = new MarcasMemoria();
  const c = new ControlImportacion(PL, marcas);
  const recargas = { n: 0 };
  const recargar = async () => {
    recargas.n++;
  };
  return { a, marcas, c, recargas, recargar };
}
const resultado = (c: ControlImportacion) => {
  const e = c.obtener();
  return e.fase === 'libre' ? e.resultado : null;
};

describe('importación por etapas: siempre termina con un mensaje veraz', () => {
  beforeEach(() => vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] }));
  afterEach(() => vi.useRealTimers());

  it('normal: importa, recarga, borra la marca y libera', async () => {
    const { a, marcas, c, recargas, recargar } = preparar();
    await c.importarArchivo(a, copia, recargar);
    expect(resultado(c)).toMatchObject({ tipo: 'importado', texto: 'Importado: 1 nuevos, 0 actualizados, 0 sin cambios.' });
    expect(recargas.n).toBe(1);
    expect(marcas.v).toBeNull();
    expect(c.ocupado()).toBe(false);
    expect(await a.listar('vehiculos')).toHaveLength(1);
  });

  it('sin espacio confirmado por el almacén: mensaje en español, nada escrito, sin marca', async () => {
    const { a, marcas, c, recargar } = preparar();
    a.lote = () => Promise.reject(new ErrorAlmacen(MENSAJE_SIN_ESPACIO, 'sin_espacio'));
    await c.importarArchivo(a, copia, recargar);
    expect(resultado(c)).toMatchObject({ tipo: 'error', texto: MENSAJE_SIN_ESPACIO });
    expect(marcas.v).toBeNull();
    expect(await a.listar('vehiculos')).toEqual([]);
  });

  it('un error repetido se vuelve a anunciar (número nuevo)', async () => {
    const { a, c, recargar } = preparar();
    a.lote = () => Promise.reject(new ErrorAlmacen(MENSAJE_SIN_ESPACIO, 'sin_espacio'));
    await c.importarArchivo(a, copia, recargar);
    const n1 = resultado(c)!.n;
    await c.importarArchivo(a, copia, recargar);
    expect(resultado(c)!.n).toBe(n1 + 1);
    expect(a.lotes).toBe(2);
  });

  it('lectura del archivo colgada: vence su plazo, nada escrito y se libera', async () => {
    const { a, c, recargar } = preparar();
    const p = c.importarArchivo(a, nunca, recargar);
    expect(c.obtener()).toEqual({ fase: 'en_curso', etapa: 'lectura' });
    await vi.advanceTimersByTimeAsync(PL.lectura);
    await p;
    expect(resultado(c)).toMatchObject({ tipo: 'error', texto: MENSAJE_LECTURA_PLAZO });
    expect(a.lotes).toBe(0);
  });

  it('lectura fallida y respaldo inválido', async () => {
    const { a, c, recargar } = preparar();
    await c.importarArchivo(a, () => Promise.reject(new DOMException('x', 'NotReadableError')), recargar);
    expect(resultado(c)!.texto).toBe(MENSAJE_LECTURA);
    await c.importarArchivo(a, async () => '{}', recargar);
    expect(resultado(c)!.texto).toMatch(/^Respaldo inválido, no se importó nada/);
  });

  it('preparación colgada: vence su plazo y la GUARDIA impide la escritura tardía cuando la preparación sigue', async () => {
    const { a, marcas, c, recargar } = preparar();
    let soltar!: () => void;
    a.lecturas = new Promise<void>((r) => (soltar = r));
    const p = c.importarArchivo(a, copia, recargar);
    await vi.advanceTimersByTimeAsync(PL.preparacion);
    await p;
    expect(resultado(c)).toMatchObject({ tipo: 'error', texto: MENSAJE_PREPARACION_PLAZO });
    a.lecturas = null;
    soltar(); // la preparación abandonada termina y llega a la escritura…
    await vi.advanceTimersByTimeAsync(10);
    expect(a.lotes).toBe(0); // …pero la guardia no la deja entrar
    expect(marcas.v).toBeNull();
    expect(await a.listar('vehiculos')).toEqual([]);
  });

  it('sin espacio ni para la marca: no se escribe nada', async () => {
    const { a, marcas, c, recargar } = preparar();
    marcas.falla = true;
    await c.importarArchivo(a, copia, recargar);
    expect(resultado(c)!.texto).toBe(MENSAJE_SIN_MARCA);
    expect(a.lotes).toBe(0);
  });

  it('escrito, pero la recarga falla o vence: se dice que quedó guardada', async () => {
    const { a, c } = preparar();
    await c.importarArchivo(a, copia, () => Promise.reject(new Error('x')));
    expect(resultado(c)).toMatchObject({ tipo: 'importado' });
    expect(resultado(c)!.texto).toContain(MENSAJE_RECARGA);
    const b = preparar();
    const p = b.c.importarArchivo(b.a, copia, nunca);
    await hasta(() => b.c.obtener().fase === 'en_curso' && (b.c.obtener() as { etapa: string }).etapa === 'recarga');
    await vi.advanceTimersByTimeAsync(PL.recarga);
    await p;
    expect(resultado(b.c)!.texto).toMatch(/^Importado: 1 nuevos.*la pantalla no se pudo actualizar/);
    expect(resultado(b.c)!.texto).not.toMatch(/no se escribió nada|No se importó nada/);
  });

  it('lecturas del estado anterior colgadas: vence el plazo antes de escribir, sin marca ni escritura', async () => {
    const { a, marcas, c, recargar } = preparar();
    let soltar!: () => void;
    // La preparación termina; las lecturas del estado anterior (resumir) se cuelgan.
    a.lote = null;
    const obtener = a.obtener.bind(a);
    // Solo se cuelga la lectura del vehículo por id, que hace `resumir` (la preparación lista colecciones).
    a.obtener = (async (col: Parameters<typeof obtener>[0], id: string) => {
      if (col === 'vehiculos') await new Promise<void>((r) => (soltar = r));
      return obtener(col, id);
    }) as typeof a.obtener;
    const p = c.importarArchivo(a, copia, recargar);
    await hasta(() => soltar !== undefined);
    await vi.advanceTimersByTimeAsync(PL.preparacion);
    await p;
    expect(resultado(c)!.texto).toBe(MENSAJE_PREPARACION_PLAZO);
    expect(marcas.v).toBeNull();
    expect(a.lotes).toBe(0);
    soltar();
    await vi.advanceTimersByTimeAsync(10);
    expect(a.lotes).toBe(0);
  });
});

/** Espera real (sin avanzar el reloj falso) a que el cifrado y las lecturas terminen. */
async function hasta(cond: () => boolean) {
  for (let i = 0; i < 2000 && !cond(); i++) await new Promise((r) => setImmediate(r));
  expect(cond()).toBe(true);
}

describe('estado incierto: bloqueo, reconciliación y desenlace tardío', () => {
  beforeEach(() => vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] }));
  afterEach(() => vi.useRealTimers());

  function incierto() {
    const ctx = preparar();
    let resolverDesenlace!: (d: Desenlace) => void;
    const desenlace = new Promise<Desenlace>((r) => (resolverDesenlace = r));
    let lote: Escritura[] = [];
    ctx.a.lote = (e) => {
      lote = e;
      // Las lecturas de reconciliación esperan a la transacción, como en IndexedDB.
      ctx.a.lecturas = nunca();
      return Promise.reject(new ErrorAlmacen('x', 'incierto', null, desenlace));
    };
    return { ...ctx, resolverDesenlace, lote: () => lote };
  }

  it('queda incierto: bloquea reintentos y otras escrituras; la reconciliación vencida no afirma nada', async () => {
    const { a, marcas, c, recargar } = incierto();
    await c.importarArchivo(a, copia, recargar);
    expect(c.obtener()).toEqual({ fase: 'incierto', texto: MENSAJE_INCIERTO_UI });
    expect(c.ocupado()).toBe(true);
    expect(marcas.v).not.toBeNull(); // para reconciliar al reabrir
    await c.importarArchivo(a, copia, recargar); // segundo intento: ignorado
    expect(a.lotes).toBe(1);
    const app = new AlmacenExclusivo(a, c.ocupado);
    await expect(app.guardar('cargas', { id: 'c1' })).rejects.toMatchObject({ motivo: 'ocupado' });
    c.olvidar(); // cambiar de pantalla no suelta el bloqueo
    expect(c.obtener().fase).toBe('incierto');
    await vi.advanceTimersByTimeAsync(PL.reconciliacion);
    expect(c.obtener().fase).toBe('incierto');
  });

  it('commit tardío: el evento final confirma → importado, recarga y libera', async () => {
    const { a, marcas, c, recargas, recargar, resolverDesenlace, lote } = incierto();
    await c.importarArchivo(a, copia, recargar);
    await a.escribirYa(lote());
    resolverDesenlace('confirmada');
    await hasta(() => !c.ocupado());
    expect(resultado(c)).toMatchObject({ tipo: 'importado' });
    expect(recargas.n).toBe(1);
    expect(marcas.v).toBeNull();
  });

  it('abort tardío: el evento final confirma → nada escrito, libera y se puede reintentar', async () => {
    const { a, c, recargar, resolverDesenlace } = incierto();
    await c.importarArchivo(a, copia, recargar);
    resolverDesenlace('abortada');
    await hasta(() => !c.ocupado());
    expect(resultado(c)).toMatchObject({ tipo: 'error' });
    expect(resultado(c)!.texto).toMatch(/no se importó nada/);
    a.lote = null;
    a.lecturas = null;
    await c.importarArchivo(a, copia, recargar);
    expect(resultado(c)).toMatchObject({ tipo: 'importado' });
  });

  it('«Comprobar de nuevo»: completa si está lo importado, nada si está exactamente lo anterior', async () => {
    const { a, c, recargar, lote } = incierto();
    await c.importarArchivo(a, copia, recargar);
    a.lecturas = null;
    await a.escribirYa(lote());
    await c.comprobar(a);
    expect(resultado(c)!.texto).toMatch(/la comprobación encontró la copia completa/);
    const b = incierto();
    await b.c.importarArchivo(b.a, copia, b.recargar);
    b.a.lecturas = null;
    await b.c.comprobar(b.a);
    expect(resultado(b.c)!.texto).toMatch(/encontró todo como estaba antes: no se importó nada/);
  });

  it('un registro que no es ni el anterior ni el importado: CUARENTENA persistente (no libera, conserva la marca)', async () => {
    const { a, marcas, c, recargar } = incierto();
    await c.importarArchivo(a, copia, recargar);
    a.lecturas = null;
    await a.escribirYa([{ coleccion: 'vehiculos', registro: vehiculo({ capacidadEstanqueL: 99 }) }]);
    await c.comprobar(a);
    const e = c.obtener();
    expect(e.fase).toBe('cuarentena');
    expect((e as { diagnostico: string[] }).diagnostico.join(' ')).toMatch(/1 con otro contenido/);
    expect(c.ocupado()).toBe(true);
    expect(marcas.v).not.toBeNull();
    c.olvidar();
    await c.importarArchivo(a, copia, recargar);
    expect(c.obtener().fase).toBe('cuarentena');
    await expect(new AlmacenExclusivo(a, c.ocupado).guardar('cargas', { id: 'c' })).rejects.toMatchObject({ motivo: 'ocupado' });
  });

  it('un almacén que falla sin informar el desenlace se trata como incierto y se reconcilia', async () => {
    const { a, c, recargar } = preparar();
    a.lote = () => Promise.reject(new DOMException('Internal error', 'UnknownError'));
    await c.importarArchivo(a, copia, recargar);
    await hasta(() => !c.ocupado());
    expect(resultado(c)!.texto).toMatch(/encontró todo como estaba antes: no se importó nada/);
  });
});

describe('reapertura con una importación sin confirmar', () => {
  async function conMarca(escribir: 'todo' | 'nada' | 'parte' | 'otro') {
    const a = new AlmacenMemoria();
    const previo = vehiculo({ editadoEl: '2026-11-19T09:00:00.000-03:00' });
    await a.guardar('vehiculos', previo); // v-1 existía: el import lo actualiza
    const esc: Escritura[] = [
      { coleccion: 'vehiculos', registro: vehiculo({ capacidadEstanqueL: 50 }) },
      { coleccion: 'vehiculos', registro: vehiculo({ id: 'v-2', alias: 'veh-002' }) },
    ];
    const resumen = await resumir(a, esc);
    if (escribir === 'todo') await a.guardarLote(esc);
    if (escribir === 'parte') await a.guardarLote(esc.slice(1));
    if (escribir === 'otro') await a.guardar('vehiculos', vehiculo({ capacidadEstanqueL: 70 }));
    const marcas = new MarcasMemoria();
    marcas.v = escribirMarca(resumen, T0);
    const c = new ControlImportacion(PL, marcas);
    let recargas = 0;
    await c.revisarAlAbrir(a, async () => {
      recargas++;
    });
    return { c, marcas, recargas };
  }

  it('completa o nada (rollback demostrado con el estado anterior): borra la marca y libera', async () => {
    const t = await conMarca('todo');
    expect(resultado(t.c)!.texto).toBe(MENSAJE_ANTERIOR_COMPLETA);
    expect(t.recargas).toBe(1);
    expect(t.marcas.v).toBeNull();
    const n = await conMarca('nada');
    expect(resultado(n.c)!.texto).toBe(MENSAJE_ANTERIOR_NADA);
    expect(n.marcas.v).toBeNull();
  });

  it('parcial o contenido inesperado: cuarentena, sin liberar ni borrar la marca', async () => {
    for (const caso of ['parte', 'otro'] as const) {
      const t = await conMarca(caso);
      expect(t.c.obtener()).toMatchObject({ fase: 'cuarentena', texto: MENSAJE_INCONSISTENTE });
      expect(t.c.ocupado()).toBe(true);
      expect(t.marcas.v).not.toBeNull();
    }
  });

  it('marca corrupta, con otra forma o imposible de leer: cuarentena (no se libera en silencio)', async () => {
    for (const v of ['{roto', JSON.stringify({ resumen: [] }), JSON.stringify({ v: 1, r: [['vehiculos', 'v-1', null, 'xyz']] }), JSON.stringify({ v: 1, r: [['otra', 'v-1', null, 'a'.repeat(32)]] })]) {
      const m = new MarcasMemoria();
      m.v = v;
      const c = new ControlImportacion(PL, m);
      await c.revisarAlAbrir(new AlmacenMemoria(), async () => {});
      expect(c.obtener()).toMatchObject({ fase: 'cuarentena', texto: MENSAJE_MARCA_ILEGIBLE });
      expect(m.v).toBe(v);
    }
    const m = new MarcasMemoria();
    m.leer = () => {
      throw new DOMException('denegado', 'SecurityError');
    };
    const c = new ControlImportacion(PL, m);
    await c.revisarAlAbrir(new AlmacenMemoria(), async () => {});
    expect(c.obtener().fase).toBe('cuarentena');
  });

  it('sin marca no hace nada', async () => {
    const c = new ControlImportacion(PL, new MarcasMemoria());
    await c.revisarAlAbrir(new AlmacenMemoria(), async () => {});
    expect(c.obtener()).toEqual({ fase: 'libre', resultado: null });
  });

  it('recomprobar en cuarentena solo libera con una reconciliación fundada', async () => {
    const t = await conMarca('otro');
    const a = new AlmacenMemoria();
    await t.c.recomprobar(a, async () => {}); // el almacén vacío no es ni el estado anterior ni el importado
    expect(t.c.obtener().fase).toBe('cuarentena');
  });
});

describe('huellas y tamaño de la marca', () => {
  it('fotos del mismo tamaño y tipo pero distinto contenido tienen huellas distintas; el orden de claves no importa', async () => {
    const f1 = { id: 'f', blob: new Blob([new Uint8Array([1, 2, 3])], { type: 'image/jpeg' }) };
    const f2 = { id: 'f', blob: new Blob([new Uint8Array([1, 2, 4])], { type: 'image/jpeg' }) };
    expect(await huellaRegistro(f1)).not.toBe(await huellaRegistro(f2));
    expect(await huellaRegistro({ a: 1, b: { c: 2, d: 3 } })).toBe(await huellaRegistro({ b: { d: 3, c: 2 }, a: 1 }));
    expect(await huellaRegistro({ id: 'p', sello: 'x' })).not.toBe(await huellaRegistro({ id: 'p', sello: 'y' }));
    expect(await huellaRegistro(null)).toBeNull();
    expect(await huellaRegistro({ id: 'p' })).toMatch(/^[0-9a-f]{32}$/);
  });

  it('la marca es compacta (sin copiar los datos): en el peor caso caben 8.000 registros en MAX_MARCA_BYTES', async () => {
    const h = 'f'.repeat(32);
    // Peor caso: colección de nombre más largo, ids UUID y todos con estado anterior.
    const resumen = Array.from({ length: 8000 }, () => ({ coleccion: 'presupuestos' as const, id: crypto.randomUUID(), antes: h, despues: h }));
    const marca = escribirMarca(resumen, T0);
    expect(marca.length).toBeLessThan(MAX_MARCA_BYTES);
    expect(leerMarca(marca)).toHaveLength(8000);
    // Un registro grande (foto de 2 MB) ocupa lo mismo que uno pequeño en la marca.
    const foto = { id: 'f', blob: new Blob([new Uint8Array(2 * 1024 * 1024)], { type: 'image/jpeg' }) };
    const [r] = await resumir(new AlmacenMemoria(), [{ coleccion: 'fotos', registro: foto }]);
    expect(escribirMarca([r!], T0).length).toBeLessThan(200);
  });

  it('una importación cuya marca supera el límite se rechaza antes de escribir', async () => {
    const a = new AlmacenControlado();
    const marcas = new MarcasMemoria();
    const c = new ControlImportacion({ ...PL, preparacion: 60_000 }, marcas);
    const origen = new AlmacenMemoria();
    await origen.guardar('vehiculos', vehiculo());
    const r = await exportarRespaldo(origen, T0);
    // Respaldo con muchas cargas ficticias válidas.
    const base = carga(T0, 30, 1000, false, { vehiculoId: 'v-1' });
    r.cargas = Array.from({ length: 20_000 }, () => ({ ...base, id: crypto.randomUUID() }));
    await c.importarArchivo(a, async () => JSON.stringify(r), async () => {});
    expect(resultado(c)!.texto).toBe(MENSAJE_MARCA_GRANDE);
    expect(a.lotes).toBe(0); // la guardia lo detuvo antes de la transacción
    expect(await a.listar('cargas')).toEqual([]); // …pero no escribió nada
    expect(marcas.v).toBeNull();
  }, 30_000);
});

describe('conflictos y navegación', () => {
  it('conflictos sobreviven al desmontaje; «tomar lo más reciente» con poco espacio responde; olvidar al navegar', async () => {
    const a = new AlmacenControlado();
    await a.guardar('vehiculos', vehiculo({ editadoEl: '2026-11-20T09:00:00.000-03:00' }));
    const origen = new AlmacenMemoria();
    await origen.guardar('vehiculos', vehiculo({ editadoEl: '2026-11-21T09:00:00.000-03:00', capacidadEstanqueL: 55 }));
    const texto = JSON.stringify(await exportarRespaldo(origen, T0));
    const c = new ControlImportacion(PL, new MarcasMemoria());
    await c.importarArchivo(a, async () => texto, async () => {});
    expect(c.obtener().fase).toBe('conflictos');
    expect(c.ocupado()).toBe(false);
    a.lote = () => Promise.reject(new ErrorAlmacen(MENSAJE_SIN_ESPACIO, 'sin_espacio'));
    await c.tomarMasRecientes(a, async () => {});
    expect(resultado(c)!.texto).toBe(MENSAJE_SIN_ESPACIO);
    c.olvidar();
    expect(c.obtener()).toEqual({ fase: 'libre', resultado: null });
  });

  it('mensajeErrorImportacion: errores técnicos sin inglés', () => {
    expect(mensajeErrorImportacion(new DOMException('Internal', 'UnknownError'))).toMatch(/^No se pudo guardar la copia/);
    expect(mensajeErrorImportacion({ code: 22 })).toBe(MENSAJE_SIN_ESPACIO);
    expect(mensajeErrorImportacion('x')).toMatch(/^No se pudo guardar la copia/);
  });
});
