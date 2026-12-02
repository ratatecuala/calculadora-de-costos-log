/**
 * Puerto de plataforma de la herramienta de medición (A-97, etapa A1; docs/35 §3).
 *
 * En el navegador todo sigue igual. Dentro de la app Android (Capacitor) cambian dos cosas:
 * - no se registra el service worker (los archivos ya vienen dentro del APK);
 * - «descargar» un archivo lo guarda en la carpeta pública Documentos/Medición del teléfono (fuera del
 *   almacén de la app, sobrevive a la desinstalación) y abre la hoja de Android para enviarlo o guardarlo
 *   en otro lugar. Sin red: Filesystem y Share son locales.
 */
import { Capacitor } from '@capacitor/core';

export function esNativo(): boolean {
  return Capacitor.isNativePlatform();
}

/** Carpeta dentro de Documentos donde quedan los archivos exportados desde la app. */
export const CARPETA_EXPORTACION = 'Medición';

/** Resultado de guardar un archivo en la app: qué quedó realmente y qué pasó con la hoja de compartir. */
export interface ResultadoNativo {
  /** Ruta legible en Documentos si la escritura se VERIFICÓ (existe y tiene el tamaño esperado); si no, null. */
  documentos: string | null;
  /** Hoja de compartir: resuelta (se eligió un destino), cancelada o con error. */
  compartir: 'resuelto' | 'cancelado' | 'error';
}

function esCancelacion(err: unknown): boolean {
  return /cancel/i.test(err instanceof Error ? err.message : String(err));
}

export async function guardarArchivoNativo(nombre: string, contenido: string): Promise<ResultadoNativo> {
  const { Filesystem, Directory, Encoding } = await import('@capacitor/filesystem');
  const ruta = `${CARPETA_EXPORTACION}/${nombre}`;
  const bytes = new TextEncoder().encode(contenido).length;
  // Android 13+ con almacenamiento acotado: la app puede crear archivos propios en Documentos sin permisos.
  // La escritura solo cuenta si se verifica después (existe y tiene el tamaño esperado). Si no, se usa un
  // archivo temporal de la app y se ofrece Compartir, sin pedir permisos de almacenamiento (A1-04/A1-05).
  let uri: string | null = null;
  let documentos: string | null = null;
  try {
    const w = await Filesystem.writeFile({ path: ruta, data: contenido, directory: Directory.Documents, encoding: Encoding.UTF8, recursive: true });
    const st = await Filesystem.stat({ path: ruta, directory: Directory.Documents });
    if (st.size === bytes) {
      uri = w.uri;
      documentos = `Documentos/${ruta}`;
    }
  } catch {
    /* sin Documentos: archivo temporal */
  }
  // Si Documentos no quedó verificado, el temporal es la única copia: si tampoco se puede escribir, es error.
  uri ??= (await Filesystem.writeFile({ path: `exportacion/${nombre}`, data: contenido, directory: Directory.Cache, encoding: Encoding.UTF8, recursive: true })).uri;
  let compartir: ResultadoNativo['compartir'];
  try {
    const { Share } = await import('@capacitor/share');
    await Share.share({ title: nombre, files: [uri], dialogTitle: 'Enviar o guardar la copia' });
    compartir = 'resuelto';
  } catch (err) {
    compartir = esCancelacion(err) ? 'cancelado' : 'error';
  }
  return { documentos, compartir };
}
