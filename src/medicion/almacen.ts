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
   * Una sola transacción `readwrite` sobre todas las colecciones afectadas: todo o nada.
   *
   * La promesa siempre termina (hallazgo de Codex: con poco espacio podía quedar sin respuesta), pero solo
   * afirma un desenlace que IndexedDB confirmó con un evento final:
   * - `complete` → se resuelve (escrito);
   * - `abort` → se rechaza con `ErrorAlmacen` 'sin_espacio' | 'plazo' | 'otro' (no se escribió nada);
   * - sin evento final a tiempo → se rechaza con 'incierto'. Su `desenlace` se resuelve cuando llegue el
   *   evento tardío; mientras tanto, quien llama debe reconciliar leyendo el almacén (`importacion.ts`).
   * Un error de petición (`error`) solo se guarda como causa: el desenlace lo decide `abort`.
   * Al vencer `plazoMs` se pide `abort()`, pero el rollback se afirma recién con el evento `abort`.
   */
  guardarLote(escrituras: Escritura[], plazoMs: number = PLAZO_LOTE_MS): Promise<void> {
    if (!escrituras.length) return Promise.resolve();
    const cols = [...new Set(escrituras.map((e) => e.coleccion))];
    return new Promise((resolve, reject) => {
      let estado: 'pendiente' | 'resuelta' | 'incierta' = 'pendiente';
      let causa: unknown = null;
      let porPlazo = false;
      let reloj: ReturnType<typeof setTimeout> | undefined;
      let resolverDesenlace: (d: Desenlace) => void = () => {};
      const desenlace = new Promise<Desenlace>((r) => (resolverDesenlace = r));
      const programar = (fn: () => void) => {
        if (reloj !== undefined) clearTimeout(reloj);
        reloj = setTimeout(fn, plazoMs);
      };
      const incierto = () => {
        if (estado !== 'pendiente') return;
        estado = 'incierta';
        reject(new ErrorAlmacen(MENSAJE_INCIERTO, 'incierto', causa, desenlace));
      };
      const final = (d: Desenlace, err: unknown) => {
        if (reloj !== undefined) clearTimeout(reloj);
        if (estado === 'incierta') {
          resolverDesenlace(d);
          return;
        }
        if (estado !== 'pendiente') return;
        estado = 'resuelta';
        resolverDesenlace(d);
        if (d === 'confirmada') resolve();
        else reject(errorAbortada(err, causa, porPlazo));
      };
      let t: IDBTransaction;
      try {
        t = this.bd.transaction(cols, 'readwrite');
      } catch (err) {
        // No llegó a existir la transacción: no se escribió nada.
        estado = 'resuelta';
        reject(errorAbortada(err, null, false));
        return;
      }
      t.oncomplete = () => final('confirmada', null);
      t.onabort = () => final('abortada', t.error);
      t.onerror = (ev) => {
        const err = (ev?.target as IDBRequest | null)?.error ?? null;
        if (causa === null && (err as { name?: unknown } | null)?.name !== 'AbortError') causa = err;
        // El evento `abort` debería seguir; si no llega a tiempo, el resultado queda incierto.
        programar(incierto);
      };
      programar(() => {
        if (estado !== 'pendiente') return;
        try {
          t.abort();
          porPlazo = true;
        } catch {
          // Ya se estaba confirmando: no se puede deshacer; se espera su evento final.
        }
        programar(incierto);
      });
      try {
        for (const e of escrituras) t.objectStore(e.coleccion).put(e.registro);
      } catch (err) {
        causa = err;
        try {
          t.abort();
        } catch {
          /* ya terminada */
        }
        programar(incierto);
      }
    });
  }
}

/** Plazo de cada espera de la escritura de una importación (con poco espacio, Android puede no responder). */
export const PLAZO_LOTE_MS = 30_000;

export type Desenlace = 'confirmada' | 'abortada';
export type MotivoErrorAlmacen = 'sin_espacio' | 'plazo' | 'incierto' | 'ocupado' | 'otro';

/** Error del almacenamiento local con un mensaje en español para la persona y la causa técnica aparte. */
export class ErrorAlmacen extends Error {
  constructor(
    message: string,
    readonly motivo: MotivoErrorAlmacen,
    readonly causa?: unknown,
    /** Solo con motivo 'incierto': se resuelve si el evento final de IndexedDB llega tarde. */
    readonly desenlace?: Promise<Desenlace>,
  ) {
    super(message);
    this.name = 'ErrorAlmacen';
  }
}

export const MENSAJE_SIN_ESPACIO = 'No hay espacio suficiente en este dispositivo para importar la copia. No se importó nada. Libera espacio y vuelve a intentarlo.';
export const MENSAJE_PLAZO = 'El dispositivo no terminó de guardar la copia a tiempo y la importación se canceló. No se importó nada. Vuelve a intentarlo; si se repite, revisa el espacio libre.';
export const MENSAJE_INCIERTO = 'El dispositivo todavía no confirma si guardó la copia. Se guarda completa o no se guarda (nunca a medias).';
export const MENSAJE_FALLO = 'No se pudo guardar la copia en este dispositivo. No se importó nada.';
export const MENSAJE_OCUPADO = 'Hay una importación de copia en curso: espera a que termine para registrar o cambiar datos.';

/** ¿El error es por falta de espacio? (`QuotaExceededError`, también con el código heredado 22). */
export function esSinEspacio(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { name?: unknown; code?: unknown; message?: unknown };
  return e.name === 'QuotaExceededError' || e.code === 22 || (typeof e.message === 'string' && /quota|disk is full|no space/i.test(e.message));
}

/** Error de una transacción que IndexedDB confirmó como abortada (nada escrito). */
function errorAbortada(err: unknown, causa: unknown, porPlazo: boolean): ErrorAlmacen {
  if (err instanceof ErrorAlmacen) return err;
  if (esSinEspacio(causa) || esSinEspacio(err)) return new ErrorAlmacen(MENSAJE_SIN_ESPACIO, 'sin_espacio', causa ?? err);
  if (porPlazo) return new ErrorAlmacen(MENSAJE_PLAZO, 'plazo', causa ?? err);
  return new ErrorAlmacen(MENSAJE_FALLO, 'otro', causa ?? err);
}

/**
 * Exclusión a nivel del almacén: mientras `bloqueado()` es verdadero (importación en curso o sin
 * confirmar), cualquier escritura de la herramienta se rechaza sin tocar los datos. La importación escribe
 * por `interno`.
 */
export class AlmacenExclusivo implements Almacen {
  constructor(
    readonly interno: Almacen,
    private readonly bloqueado: () => boolean,
  ) {}
  private revisar(): void {
    if (this.bloqueado()) throw new ErrorAlmacen(MENSAJE_OCUPADO, 'ocupado');
  }
  listar<T>(c: Coleccion): Promise<T[]> {
    return this.interno.listar<T>(c);
  }
  obtener<T>(c: Coleccion, id: string): Promise<T | null> {
    return this.interno.obtener<T>(c, id);
  }
  async guardar<T extends { id: string }>(c: Coleccion, r: T): Promise<void> {
    this.revisar();
    return this.interno.guardar(c, r);
  }
  async borrar(c: Coleccion, id: string): Promise<void> {
    this.revisar();
    return this.interno.borrar(c, id);
  }
  async borrarTodo(): Promise<void> {
    this.revisar();
    return this.interno.borrarTodo();
  }
  async guardarLote(escrituras: Escritura[]): Promise<void> {
    this.revisar();
    return this.interno.guardarLote(escrituras);
  }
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
