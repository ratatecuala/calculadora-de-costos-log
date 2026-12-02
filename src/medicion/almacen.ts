/**
 * Almacenamiento LOCAL de la herramienta (D-2): IndexedDB en el navegador, detrás de una interfaz con un
 * adaptador en memoria para las pruebas (no se agregan dependencias). Base propia `medicion.v1`, separada
 * del almacenamiento de la app comercial. Nada sale del dispositivo: sin red, sin Supabase.
 */

export const NOMBRE_BD = 'medicion.v1';
export const COLECCIONES = ['vehiculos', 'presupuestos', 'viajes', 'cargas', 'fotos', 'ajustes'] as const;
export type Coleccion = (typeof COLECCIONES)[number];

export interface Almacen {
  listar<T>(coleccion: Coleccion): Promise<T[]>;
  obtener<T>(coleccion: Coleccion, id: string): Promise<T | null>;
  /** Inserta o reemplaza por `id`. Las reglas de inmutabilidad están en `repositorio.ts`. */
  guardar<T extends { id: string }>(coleccion: Coleccion, registro: T): Promise<void>;
  borrar(coleccion: Coleccion, id: string): Promise<void>;
  borrarTodo(): Promise<void>;
  /**
   * Escribe varios registros en UNA transacción: o se escriben todos o ninguno (importación de respaldo).
   */
  guardarLote(escrituras: Escritura[]): Promise<void>;
}

export interface Escritura {
  coleccion: Coleccion;
  registro: { id: string };
}

/** Adaptador en memoria (pruebas). Copia profunda al entrar y salir, como IndexedDB. */
export class AlmacenMemoria implements Almacen {
  private datos = new Map<Coleccion, Map<string, unknown>>(COLECCIONES.map((c) => [c, new Map()]));

  private col(c: Coleccion): Map<string, unknown> {
    const m = this.datos.get(c);
    if (!m) throw new Error(`Colección desconocida: ${c}`);
    return m;
  }
  async listar<T>(c: Coleccion): Promise<T[]> {
    return [...this.col(c).values()].map((x) => copia(x) as T);
  }
  async obtener<T>(c: Coleccion, id: string): Promise<T | null> {
    const x = this.col(c).get(id);
    return x === undefined ? null : (copia(x) as T);
  }
  async guardar<T extends { id: string }>(c: Coleccion, r: T): Promise<void> {
    this.col(c).set(r.id, copia(r));
  }
  async borrar(c: Coleccion, id: string): Promise<void> {
    this.col(c).delete(id);
  }
  async borrarTodo(): Promise<void> {
    for (const m of this.datos.values()) m.clear();
  }
  /** Todo o nada: se prepara una copia, se aplica completa y solo entonces reemplaza al estado actual. */
  async guardarLote(escrituras: Escritura[]): Promise<void> {
    const nuevo = new Map<Coleccion, Map<string, unknown>>([...this.datos].map(([c, m]) => [c, new Map(m)]));
    for (const e of escrituras) {
      const m = nuevo.get(e.coleccion);
      if (!m) throw new Error(`Colección desconocida: ${e.coleccion}`);
      m.set(e.registro.id, copia(e.registro));
    }
    this.datos = nuevo;
  }
}

/** `structuredClone` conserva los Blob (fotos) igual que IndexedDB. */
function copia<T>(x: T): T {
  return structuredClone(x);
}

/** Adaptador IndexedDB (navegador). */
export class AlmacenIndexedDB implements Almacen {
  private constructor(private readonly bd: IDBDatabase) {}

  static abrir(nombre: string = NOMBRE_BD): Promise<AlmacenIndexedDB> {
    return new Promise((resolve, reject) => {
      if (typeof indexedDB === 'undefined') {
        reject(new Error('Este navegador no permite guardar datos locales (IndexedDB).'));
        return;
      }
      const req = indexedDB.open(nombre, 1);
      req.onupgradeneeded = () => {
        const bd = req.result;
        for (const c of COLECCIONES) if (!bd.objectStoreNames.contains(c)) bd.createObjectStore(c, { keyPath: 'id' });
      };
      req.onsuccess = () => resolve(new AlmacenIndexedDB(req.result));
      req.onerror = () => reject(req.error ?? new Error('No se pudo abrir el almacenamiento local.'));
      req.onblocked = () => reject(new Error('El almacenamiento local está bloqueado por otra pestaña.'));
    });
  }

  private tx<R>(c: Coleccion, modo: IDBTransactionMode, op: (s: IDBObjectStore) => IDBRequest<R> | null): Promise<R | undefined> {
    return new Promise((resolve, reject) => {
      const t = this.bd.transaction(c, modo);
      const req = op(t.objectStore(c));
      let res: R | undefined;
      if (req) req.onsuccess = () => (res = req.result);
      t.oncomplete = () => resolve(res);
      t.onerror = () => reject(t.error ?? new Error('Error de almacenamiento local.'));
      t.onabort = () => reject(t.error ?? new Error('Operación de almacenamiento cancelada (¿sin espacio?).'));
    });
  }

