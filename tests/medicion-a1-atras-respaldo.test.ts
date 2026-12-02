/**
 * Hallazgos de Codex tras aprobar las APK de A1 (candidato 1a4ea72) y auditoría de GPT sobre e8f6db3,
 * reproducidos sin teléfono:
 * 1. Atrás nativo: `MainActivity` no atendía el Atrás (Capacitor 8 sin plugin App) y Android cerraba la app
 *    desde el paso 4 del alta. Aquí: el contrato del lado nativo, la decisión en JS (bloqueos, errores,
 *    desarme, reloj monotónico) y, si hay JDK, la prueba JVM de MainActivity/ControlAtras con stubs.
 * 2. Escritura de una importación con poco espacio (`guardarLote`): siempre termina, pero solo afirma
 *    «nada escrito» con el evento `abort` de IndexedDB y «escrito» con `complete`; sin evento, «incierto»
 *    con desenlace tardío. IndexedDB se simula con una transacción controlable.
 */
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as almacen from '../src/medicion/almacen';
import * as atras from '../src/medicion/atras';

const leer = (r: string) => readFileSync(new URL(`../${r}`, import.meta.url), 'utf8');
const java = leer('android/app/src/main/java/app/medicion/privada/MainActivity.java');
const control = leer('android/app/src/main/java/app/medicion/privada/ControlAtras.java');
const hayJavac = spawnSync('javac', ['-version']).status === 0;

describe('Atrás nativo (A1-03): lado Android', () => {
  it('MainActivity registra un OnBackPressedCallback y delega en ControlAtras', () => {
    expect(java).toMatch(/new OnBackPressedCallback\(true\)/);
    expect(java).toMatch(/getOnBackPressedDispatcher\(\)\.addCallback\(this, callback\)/);
    expect(java).toMatch(/atras\.alPulsar\(\)/);
    expect(java).toMatch(/callback\.setEnabled\(false\);\s*getOnBackPressedDispatcher\(\)\.onBackPressed\(\);\s*callback\.setEnabled\(true\);/);
    expect(java).toMatch(/web\.evaluateJavascript\(js, respuesta::accept\)/);
    expect(java).toMatch(/atras\.alReanudar\(\)/);
  });

  it('ControlAtras consulta window.medicionAtras y distingue atendido, salir, ausente y error', () => {
    expect(control).toContain("if(typeof window.medicionAtras!=='function')return 'ausente'");
    expect(control).toContain("return window.medicionAtras()===true?'atendido':'salir'");
    expect(control).toContain("catch(e){return 'error';}");
    expect(control).not.toMatch(/^import android/m); // sin Android: probable en JVM
  });

  it.skipIf(!hayJavac)('MainActivity + ControlAtras en JVM con stubs de androidx/Capacitor (scripts/android-a1/atras-jvm)', () => {
    const r = spawnSync('bash', ['scripts/android-a1/atras-jvm/ejecutar.sh'], { encoding: 'utf8' });
    expect(r.stdout).toContain('Resultado: todo OK');
    expect(r.status).toBe(0);
  });
});

