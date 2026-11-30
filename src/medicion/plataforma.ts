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

export async function guardarArchivoNativo(nombre: string, contenido: string): Promise<string> {
  const { Filesystem, Directory, Encoding } = await import('@capacitor/filesystem');
  const ruta = `${CARPETA_EXPORTACION}/${nombre}`;
  // Android 13+ con almacenamiento acotado: la app puede crear archivos propios en Documentos sin permisos.
  // Si el sistema o el fabricante lo impiden, se usa un archivo temporal de la app y se ofrece Compartir,
  // para no perder la copia ni pedir permisos de almacenamiento (A1-04/A1-05).
  let uri: string;
  let destino: string;
  try {
    uri = (await Filesystem.writeFile({ path: ruta, data: contenido, directory: Directory.Documents, encoding: Encoding.UTF8, recursive: true })).uri;
    destino = `Documentos/${ruta}`;
  } catch {
    uri = (await Filesystem.writeFile({ path: `exportacion/${nombre}`, data: contenido, directory: Directory.Cache, encoding: Encoding.UTF8, recursive: true })).uri;
    destino = '';
  }
  try {
    const { Share } = await import('@capacitor/share');
    await Share.share({ title: nombre, files: [uri], dialogTitle: 'Enviar o guardar la copia' });
  } catch {
    /* Cancelar la hoja de compartir no es un error cuando el archivo ya quedó en Documentos. */
    if (!destino) throw Error('No se pudo guardar ni compartir la copia');
  }
  return destino;
}
