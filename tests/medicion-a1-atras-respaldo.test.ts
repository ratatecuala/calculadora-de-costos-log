/**
 * Hallazgos de Codex tras aprobar las APK de A1 (candidato 1a4ea72), reproducidos sin teléfono:
 * 1. Atrás nativo del paso 4 al 3 del alta: `MainActivity` no atendía el Atrás (Capacitor 8 sin plugin App),
 *    así que Android cerraba la app en vez de retroceder un paso.
 * 2. Importar un respaldo con poco espacio: `guardarLote` podía no terminar nunca (sin respuesta visible) y,
 *    si fallaba, entregaba el error técnico del navegador en inglés.
 * Sin red, sin navegador y sin dependencias nuevas; IndexedDB se simula con una transacción falsa.
 */
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as almacen from '../src/medicion/almacen';
import * as atras from '../src/medicion/atras';

const java = readFileSync(new URL('../android/app/src/main/java/app/medicion/privada/MainActivity.java', import.meta.url), 'utf8');

describe('Atrás nativo (A1-03)', () => {
  it('MainActivity intercepta el Atrás y se lo ofrece a la herramienta antes de dejar salir a Android', () => {
    expect(java).toMatch(/getOnBackPressedDispatcher\(\)\.addCallback\(/);
    expect(java).toMatch(/new OnBackPressedCallback\(true\)/);
    expect(java).toMatch(/evaluateJavascript\(CONSULTA_ATRAS/);
    expect(java).toMatch(/window\.medicionAtras\(\)===true/);
    // Solo un `true` estricto retiene el Atrás; cualquier otra respuesta (null, error, sin cargar) deja salir.
    expect(java).toMatch(/if \(!"true"\.equals\(respuesta\)\) salir\(\);/);
    expect(java).toMatch(/setEnabled\(false\);\s*getOnBackPressedDispatcher\(\)\.onBackPressed\(\);\s*setEnabled\(true\);/);
  });

  describe('secuencia del alta: paso 4 → 3 → 2 → 1 → cancelar → Inicio → aviso → salir', () => {
    beforeEach(() => atras.reiniciarAtras?.());

    it('cada Atrás retrocede un paso; en Inicio avisa y solo el segundo Atrás sale', () => {
      expect(typeof atras.atenderAtras).toBe('function');
      // Modelo de App.tsx y Alta.tsx: el alta (montada después) se consulta primero.
      const app = { alta: true, tab: 'vehiculo' as string };
      let paso = 3; // «Paso 4 de 4»
      const avisos: string[] = [];
      atras.alPedirSalida(() => avisos.push('Pulsa Atrás otra vez para salir'));
      atras.registrarAtras({
        current: () => {
          if (app.alta) return false;
          if (app.tab !== 'inicio') {
            app.tab = 'inicio';
            return true;
          }
          return false;
        },
      });
      const quitarAlta = atras.registrarAtras({
        current: () => {
          if (paso > 0) {
            paso -= 1;
            return true;
          }
          app.alta = false; // onCancelar
          return true;
        },
      });
      const t0 = 1_000_000;
      expect(atras.atenderAtras(t0)).toBe(true);
      expect(paso).toBe(2); // paso 4 → 3
      expect(atras.atenderAtras(t0)).toBe(true);
      expect(atras.atenderAtras(t0)).toBe(true);
      expect(paso).toBe(0);
      expect(atras.atenderAtras(t0)).toBe(true);
      expect(app.alta).toBe(false);
      quitarAlta();
      expect(atras.atenderAtras(t0)).toBe(true);
      expect(app.tab).toBe('inicio');
      expect(avisos).toEqual([]);
      // Inicio: primer Atrás avisa y retiene; segundo, dentro del plazo, deja salir a Android.
      expect(atras.atenderAtras(t0)).toBe(true);
      expect(avisos).toHaveLength(1);
      expect(atras.atenderAtras(t0 + atras.PLAZO_SALIDA_MS - 1)).toBe(false);
      // Pasado el plazo vuelve a avisar en vez de salir.
      expect(atras.atenderAtras(t0 + 10 * atras.PLAZO_SALIDA_MS)).toBe(true);
      expect(atras.atenderAtras(t0 + 10 * atras.PLAZO_SALIDA_MS + 1)).toBe(false);
      expect(avisos).toHaveLength(2);
    });

    it('si una pantalla atiende el Atrás, se desarma la salida pendiente', () => {
      let abierta = false;
      atras.registrarAtras({ current: () => (abierta ? ((abierta = false), true) : false) });
      expect(atras.atenderAtras(0)).toBe(true); // aviso
      abierta = true;
      expect(atras.atenderAtras(1)).toBe(true); // cierra la pantalla, no sale
      expect(atras.atenderAtras(2)).toBe(true); // vuelve a avisar
    });
  });
});

// ---------- Importación con poco espacio: transacción IndexedDB simulada ----------

type Fase = 'colgada' | 'sin_espacio_al_confirmar' | 'sin_espacio_en_put' | 'confirmandose' | 'ok';

function bdFalsa(fase: Fase, registro: { abortos: number; escritos: unknown[] }) {
  const quota = new DOMException('The serialized value is too large / disk is full', 'QuotaExceededError');
  return {
    transaction() {
      let estado: 'activa' | 'confirmandose' | 'terminada' = fase === 'confirmandose' ? 'confirmandose' : 'activa';
      const t: Record<string, unknown> & { error: DOMException | null } = {
        error: null,
        objectStore: () => ({
          put: (r: unknown) => {
            registro.escritos.push(r);
            const req = { error: null as DOMException | null };
            if (fase === 'sin_espacio_en_put') {
              req.error = quota;
              queueMicrotask(() => {
                (t.onerror as ((ev: unknown) => void) | undefined)?.({ target: req });
                t.error = quota;
                (t.onabort as (() => void) | undefined)?.();
              });
            }
            return req;
          },
        }),
        abort: () => {
          if (estado !== 'activa') throw new DOMException('The transaction has finished.', 'InvalidStateError');
          estado = 'terminada';
          registro.abortos++;
          registro.escritos.length = 0;
          queueMicrotask(() => (t.onabort as (() => void) | undefined)?.());
        },
      };
      if (fase === 'sin_espacio_al_confirmar') {
        setTimeout(() => {
          t.error = quota;
          registro.escritos.length = 0;
          (t.onabort as (() => void) | undefined)?.();
        }, 10);
      }
      if (fase === 'ok') setTimeout(() => (t.oncomplete as () => void)(), 10);
      return t;
    },
  };
}

function almacenFalso(fase: Fase) {
  const registro = { abortos: 0, escritos: [] as unknown[] };
  const Clase = almacen.AlmacenIndexedDB as unknown as new (bd: unknown) => almacen.AlmacenIndexedDB;
  return { a: new Clase(bdFalsa(fase, registro)), registro };
}

const LOTE: almacen.Escritura[] = [{ coleccion: 'vehiculos', registro: { id: 'v1' } }];
const PLAZO = almacen.PLAZO_LOTE_MS ?? 30_000;

/** Ejecuta `guardarLote` y avanza el reloj falso; devuelve cómo terminó (o 'pendiente' si no terminó). */
type Estado = { ok: true } | { error: unknown } | 'pendiente';
async function resultadoTras(p: Promise<void>, ms: number): Promise<Estado> {
  let estado = 'pendiente' as Estado;
  p.then(
    () => (estado = { ok: true }),
    (error: unknown) => (estado = { error }),
  );
  await vi.advanceTimersByTimeAsync(ms);
  return estado;
}

describe('importación con almacenamiento insuficiente: siempre hay respuesta', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('una transacción que nunca termina se aborta al vencer el plazo y no escribe nada', async () => {
    const { a, registro } = almacenFalso('colgada');
    const r = await resultadoTras(a.guardarLote(LOTE), PLAZO + 1);
    expect(r).not.toBe('pendiente');
    const error = (r as { error: unknown }).error;
    expect(error).toBeInstanceOf(almacen.ErrorAlmacen);
    expect((error as almacen.ErrorAlmacen).motivo).toBe('plazo');
    expect((error as Error).message).toMatch(/No se importó nada/);
    expect(registro.abortos).toBe(1);
    expect(registro.escritos).toEqual([]);
  });

  it('sin espacio al confirmar: mensaje en español, nada escrito', async () => {
    const { a, registro } = almacenFalso('sin_espacio_al_confirmar');
    const r = await resultadoTras(a.guardarLote(LOTE), 50);
    const error = (r as { error: unknown }).error as almacen.ErrorAlmacen;
    expect(error).toBeInstanceOf(almacen.ErrorAlmacen);
    expect(error.motivo).toBe('sin_espacio');
    expect(error.message).toBe(almacen.MENSAJE_SIN_ESPACIO);
    expect(error.message).not.toMatch(/quota|disk|serialized/i);
    expect(registro.escritos).toEqual([]);
  });

  it('sin espacio en la escritura (error de la petición y luego abort): un solo rechazo, en español', async () => {
    const { a } = almacenFalso('sin_espacio_en_put');
    const r = await resultadoTras(a.guardarLote(LOTE), 50);
    expect(((r as { error: unknown }).error as almacen.ErrorAlmacen).motivo).toBe('sin_espacio');
  });

  it('si ya se estaba confirmando, no se puede abortar: se espera otro plazo y se informa que es incierto', async () => {
    const { a, registro } = almacenFalso('confirmandose');
    const p = a.guardarLote(LOTE);
    expect(await resultadoTras(p, PLAZO + 1)).toBe('pendiente');
    const r = await resultadoTras(p, PLAZO);
    const error = (r as { error: unknown }).error as almacen.ErrorAlmacen;
    expect(error.motivo).toBe('incierto');
    expect(error.message).toMatch(/nunca a medias/);
    expect(registro.abortos).toBe(0);
  });

  it('una importación normal termina bien y no deja el reloj vivo', async () => {
    const { a } = almacenFalso('ok');
    expect(await resultadoTras(a.guardarLote(LOTE), 50)).toEqual({ ok: true });
    expect(vi.getTimerCount()).toBe(0);
  });

  it('reconoce la falta de espacio por nombre, código heredado o mensaje', () => {
    expect(almacen.esSinEspacio(new DOMException('x', 'QuotaExceededError'))).toBe(true);
    expect(almacen.esSinEspacio({ code: 22 })).toBe(true);
    expect(almacen.esSinEspacio(new Error('Encountered full disk while opening backing store'))).toBe(false);
    expect(almacen.esSinEspacio(new Error('disk is full'))).toBe(true);
    expect(almacen.esSinEspacio(new DOMException('x', 'AbortError'))).toBe(false);
    expect(almacen.esSinEspacio(null)).toBe(false);
  });
});
