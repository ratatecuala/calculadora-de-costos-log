/**
 * Importación de una copia de seguridad, sin React (se prueba sin navegador). La pantalla `ImportarCopia`
 * solo muestra el estado de `importacion`, un controlador ÚNICO para toda la app: el bloqueo y el resultado
 * sobreviven a cambiar de pantalla o desmontar el componente.
 *
 * Etapas, cada una con su plazo (auditoría de GPT sobre e8f6db3):
 * 1. lectura del archivo — sin escrituras: si vence, se abandona y nada se escribe;
 * 2. preparación (validación, sellos y lecturas previas, en `fusionarRespaldo`) — sin escrituras: si vence,
 *    una GUARDIA impide que la operación abandonada entre después a escribir (nada de escrituras tardías);
 * 3. escritura — una transacción; su desenlace lo da IndexedDB (`guardarLote`), nunca el reloj. Antes de
 *    escribir se deja una marca con el resumen de lo que se va a escribir, para reconciliar al reabrir;
 * 4. recarga de la pantalla — la copia ya está escrita: si falla o vence, se dice así.
 * Si la escritura queda sin confirmar, el estado es «incierto»: se mantiene el bloqueo (ni reintentos ni
 * otras escrituras), se reconcilia leyendo las colecciones afectadas (ids y contenido, sellos incluidos)
 * y se ofrece comprobar de nuevo o cerrar y reabrir, donde la marca se reconcilia automáticamente.
 */
import { ErrorAlmacen, esSinEspacio, MENSAJE_FALLO, MENSAJE_SIN_ESPACIO, type Almacen, type Coleccion, type Desenlace, type Escritura } from './almacen';
import { fusionarRespaldo, leerRespaldo, RespaldoInvalidoError, type Respaldo } from './repositorio';

export interface Plazos {
  lectura: number;
  preparacion: number;
  /** Cada espera de la transacción (antes de pedir abort y antes de declarar incierto). */
  escritura: number;
  recarga: number;
  reconciliacion: number;
}
export const PLAZOS: Plazos = { lectura: 20_000, preparacion: 30_000, escritura: 30_000, recarga: 15_000, reconciliacion: 15_000 };

export type Etapa = 'lectura' | 'preparacion' | 'escritura' | 'recarga' | 'reconciliacion';
export type TipoResultado = 'importado' | 'error' | 'cancelado';

export type EstadoImportacion =
  | { fase: 'libre'; resultado: { tipo: TipoResultado; texto: string; n: number; reapertura?: true } | null }
  | { fase: 'en_curso'; etapa: Etapa }
  | { fase: 'conflictos'; texto: string; conflictos: string[] }
  | { fase: 'incierto'; texto: string };

export const MENSAJE_LECTURA = 'No se pudo leer el archivo elegido. No se importó nada.';
export const MENSAJE_LECTURA_PLAZO = 'El archivo elegido no terminó de leerse a tiempo. No se importó nada. Vuelve a intentarlo.';
export const MENSAJE_PREPARACION_PLAZO = 'La revisión de la copia no terminó a tiempo y se canceló antes de escribir. No se importó nada. Vuelve a intentarlo.';
export const MENSAJE_RECARGA = 'La copia quedó guardada, pero la pantalla no se pudo actualizar: cierra y vuelve a abrir la herramienta.';
export const MENSAJE_SIN_MARCA = 'No hay espacio ni para preparar la importación en este dispositivo. No se importó nada. Libera espacio y vuelve a intentarlo.';
export const MENSAJE_INCIERTO_UI =
  'El dispositivo todavía no confirma si guardó la copia. Se guarda completa o no se guarda, nunca a medias. No importes otra copia ni registres datos todavía: pulsa «Comprobar de nuevo» en un momento. Si sigue igual, cierra la herramienta por completo y vuelve a abrirla: al abrir se comprueba sola.';
export const MENSAJE_INCONSISTENTE =
  'La comprobación encontró solo una parte de la copia, algo que no debería ocurrir. No importes de nuevo: exporta una copia de este dispositivo y avisa para revisarla.';
export const MENSAJE_ANTERIOR_COMPLETA = 'La importación anterior, que había quedado sin confirmar, sí se guardó completa.';
export const MENSAJE_ANTERIOR_NADA = 'La importación anterior, que había quedado sin confirmar, no se guardó: no se importó nada. Puedes volver a intentarlo.';

/** Mensaje para la persona ante un error ANTES de confirmarse la escritura. */
export function mensajeErrorImportacion(err: unknown): string {
  if (err instanceof ErrorAlmacen || err instanceof RespaldoInvalidoError) return err.message;
  if (esSinEspacio(err)) return MENSAJE_SIN_ESPACIO;
  if (err instanceof Error && err.message && !(typeof DOMException !== 'undefined' && err instanceof DOMException)) return err.message;
  return MENSAJE_FALLO;
}