  async listar<T>(c: Coleccion): Promise<T[]> {
    return ((await this.tx(c, 'readonly', (s) => s.getAll())) ?? []) as T[];
  }
  async obtener<T>(c: Coleccion, id: string): Promise<T | null> {
    return ((await this.tx(c, 'readonly', (s) => s.get(id))) ?? null) as T | null;
  }
  async guardar<T extends { id: string }>(c: Coleccion, r: T): Promise<void> {
    await this.tx(c, 'readwrite', (s) => s.put(r));
  }
  async borrar(c: Coleccion, id: string): Promise<void> {
    await this.tx(c, 'readwrite', (s) => s.delete(id));
  }
  async borrarTodo(): Promise<void> {
    for (const c of COLECCIONES) await this.tx(c, 'readwrite', (s) => s.clear());
  }
  /**
   * Una sola transacción `readwrite` sobre todas las colecciones afectadas: si una escritura falla, se aborta
   * entera. La promesa SIEMPRE termina (hallazgo de Codex: con poco espacio la importación podía quedar sin
   * respuesta): si la transacción no termina en `plazoMs`, se aborta (IndexedDB garantiza que no se escribió
   * nada); si ya estaba confirmándose y no se puede abortar, se espera otro plazo y se informa que el
   * resultado es incierto. Los errores llegan como `ErrorAlmacen`, con un mensaje para la persona.
   */
  guardarLote(escrituras: Escritura[], plazoMs: number = PLAZO_LOTE_MS): Promise<void> {
    if (!escrituras.length) return Promise.resolve();
    const cols = [...new Set(escrituras.map((e) => e.coleccion))];
    return new Promise((resolve, reject) => {
      let terminado = false;
      let reloj: ReturnType<typeof setTimeout> | undefined;
      const terminar = (fn: () => void) => {
        if (terminado) return;
        terminado = true;
        if (reloj !== undefined) clearTimeout(reloj);
        fn();
      };
      const fallar = (err: unknown) => terminar(() => reject(errorDeImportacion(err)));
      let t: IDBTransaction;
      try {
        t = this.bd.transaction(cols, 'readwrite');
      } catch (err) {
        fallar(err);
        return;
      }
      t.oncomplete = () => terminar(resolve);
      t.onerror = (ev) => {
        const err = (ev?.target as IDBRequest | null)?.error ?? t.error;
        // Al abortarse, cada petición pendiente avisa con AbortError; la causa real llega en `onabort` (t.error).
        if ((err as { name?: unknown } | null)?.name === 'AbortError') return;
        fallar(err);
      };
      t.onabort = () => fallar(t.error);
      reloj = setTimeout(() => {
        if (terminado) return;
        try {
          t.abort();
        } catch {
          // Ya se estaba confirmando: no se puede deshacer. Se espera otro plazo antes de declarar incertidumbre.
          reloj = setTimeout(() => terminar(() => reject(new ErrorAlmacen(MENSAJE_INCIERTO, 'incierto'))), plazoMs);
          return;
        }
        // Abortada antes de confirmarse: IndexedDB no escribió nada.
        terminar(() => reject(new ErrorAlmacen(MENSAJE_PLAZO, 'plazo')));
      }, plazoMs);
      try {
        for (const e of escrituras) t.objectStore(e.coleccion).put(e.registro);
      } catch (err) {
        try {
          t.abort();
        } catch {
          /* ya abortada */
        }
        fallar(err);
      }
    });
  }
}

/** Plazo para que una importación termine antes de abortarla (con poco espacio, Android puede no responder). */
export const PLAZO_LOTE_MS = 30_000;

export type MotivoErrorAlmacen = 'sin_espacio' | 'plazo' | 'incierto' | 'otro';

/** Error del almacenamiento local con un mensaje en español para la persona y la causa técnica aparte. */
export class ErrorAlmacen extends Error {
  constructor(
    message: string,
    readonly motivo: MotivoErrorAlmacen,
    readonly causa?: unknown,
  ) {
    super(message);
    this.name = 'ErrorAlmacen';
  }
}

export const MENSAJE_SIN_ESPACIO = 'No hay espacio suficiente en este dispositivo para importar la copia. No se importó nada. Libera espacio y vuelve a intentarlo.';
export const MENSAJE_PLAZO = 'El dispositivo no terminó de guardar la copia a tiempo (puede faltar espacio). No se importó nada. Libera espacio y vuelve a intentarlo.';
export const MENSAJE_INCIERTO = 'El dispositivo sigue sin confirmar la importación. Cierra y vuelve a abrir la herramienta: la copia quedará completa o no estará (nunca a medias).';
export const MENSAJE_FALLO = 'No se pudo guardar la copia en este dispositivo. No se importó nada.';

/** ¿El error es por falta de espacio? (`QuotaExceededError`, también con el código heredado 22). */
export function esSinEspacio(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { name?: unknown; code?: unknown; message?: unknown };
  return e.name === 'QuotaExceededError' || e.code === 22 || (typeof e.message === 'string' && /quota|disk is full|no space/i.test(e.message));
}

function errorDeImportacion(err: unknown): ErrorAlmacen {
  if (err instanceof ErrorAlmacen) return err;
  if (esSinEspacio(err)) return new ErrorAlmacen(MENSAJE_SIN_ESPACIO, 'sin_espacio', err);
  return new ErrorAlmacen(MENSAJE_FALLO, 'otro', err);
}

/** Pide almacenamiento persistente (el navegador puede negarlo). `null` si no existe la API. */
export async function pedirPersistencia(): Promise<boolean | null> {
  try {
    if (typeof navigator === 'undefined' || !navigator.storage?.persist) return null;
    if (await navigator.storage.persisted?.()) return true;
    return await navigator.storage.persist();
  } catch {
    return null;
  }
}
