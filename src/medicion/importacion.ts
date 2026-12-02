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
import { COLECCIONES, ErrorAlmacen, esSinEspacio, MENSAJE_FALLO, MENSAJE_SIN_ESPACIO, type Almacen, type Coleccion, type Desenlace, type Escritura } from './almacen';
import { fusionarRespaldo, leerRespaldo, RespaldoInvalidoError, type Respaldo } from './repositorio';
import { huellaCanonica } from '../shared/campo/index.js';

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
  | { fase: 'incierto'; texto: string }
  /** Reconciliación sin fundamento (parcial, inesperada o marca ilegible): bloqueo persistente, solo lectura. */
  | { fase: 'cuarentena'; texto: string; diagnostico: string[]; comprobando?: true };

export const MENSAJE_LECTURA = 'No se pudo leer el archivo elegido. No se importó nada.';
export const MENSAJE_LECTURA_PLAZO = 'El archivo elegido no terminó de leerse a tiempo. No se importó nada. Vuelve a intentarlo.';
export const MENSAJE_PREPARACION_PLAZO = 'La revisión de la copia no terminó a tiempo y se canceló antes de escribir. No se importó nada. Vuelve a intentarlo.';
export const MENSAJE_RECARGA = 'La copia quedó guardada, pero la pantalla no se pudo actualizar: cierra y vuelve a abrir la herramienta.';
export const MENSAJE_SIN_MARCA =
  'No se pudo preparar la importación: el almacenamiento auxiliar de la app está lleno o bloqueado. No se importó nada. Vuelve a intentarlo; si se repite, libera espacio.';
export const MENSAJE_INCIERTO_UI =
  'El dispositivo todavía no confirma si guardó la copia. Se guarda completa o no se guarda, nunca a medias. No importes otra copia ni registres datos todavía: pulsa «Comprobar de nuevo» en un momento. Si sigue igual, cierra la herramienta por completo y vuelve a abrirla: al abrir se comprueba sola.';
export const MENSAJE_INCONSISTENTE =
  'La comprobación no pudo confirmar en qué estado quedó la importación (encontró una parte de la copia o datos que no corresponden). Para proteger tus datos, la herramienta queda en solo lectura: no importes ni registres nada. Exporta una copia de este dispositivo con el botón de abajo y avisa para revisarla.';
export const MENSAJE_MARCA_ILEGIBLE =
  'Hay una importación anterior sin confirmar que no se pudo comprobar (su registro está dañado o no se puede leer). Para proteger tus datos, la herramienta queda en solo lectura: exporta una copia de este dispositivo y avisa para revisarla.';
/**
 * Límite del registro de la importación en curso, en bytes UTF-8 reales (localStorage tiene su propia cuota,
 * aparte de IndexedDB). Capacidad: depende de los ids. Con cualquier id válido (hasta 64 caracteres, aun los
 * que JSON escapa a 6 bytes) caben al menos `REGISTROS_GARANTIZADOS`; con ids UUID, unos 8.000.
 * Pasado el límite, o si la cuota real rechaza la marca, no se escribe nada.
 */
export const MAX_MARCA_BYTES = 1024 * 1024;
export const REGISTROS_GARANTIZADOS = 2_000;
export const MENSAJE_MARCA_GRANDE =
  'Esta copia cambia demasiados registros para importarla de forma segura de una sola vez en este dispositivo: el registro de seguridad de la importación superaría 1 MB. No se importó nada.';
export const MENSAJE_SIN_EVIDENCIA =
  'No queda un registro legible de la importación anterior, así que no hay base para comprobar en qué estado quedó. La herramienta sigue en solo lectura: exporta una copia de este dispositivo y avisa para revisarla.';
export const MENSAJE_COMPROBACION_PLAZO = 'La comprobación no terminó a tiempo. La herramienta sigue en solo lectura; vuelve a intentarlo en un momento.';

/** Bytes UTF-8 reales de un texto (no unidades UTF-16 de `length`). */
export function bytesUtf8(texto: string): number {
  return new TextEncoder().encode(texto).length;
}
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
  /** Huella del registro ANTES de importar (null = no existía). */
  antes: string | null;
  /** Huella del registro que se escribe. */
  despues: string;
}