describe('Atrás nativo (A1-03): decisión en la herramienta', () => {
  beforeEach(() => atras.reiniciarAtras());

  /** Modelo de App.tsx (vista en referencia) y Alta.tsx (paso en referencia, cancelación una sola vez). */
  function montar(paso: number, conCancelar: boolean) {
    const app = { alta: true, tab: 'vehiculo', restaurando: false };
    const alta = { paso, cancelada: false };
    const avisos: string[] = [];
    atras.alPedirSalida(() => avisos.push('Pulsa Atrás otra vez para salir'));
    atras.registrarAtras({
      current: () => {
        if (app.restaurando) {
          app.restaurando = false;
          return true;
        }
        if (app.alta) {
          app.alta = false;
          return true;
        }
        if (app.tab !== 'inicio') {
          app.tab = 'inicio';
          return true;
        }
        return false;
      },
    });
    const quitarAlta = atras.registrarAtras({
      current: () => {
        if (alta.paso > 0) {
          alta.paso -= 1;
          return true;
        }
        if (conCancelar && !alta.cancelada) {
          alta.cancelada = true;
          app.alta = false;
          return true;
        }
        return false;
      },
    });
    return { app, alta, avisos, quitarAlta };
  }

  it('paso 4 → 3 → 2 → 1 → cancelar → Inicio → aviso → salir', () => {
    const m = montar(3, true);
    const t0 = 1_000;
    expect(atras.atenderAtras(t0)).toBe(true);
    expect(m.alta.paso).toBe(2); // paso 4 → 3
    atras.atenderAtras(t0);
    atras.atenderAtras(t0);
    expect(m.alta.paso).toBe(0);
    expect(atras.atenderAtras(t0)).toBe(true);
    expect(m.app.alta).toBe(false);
    // Repetido mientras el alta se desmonta (aún registrada): no vuelve a cancelar, lo atiende la app.
    expect(atras.atenderAtras(t0)).toBe(true);
    expect(m.app.tab).toBe('inicio');
    m.quitarAlta();
    expect(m.avisos).toEqual([]);
    expect(atras.atenderAtras(t0)).toBe(true);
    expect(m.avisos).toHaveLength(1);
    expect(atras.atenderAtras(t0 + atras.PLAZO_SALIDA_MS - 1)).toBe(false);
  });

  it('alta inicial (sin Cancelar): en el paso 1 avisa; el segundo Atrás dentro del plazo sale, fuera del plazo vuelve a avisar', () => {
    const m = montar(0, false);
    m.app.alta = false; // primera vez: la app no tiene alta que cerrar (sin vehículo)
    m.app.tab = 'inicio';
    expect(atras.atenderAtras(100)).toBe(true);
    expect(atras.atenderAtras(100 + atras.PLAZO_SALIDA_MS)).toBe(true); // justo al vencer: avisa de nuevo
    expect(m.avisos).toHaveLength(2);
    expect(atras.atenderAtras(100 + atras.PLAZO_SALIDA_MS + 1)).toBe(false);
  });

  it('un reloj que retrocede no deja salir sin aviso', () => {
    const m = montar(0, false);
    m.app.alta = false;
    m.app.tab = 'inicio';
    expect(atras.atenderAtras(10_000)).toBe(true);
    expect(atras.atenderAtras(1_000)).toBe(true); // ahora < armado - plazo: se vuelve a avisar
    expect(m.avisos).toHaveLength(2);
  });

  it('navegar (o ir a segundo plano) desarma la salida pendiente', () => {
    const m = montar(0, false);
    m.app.alta = false;
    m.app.tab = 'inicio';
    expect(atras.atenderAtras(0)).toBe(true);
    atras.desarmarSalida(); // App.tsx lo hace al cambiar de pantalla; atras.ts al ocultarse la página
    expect(atras.atenderAtras(1)).toBe(true);
    expect(m.avisos).toHaveLength(2);
  });

  it('durante una importación (o sin confirmar) el Atrás se retiene con aviso y no navega', () => {
    const m = montar(3, true);
    const avisos: string[] = [];
    let ocupado = true;
    atras.fijarBloqueo(() => (ocupado ? 'Espera a que termine la importación de la copia' : null), (t) => avisos.push(t));
    expect(atras.atenderAtras(0)).toBe(true);
    expect(atras.atenderAtras(1)).toBe(true);
    expect(m.alta.paso).toBe(3);
    expect(avisos).toEqual(['Espera a que termine la importación de la copia', 'Espera a que termine la importación de la copia']);
    ocupado = false;
    expect(atras.atenderAtras(2)).toBe(true);
    expect(m.alta.paso).toBe(2);
  });

  it('un manejador que falla retiene el Atrás (nunca sale por un error)', () => {
    atras.registrarAtras({
      current: () => {
        throw new Error('fallo');
      },
    });
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(atras.atenderAtras(0)).toBe(true);
    expect(atras.atenderAtras(1)).toBe(true);
    err.mockRestore();
  });
});

// ---------- Escritura de la importación: transacción IndexedDB controlable ----------

type ModoAbort = 'normal' | 'silencioso' | 'lanza';
interface TxFalsa {
  error: DOMException | null;
  oncomplete?: () => void;
  onabort?: () => void;
  onerror?: (ev: unknown) => void;
  abortos: number;
  escritos: unknown[];
  completar(): void;
  abortarCon(e: DOMException): void;
  errorDePeticion(e: DOMException): void;
}
const quota = () => new DOMException('disk is full (simulado)', 'QuotaExceededError');

