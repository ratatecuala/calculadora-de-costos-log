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
  const escrito = await Filesystem.writeFile({ path: ruta, data: contenido, directory: Directory.Documents, encoding: Encoding.UTF8, recursive: true });
  try {
    const { Share } = await import('@capacitor/share');
    await Share.share({ title: nombre, files: [escrito.uri], dialogTitle: 'Enviar o guardar la copia' });
  } catch {
    /* Cancelar la hoja de compartir no es un error: el archivo ya quedó en Documentos. */
  }
  return `Documentos/${ruta}`;
}