/** Bytes de un Blob en base64, por tramos (sin desbordar la pila con fotos grandes). */
async function base64DeBlob(b: Blob): Promise<string> {
  const bytes = new Uint8Array(await b.arrayBuffer());
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

/**
 * Huella de un registro: SHA-256 (con `huellaCanonica` del contrato público de #55, sin cifrado propio) de su
 * forma canónica; cada Blob (foto) entra con sus BYTES reales, su tipo y su tamaño. `null` si no existe.
 */
export async function huellaRegistro(r: unknown): Promise<string | null> {
  if (r === null || r === undefined) return null;
  const canon = async (x: unknown): Promise<unknown> => {
    if (typeof Blob !== 'undefined' && x instanceof Blob) return { blob: await base64DeBlob(x), tipo: x.type, bytes: x.size };
    if (Array.isArray(x)) return Promise.all(x.map((v) => (v === undefined ? null : canon(v))));
    if (x && typeof x === 'object') {
      const o: Record<string, unknown> = {};
      for (const k of Object.keys(x)) if ((x as Record<string, unknown>)[k] !== undefined) o[k] = await canon((x as Record<string, unknown>)[k]);
      return o;
    }
    return x;
  };
  return ((await huellaCanonica(await canon(r))) as string).slice(0, LARGO_HUELLA);
}

/** Huellas de 128 bits (32 hex): suficientes para distinguir contenidos y compactas para la marca. */
export const LARGO_HUELLA = 32;

/** Resumen compacto (ids y huellas, sin copiar los datos) con el estado anterior y el posterior de cada registro. */
export async function resumir(a: Almacen, escrituras: Escritura[]): Promise<ResumenEscritura[]> {
  const out: ResumenEscritura[] = [];
  for (const e of escrituras) {
    out.push({ coleccion: e.coleccion, id: e.registro.id, antes: await huellaRegistro(await a.obtener(e.coleccion, e.registro.id)), despues: (await huellaRegistro(e.registro))! });
  }
  return out;
}

export type Reconciliacion = { estado: 'completa' | 'nada' } | { estado: 'cuarentena'; diagnostico: string[] };

/**
 * Compara cada registro con su estado anterior y el previsto. «completa»: todos en el previsto; «nada»:
 * todos en el anterior (rollback demostrado, no solo «distinto»); cualquier otra combinación (parcial o un
 * contenido que no es ni el anterior ni el previsto) es cuarentena, con diagnóstico.
 */
export async function reconciliar(a: Almacen, resumen: ResumenEscritura[]): Promise<Reconciliacion> {
  let aplicados = 0;
  let previos = 0;
  const inesperados: string[] = [];
  for (const r of resumen) {
    const h = await huellaRegistro(await a.obtener(r.coleccion, r.id));
    const esDespues = h === r.despues;
    const esAntes = h === r.antes;
    if (esDespues) aplicados++;
    if (esAntes) previos++;
    if (!esDespues && !esAntes) inesperados.push(`${r.coleccion}/${r.id}: contenido distinto del anterior y del importado`);
  }
  if (!inesperados.length && aplicados === resumen.length) return { estado: 'completa' };
  if (!inesperados.length && previos === resumen.length) return { estado: 'nada' };
  return {
    estado: 'cuarentena',
    diagnostico: [`${resumen.length} registro(s) previstos: ${aplicados} con el contenido importado, ${previos} con el anterior, ${inesperados.length} con otro contenido.`, ...inesperados.slice(0, 20)],
  };
}

/** Marca compacta: `{v:1, iniciada, r:[[colección, id, antes|null, después], …]}` (sin copiar los datos). */
export function escribirMarca(resumen: ResumenEscritura[], iniciada: string): string {
  return JSON.stringify({ v: 1, iniciada, r: resumen.map((e) => [e.coleccion, e.id, e.antes, e.despues]) });
}

/** Valida la forma de una marca leída de localStorage; `null` si es ilegible o no tiene la forma exacta. */
export function leerMarca(texto: string): ResumenEscritura[] | null {
  try {
    const m = JSON.parse(texto) as { v?: unknown; r?: unknown };
    const h = (x: unknown) => typeof x === 'string' && x.length === LARGO_HUELLA && /^[0-9a-f]+$/.test(x);
    // Una marca con `r: []` (lote vacío, escrita por 9a0d505) es legible: no hay nada que reconciliar.
    if (m?.v !== 1 || typeof (m as { iniciada?: unknown }).iniciada !== 'string' || !Array.isArray(m.r)) return null;
    const out: ResumenEscritura[] = [];
    for (const e of m.r as unknown[]) {
      if (!Array.isArray(e) || e.length !== 4) return null;
      const [coleccion, id, antes, despues] = e as unknown[];
      if (!(COLECCIONES as readonly unknown[]).includes(coleccion) || typeof id !== 'string' || !id || !h(despues) || !(antes === null || h(antes))) return null;
      out.push({ coleccion: coleccion as Coleccion, id, antes: antes as string | null, despues: despues as string });
    }
    return out;
  } catch {
    return null;
  }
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
  /** Último resumen conocido de una importación sin desenlace: sobrevive a que la marca desaparezca o se dañe. */
  private evidencia: ResumenEscritura[] | null = null;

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
  ocupado = (): boolean => this.estado.fase === 'en_curso' || this.estado.fase === 'incierto' || this.estado.fase === 'cuarentena';

  private fijar(e: EstadoImportacion): void {
    this.estado = e;
    for (const fn of this.oyentes) fn();
  }
  private reapertura = false;
  private terminar(tipo: TipoResultado, texto: string): void {
    this.pendiente = null;
    this.evidencia = null;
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
    // Lote vacío (todo igual): ni marca ni transacción; nada que pueda quedar a medias.
    if (!escrituras.length) return 'escrito';
    // Estado anterior y previsto de cada registro, con plazo (solo lecturas: si vence, nada se escribe).
    let resumen: ResumenEscritura[];
    try {
      resumen = await conPlazo(resumir(a, escrituras), this.plazos.preparacion);
    } catch (err) {
      this.terminar('error', err instanceof PlazoVencido ? MENSAJE_PREPARACION_PLAZO : mensajeErrorImportacion(err));
      throw new CanceladaAntesDeEscribir();
    }
    const marca = escribirMarca(resumen, new Date().toISOString());
    if (bytesUtf8(marca) > MAX_MARCA_BYTES) {
      this.terminar('error', MENSAJE_MARCA_GRANDE);
      throw new CanceladaAntesDeEscribir();
    }
    try {
      this.marcas.escribir(marca);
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
      this.evidencia = resumen;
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
    if (r.estado === 'cuarentena') return this.cuarentena(MENSAJE_INCONSISTENTE, r.diagnostico, resumen);
    this.borrarMarca();
    if (r.estado === 'completa') await this.recargarYTerminar(recargar, 'Importado: la comprobación encontró la copia completa.');
    else this.terminar('error', 'La comprobación encontró todo como estaba antes: no se importó nada. Puedes volver a intentarlo.');
  }

  /**
   * Bloqueo persistente: la marca se conserva (se vuelve a comprobar al reabrir), no se admite escribir y se
   * guarda en memoria el último resumen conocido, por si la marca desaparece o se daña después.
   */
  private cuarentena(texto: string, diagnostico: string[], resumen: ResumenEscritura[] | null = null): void {
    if (resumen) this.evidencia = resumen;
    this.pendiente = null;
    this.fijar({ fase: 'cuarentena', texto, diagnostico });
  }

  /**
   * En cuarentena: vuelve a comprobar SIN salir del bloqueo mientras comprueba. Usa la marca si es legible y,
   * si no, el último resumen conocido. Sale solo con una reconciliación fundada (todo importado o todo como
   * antes); una marca ausente o ilegible sin otro resumen no prueba nada y la cuarentena sigue.
   */
  async recomprobar(a: Almacen, recargar: () => Promise<void>): Promise<void> {
    const e = this.estado;
    if (e.fase !== 'cuarentena' || e.comprobando) return;
    this.reapertura = true; // el panel de cuarentena desaparece al salir: el resultado se muestra en la app
    this.fijar({ ...e, comprobando: true });
    let resumen: ResumenEscritura[] | null = null;
    try {
      const m = this.marcas.leer();
      if (m) resumen = leerMarca(m);
    } catch {
      /* se usa el resumen conocido, si lo hay */
    }
    resumen ??= this.evidencia;
    if (!resumen) return this.cuarentena(MENSAJE_SIN_EVIDENCIA, e.diagnostico);
    let r: Reconciliacion;
    try {
      r = await conPlazo(reconciliar(a, resumen), this.plazos.reconciliacion);
    } catch {
      return this.cuarentena(MENSAJE_COMPROBACION_PLAZO, e.diagnostico, resumen);
    }
    if (r.estado === 'cuarentena') return this.cuarentena(MENSAJE_INCONSISTENTE, r.diagnostico, resumen);
    this.borrarMarca();
    if (r.estado === 'completa') await this.recargarYTerminar(recargar, MENSAJE_ANTERIOR_COMPLETA);
    else this.terminar('error', MENSAJE_ANTERIOR_NADA);
  }

  /** Al abrir la herramienta: si quedó una importación sin confirmar (la app se cerró), se reconcilia. */
  async revisarAlAbrir(a: Almacen, recargar: () => Promise<void>): Promise<void> {
    if (this.ocupado()) return;
    let marca: string | null;
    try {
      marca = this.marcas.leer();
    } catch (err) {
      // No se sabe si hay una importación pendiente: no se libera en silencio.
      return this.cuarentena(MENSAJE_MARCA_ILEGIBLE, [`No se pudo leer el registro de importación: ${err instanceof Error ? err.message : String(err)}`]);
    }
    if (!marca) return;
    const resumen = leerMarca(marca);
    if (!resumen) return this.cuarentena(MENSAJE_MARCA_ILEGIBLE, [`Registro de importación con forma inválida (${marca.length} caracteres).`]);
    this.reapertura = true; // el resultado se muestra en la app aunque no haya una pantalla de importación
    this.fijar({ fase: 'en_curso', etapa: 'reconciliacion' });
    let r: Reconciliacion;
    try {
      r = await conPlazo(reconciliar(a, resumen), this.plazos.reconciliacion);
    } catch {
      this.pendiente = { resumen, recargar };
      this.evidencia = resumen;
      this.fijar({ fase: 'incierto', texto: MENSAJE_INCIERTO_UI });
      return;
    }
    if (r.estado === 'cuarentena') return this.cuarentena(MENSAJE_INCONSISTENTE, r.diagnostico, resumen);
    this.borrarMarca();
    if (r.estado === 'completa') await this.recargarYTerminar(recargar, MENSAJE_ANTERIOR_COMPLETA);
    else this.terminar('error', MENSAJE_ANTERIOR_NADA);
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