// ---------- Resumen de lo escrito y reconciliación ----------

export interface ResumenEscritura {
  coleccion: Coleccion;
  id: string;
  huella: string;
}

/** Huella de un registro: JSON canónico (claves ordenadas); las fotos, por sus metadatos y el tamaño del Blob. */
export function huellaRegistro(r: unknown): string {
  const canon = (x: unknown): unknown => {
    if (typeof Blob !== 'undefined' && x instanceof Blob) return { blob: x.size, tipo: x.type };
    if (Array.isArray(x)) return x.map(canon);
    if (x && typeof x === 'object') return Object.fromEntries(Object.keys(x).sort().map((k) => [k, canon((x as Record<string, unknown>)[k])]));
    return x;
  };
  return JSON.stringify(canon(r));
}

export function resumir(escrituras: Escritura[]): ResumenEscritura[] {
  return escrituras.map((e) => ({ coleccion: e.coleccion, id: e.registro.id, huella: huellaRegistro(e.registro) }));
}

export type Reconciliacion = 'completa' | 'nada' | 'parcial';

/** Compara cada registro que se iba a escribir con lo que hay en el almacén. */
export async function reconciliar(a: Almacen, resumen: ResumenEscritura[]): Promise<Reconciliacion> {
  let iguales = 0;
  for (const r of resumen) if (huellaRegistro(await a.obtener(r.coleccion, r.id)) === r.huella) iguales++;
  if (iguales === resumen.length) return 'completa';
  return iguales === 0 ? 'nada' : 'parcial';
}

// ---------- Marca persistente (reapertura) ----------

export interface Marcas {
  leer(): string | null;
  escribir(v: string): void;
  borrar(): void;
}
export const CLAVE_MARCA = 'medicion.importacionPendiente';
export const marcasLocales: Marcas = {
  leer: () => localStorage.getItem(CLAVE_MARCA),
  escribir: (v) => localStorage.setItem(CLAVE_MARCA, v),
  borrar: () => localStorage.removeItem(CLAVE_MARCA),
};

// ---------- Utilidades ----------

class PlazoVencido extends Error {}
class CanceladaAntesDeEscribir extends Error {}

function conPlazo<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const reloj = setTimeout(() => reject(new PlazoVencido()), ms);
    p.then(
      (v) => {
        clearTimeout(reloj);
        resolve(v);
      },
      (e: unknown) => {
        clearTimeout(reloj);
        reject(e);
      },
    );
  });
}

/** Lecturas libres; la escritura pasa por `alEscribir`, que decide si todavía se puede entrar. */
class AlmacenConGuardia implements Almacen {
  constructor(
    private readonly a: Almacen,
    private readonly alEscribir: (escrituras: Escritura[]) => Promise<void>,
  ) {}
  listar<T>(c: Coleccion): Promise<T[]> {
    return this.a.listar<T>(c);
  }
  obtener<T>(c: Coleccion, id: string): Promise<T | null> {
    return this.a.obtener<T>(c, id);
  }
  guardar(): Promise<void> {
    return Promise.reject(new Error('La importación solo escribe en lote'));
  }
  borrar(): Promise<void> {
    return Promise.reject(new Error('La importación no borra'));
  }
  borrarTodo(): Promise<void> {
    return Promise.reject(new Error('La importación no borra'));
  }
  guardarLote(escrituras: Escritura[]): Promise<void> {
    return this.alEscribir(escrituras);
  }
}

// ---------- Controlador ----------

export class ControlImportacion {
  private estado: EstadoImportacion = { fase: 'libre', resultado: null };
  private oyentes = new Set<() => void>();
  private n = 0;
  private conflictosDe: Respaldo | null = null;
  private pendiente: { resumen: ResumenEscritura[]; recargar: () => Promise<void> } | null = null;

  constructor(
    private readonly plazos: Plazos = PLAZOS,
    private readonly marcas: Marcas = marcasLocales,
  ) {}

  obtener = (): EstadoImportacion => this.estado;
  suscribir = (fn: () => void): (() => void) => {
    this.oyentes.add(fn);
    return () => this.oyentes.delete(fn);
  };
  /** Bloquea escrituras, reintentos y navegación: importación en curso o sin confirmar. */
  ocupado = (): boolean => this.estado.fase === 'en_curso' || this.estado.fase === 'incierto';