function almacenFalso(modoAbort: ModoAbort = 'normal') {
  let t: TxFalsa | null = null;
  const bd = {
    transaction() {
      const tx: TxFalsa = {
        error: null,
        abortos: 0,
        escritos: [],
        completar: () => tx.oncomplete?.(),
        abortarCon: (e) => {
          tx.error = e;
          tx.escritos.length = 0;
          tx.onabort?.();
        },
        errorDePeticion: (e) => tx.onerror?.({ target: { error: e } }),
      };
      Object.assign(tx, {
        objectStore: () => ({ put: (r: unknown) => (tx.escritos.push(r), {}) }),
        abort: () => {
          if (modoAbort === 'lanza') throw new DOMException('The transaction is finishing.', 'InvalidStateError');
          tx.abortos++;
          if (modoAbort === 'normal') queueMicrotask(() => tx.abortarCon(new DOMException('aborted', 'AbortError')));
        },
      });
      t = tx;
      return tx;
    },
  };
  const Clase = almacen.AlmacenIndexedDB as unknown as new (bd: unknown) => almacen.AlmacenIndexedDB;
  return { a: new Clase(bd), tx: () => t! };
}

const LOTE: almacen.Escritura[] = [{ coleccion: 'vehiculos', registro: { id: 'v1' } }];
const PLAZO = 1_000;
type Estado = { ok: true } | { error: unknown } | 'pendiente';

function seguir(p: Promise<void>) {
  const s = { estado: 'pendiente' as Estado };
  p.then(
    () => (s.estado = { ok: true }),
    (error: unknown) => (s.estado = { error }),
  );
  return s;
}
const motivo = (e: Estado) => ((e as { error: almacen.ErrorAlmacen }).error as almacen.ErrorAlmacen).motivo;