  private fijar(e: EstadoImportacion): void {
    this.estado = e;
    for (const fn of this.oyentes) fn();
  }
  private reapertura = false;
  private terminar(tipo: TipoResultado, texto: string): void {
    this.pendiente = null;
    this.conflictosDe = null;
    const resultado = { tipo, texto, n: ++this.n, ...(this.reapertura ? { reapertura: true as const } : {}) };
    this.reapertura = false;
    this.fijar({ fase: 'libre', resultado });
  }
  /** Al cambiar de pantalla: olvida un resultado o una decisión de conflictos (nunca un bloqueo). */
  olvidar(): void {
    if (this.ocupado()) return;
    if (this.estado.fase === 'conflictos' || (this.estado.fase === 'libre' && this.estado.resultado)) {
      this.conflictosDe = null;
      this.fijar({ fase: 'libre', resultado: null });
    }
  }

  async importarArchivo(a: Almacen, leerTexto: () => Promise<string>, recargar: () => Promise<void>): Promise<void> {
    if (this.ocupado()) return;
    this.reapertura = false;
    this.conflictosDe = null;
    this.fijar({ fase: 'en_curso', etapa: 'lectura' });
    let texto: string;
    try {
      texto = await conPlazo(leerTexto(), this.plazos.lectura);
    } catch (err) {
      this.terminar('error', err instanceof PlazoVencido ? MENSAJE_LECTURA_PLAZO : esSinEspacio(err) ? MENSAJE_SIN_ESPACIO : MENSAJE_LECTURA);
      return;
    }
    let r: Respaldo;
    try {
      r = leerRespaldo(texto);
    } catch (err) {
      this.terminar('error', mensajeErrorImportacion(err));
      return;
    }
    await this.fusionar(a, r, false, recargar);
  }

  /** Tras ver los conflictos: importar tomando la versión editada más recientemente. */
  async tomarMasRecientes(a: Almacen, recargar: () => Promise<void>): Promise<void> {
    if (this.estado.fase !== 'conflictos' || !this.conflictosDe) return;
    await this.fusionar(a, this.conflictosDe, true, recargar);
  }
  cancelarConflictos(): void {
    if (this.estado.fase !== 'conflictos') return;
    this.terminar('cancelado', 'Importación cancelada: no se escribió nada.');
  }

  private async fusionar(a: Almacen, r: Respaldo, reemplazarMasRecientes: boolean, recargar: () => Promise<void>): Promise<void> {
    this.fijar({ fase: 'en_curso', etapa: 'preparacion' });
    // Guardia: la preparación abandonada por plazo nunca llega a escribir.
    const g: { abandonada: boolean; escritura: Promise<'escrito'> | null } = { abandonada: false, escritura: null };
    const guardia = new AlmacenConGuardia(a, (escrituras) => {
      if (g.abandonada) return Promise.reject(new CanceladaAntesDeEscribir());
      g.escritura = this.escribir(a, escrituras, recargar);
      return g.escritura.then(() => undefined);
    });
    const fusion = fusionarRespaldo(guardia, r, { reemplazarMasRecientes });
    fusion.catch(() => {}); // si se abandona, su rechazo posterior no es un error sin atender
    let res;
    try {
      res = await new Promise<Awaited<typeof fusion>>((resolve, reject) => {
        const reloj = setTimeout(() => {
          if (g.escritura) return; // desde aquí manda el desenlace de la transacción
          g.abandonada = true;
          reject(new PlazoVencido());
        }, this.plazos.preparacion);
        fusion.then(
          (v) => {
            clearTimeout(reloj);
            resolve(v);
          },
          (e: unknown) => {
            clearTimeout(reloj);
            reject(e);
          },
        );
      });
    } catch (err) {
      if (err instanceof PlazoVencido) return this.terminar('error', MENSAJE_PREPARACION_PLAZO);
      if (g.escritura) return; // el desenlace de la escritura ya fijó el estado
      return this.terminar('error', mensajeErrorImportacion(err));
    }
    if (!res.escrito) {
      this.conflictosDe = r;
      this.fijar({ fase: 'conflictos', texto: `No se importó nada: ${res.conflictos.length} conflicto(s). Revisa la lista y decide.`, conflictos: res.conflictos });
      return;
    }
    if (!g.escritura) {
      // Nada que escribir (todo igual): se informa igual.
      await this.recargarYTerminar(recargar, `Importado: ${res.agregados} nuevos, ${res.actualizados} actualizados, ${res.iguales} sin cambios.`);
      return;
    }
    await g.escritura;
    await this.recargarYTerminar(recargar, `Importado: ${res.agregados} nuevos, ${res.actualizados} actualizados, ${res.iguales} sin cambios.`);
  }