describe('guardarLote: siempre termina, y solo afirma lo que IndexedDB confirmó', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('colgada: al vencer el plazo pide abort, pero «nada escrito» se afirma recién con el evento abort', async () => {
    const { a, tx } = almacenFalso('normal');
    const s = seguir(a.guardarLote(LOTE, PLAZO));
    await vi.advanceTimersByTimeAsync(PLAZO - 1);
    expect(s.estado).toBe('pendiente');
    await vi.advanceTimersByTimeAsync(1);
    expect(tx().abortos).toBe(1);
    expect(motivo(s.estado)).toBe('plazo');
    expect(((s.estado as { error: Error }).error).message).toMatch(/no terminó de guardar la copia a tiempo.*No se importó nada/);
    // Un plazo vencido no se presenta como falta de espacio confirmada.
    expect(((s.estado as { error: Error }).error).message).not.toMatch(/No hay espacio/);
  });

  it('abort pedido pero sin evento abort: no afirma rollback; queda incierto y el evento tardío llega por «desenlace»', async () => {
    const { a, tx } = almacenFalso('silencioso');
    const s = seguir(a.guardarLote(LOTE, PLAZO));
    await vi.advanceTimersByTimeAsync(PLAZO);
    expect(tx().abortos).toBe(1);
    expect(s.estado).toBe('pendiente');
    await vi.advanceTimersByTimeAsync(PLAZO);
    expect(motivo(s.estado)).toBe('incierto');
    const err = (s.estado as { error: almacen.ErrorAlmacen }).error;
    expect(err.message).not.toMatch(/No se importó nada/);
    tx().abortarCon(new DOMException('aborted', 'AbortError'));
    await expect(err.desenlace).resolves.toBe('abortada');
  });

  it('commit tardío: abort imposible (ya confirmándose) → incierto; luego complete → desenlace «confirmada»', async () => {
    const { a, tx } = almacenFalso('lanza');
    const s = seguir(a.guardarLote(LOTE, PLAZO));
    await vi.advanceTimersByTimeAsync(2 * PLAZO);
    expect(motivo(s.estado)).toBe('incierto');
    tx().completar();
    await expect((s.estado as { error: almacen.ErrorAlmacen }).error.desenlace).resolves.toBe('confirmada');
  });

  it('commit justo antes del segundo plazo: se resuelve como escrito (sin incierto)', async () => {
    const { a, tx } = almacenFalso('lanza');
    const s = seguir(a.guardarLote(LOTE, PLAZO));
    await vi.advanceTimersByTimeAsync(PLAZO + 10);
    tx().completar();
    await vi.advanceTimersByTimeAsync(0);
    expect(s.estado).toEqual({ ok: true });
    expect(vi.getTimerCount()).toBe(0);
  });

  it('sin espacio al confirmar (abort con QuotaExceededError): mensaje en español, nada escrito', async () => {
    const { a, tx } = almacenFalso();
    const s = seguir(a.guardarLote(LOTE, PLAZO));
    tx().abortarCon(quota());
    await vi.advanceTimersByTimeAsync(0);
    expect(motivo(s.estado)).toBe('sin_espacio');
    expect(((s.estado as { error: Error }).error).message).toBe(almacen.MENSAJE_SIN_ESPACIO);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('error de petición: solo se guarda la causa; el desenlace espera el evento abort', async () => {
    const { a, tx } = almacenFalso();
    const s = seguir(a.guardarLote(LOTE, PLAZO));
    tx().errorDePeticion(quota());
    await vi.advanceTimersByTimeAsync(PLAZO - 1);
    expect(s.estado).toBe('pendiente');
    tx().abortarCon(new DOMException('aborted', 'AbortError'));
    await vi.advanceTimersByTimeAsync(0);
    expect(motivo(s.estado)).toBe('sin_espacio');
  });

  it('error de petición sin evento abort posterior: incierto (no se afirma «nada escrito»)', async () => {
    const { a, tx } = almacenFalso();
    const s = seguir(a.guardarLote(LOTE, PLAZO));
    tx().errorDePeticion(quota());
    await vi.advanceTimersByTimeAsync(PLAZO);
    expect(motivo(s.estado)).toBe('incierto');
  });

  it('AbortError de las peticiones pendientes no se toma como causa', async () => {
    const { a, tx } = almacenFalso();
    const s = seguir(a.guardarLote(LOTE, PLAZO));
    tx().errorDePeticion(new DOMException('aborted', 'AbortError'));
    tx().abortarCon(quota());
    await vi.advanceTimersByTimeAsync(0);
    expect(motivo(s.estado)).toBe('sin_espacio');
  });

  it('normal: complete resuelve y no deja relojes vivos', async () => {
    const { a, tx } = almacenFalso();
    const s = seguir(a.guardarLote(LOTE, PLAZO));
    tx().completar();
    await vi.advanceTimersByTimeAsync(0);
    expect(s.estado).toEqual({ ok: true });
    expect(vi.getTimerCount()).toBe(0);
  });

  it('reconoce la falta de espacio por nombre, código heredado o mensaje', () => {
    expect(almacen.esSinEspacio(quota())).toBe(true);
    expect(almacen.esSinEspacio({ code: 22 })).toBe(true);
    expect(almacen.esSinEspacio(new Error('disk is full'))).toBe(true);
    expect(almacen.esSinEspacio(new DOMException('x', 'AbortError'))).toBe(false);
    expect(almacen.esSinEspacio(null)).toBe(false);
  });
});

describe('AlmacenExclusivo: sin escrituras mientras la importación está ocupada', () => {
  it('rechaza guardar, borrar, borrarTodo y guardarLote; lee normalmente; el interno sigue disponible', async () => {
    const interno = new almacen.AlmacenMemoria();
    await interno.guardar('vehiculos', { id: 'v0' });
    let ocupado = true;
    const a = new almacen.AlmacenExclusivo(interno, () => ocupado);
    await expect(a.guardar('cargas', { id: 'c1' })).rejects.toMatchObject({ motivo: 'ocupado' });
    await expect(a.borrar('vehiculos', 'v0')).rejects.toMatchObject({ motivo: 'ocupado' });
    await expect(a.borrarTodo()).rejects.toMatchObject({ motivo: 'ocupado' });
    await expect(a.guardarLote([{ coleccion: 'cargas', registro: { id: 'c1' } }])).rejects.toMatchObject({ motivo: 'ocupado' });
    expect(await a.listar('vehiculos')).toEqual([{ id: 'v0' }]);
    expect(await interno.listar('cargas')).toEqual([]);
    ocupado = false;
    await a.guardar('cargas', { id: 'c1' });
    expect(await interno.listar('cargas')).toEqual([{ id: 'c1' }]);
  });
});