  /** Escribe el lote. Si no queda escrito, deja fijado el estado (error o incierto) y se rechaza. */
  private async escribir(a: Almacen, escrituras: Escritura[], recargar: () => Promise<void>): Promise<'escrito'> {
    const resumen = resumir(escrituras);
    try {
      this.marcas.escribir(JSON.stringify({ iniciada: new Date().toISOString(), resumen }));
    } catch {
      this.terminar('error', MENSAJE_SIN_MARCA);
      throw new CanceladaAntesDeEscribir();
    }
    this.fijar({ fase: 'en_curso', etapa: 'escritura' });
    try {
      await (a as Almacen & { guardarLote(e: Escritura[], plazoMs?: number): Promise<void> }).guardarLote(escrituras, this.plazos.escritura);
    } catch (err) {
      if (err instanceof ErrorAlmacen && err.motivo !== 'incierto') {
        // IndexedDB confirmó el abort: nada escrito.
        this.borrarMarca();
        this.terminar('error', err.message);
        throw err;
      }
      // Sin desenlace confirmado (o un almacén que no lo informa): reconciliar.
      this.pendiente = { resumen, recargar };
      this.fijar({ fase: 'incierto', texto: MENSAJE_INCIERTO_UI });
      if (err instanceof ErrorAlmacen && err.desenlace) void err.desenlace.then((d) => this.desenlaceTardio(resumen, d));
      void this.comprobar(a);
      throw err;
    }
    this.borrarMarca();
    return 'escrito';
  }

  private async desenlaceTardio(resumen: ResumenEscritura[], d: Desenlace): Promise<void> {
    if (this.estado.fase !== 'incierto' || this.pendiente?.resumen !== resumen) return;
    const recargar = this.pendiente.recargar;
    this.borrarMarca();
    if (d === 'confirmada') await this.recargarYTerminar(recargar, 'Importado: el dispositivo confirmó la copia completa.');
    else this.terminar('error', 'El dispositivo canceló la importación: no se importó nada. Vuelve a intentarlo; si se repite, revisa el espacio libre.');
  }

  /** En estado incierto: lee las colecciones afectadas y decide. Las lecturas esperan a que termine la escritura. */
  async comprobar(a: Almacen): Promise<void> {
    if (this.estado.fase !== 'incierto' || !this.pendiente) return;
    const { resumen, recargar } = this.pendiente;
    let r: Reconciliacion;
    try {
      r = await conPlazo(reconciliar(a, resumen), this.plazos.reconciliacion);
    } catch {
      return; // sigue incierto: el mensaje ya ofrece comprobar de nuevo o reabrir
    }
    if (this.estado.fase !== 'incierto' || this.pendiente?.resumen !== resumen) return;
    this.borrarMarca();
    if (r === 'completa') await this.recargarYTerminar(recargar, 'Importado: la comprobación encontró la copia completa.');
    else if (r === 'nada') this.terminar('error', 'La comprobación no encontró la copia: no se importó nada. Puedes volver a intentarlo.');
    else this.terminar('error', MENSAJE_INCONSISTENTE);
  }

  /** Al abrir la herramienta: si quedó una importación sin confirmar (la app se cerró), se reconcilia. */
  async revisarAlAbrir(a: Almacen, recargar: () => Promise<void>): Promise<void> {
    let marca: string | null;
    try {
      marca = this.marcas.leer();
    } catch {
      return;
    }
    if (!marca || this.ocupado()) return;
    let resumen: ResumenEscritura[];
    try {
      resumen = (JSON.parse(marca) as { resumen: ResumenEscritura[] }).resumen;
      if (!Array.isArray(resumen)) throw new Error();
    } catch {
      this.borrarMarca();
      return;
    }
    this.reapertura = true; // el resultado se muestra en la app aunque no haya una pantalla de importación
    this.fijar({ fase: 'en_curso', etapa: 'reconciliacion' });
    let r: Reconciliacion;
    try {
      r = await conPlazo(reconciliar(a, resumen), this.plazos.reconciliacion);
    } catch {
      this.pendiente = { resumen, recargar };
      this.fijar({ fase: 'incierto', texto: MENSAJE_INCIERTO_UI });
      return;
    }
    this.borrarMarca();
    if (r === 'completa') await this.recargarYTerminar(recargar, MENSAJE_ANTERIOR_COMPLETA);
    else if (r === 'nada') this.terminar('error', MENSAJE_ANTERIOR_NADA);
    else this.terminar('error', MENSAJE_INCONSISTENTE);
  }

  private async recargarYTerminar(recargar: () => Promise<void>, texto: string): Promise<void> {
    this.fijar({ fase: 'en_curso', etapa: 'recarga' });
    try {
      await conPlazo(recargar(), this.plazos.recarga);
    } catch {
      this.terminar('importado', `${texto} ${MENSAJE_RECARGA}`);
      return;
    }
    this.terminar('importado', texto);
  }

  private borrarMarca(): void {
    try {
      this.marcas.borrar();
    } catch {
      /* al reabrir se reconciliará y se informará de nuevo el mismo desenlace */
    }
  }
}

/** El controlador de la app. */
export const importacion = new ControlImportacion();
