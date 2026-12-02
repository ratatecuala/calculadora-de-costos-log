/**
 * Importación de una copia de seguridad, sin React (para probarla sin navegador). La usa `ImportarCopia`.
 * Toda importación termina con un resultado visible: importado, conflictos o error en español. Nunca se
 * informa «no se escribió nada» si la escritura ya se confirmó (p. ej. si falla solo el refresco posterior).
 */
import { esSinEspacio, ErrorAlmacen, MENSAJE_FALLO, MENSAJE_SIN_ESPACIO, type Almacen } from './almacen';
import { fusionarRespaldo, leerRespaldo, RespaldoInvalidoError, type Respaldo } from './repositorio';

export type ResultadoImportacion =
  | { tipo: 'importado'; texto: string }
  | { tipo: 'conflictos'; texto: string; respaldo: Respaldo; conflictos: string[] }
  | { tipo: 'error'; texto: string };

export const MENSAJE_LECTURA = 'No se pudo leer el archivo elegido. No se importó nada.';
export const MENSAJE_RECARGA = 'La copia quedó guardada, pero la pantalla no se pudo actualizar: cierra y vuelve a abrir la herramienta.';

/** Mensaje para la persona ante un error de importación (antes de confirmarse la escritura). */
export function mensajeErrorImportacion(err: unknown): string {
  if (err instanceof ErrorAlmacen || err instanceof RespaldoInvalidoError) return err.message;
  if (esSinEspacio(err)) return MENSAJE_SIN_ESPACIO;
  if (err instanceof Error && err.message && !(typeof DOMException !== 'undefined' && err instanceof DOMException)) return err.message;
  return MENSAJE_FALLO;
}

export async function importarRespaldo(a: Almacen, r: Respaldo, reemplazarMasRecientes: boolean, recargar: () => Promise<void>): Promise<ResultadoImportacion> {
  let res;
  try {
    res = await fusionarRespaldo(a, r, { reemplazarMasRecientes });
  } catch (err) {
    return { tipo: 'error', texto: mensajeErrorImportacion(err) };
  }
  if (!res.escrito) {
    return { tipo: 'conflictos', texto: `No se importó nada: ${res.conflictos.length} conflicto(s). Revisa la lista y decide.`, respaldo: r, conflictos: res.conflictos };
  }
  const texto = `Importado: ${res.agregados} nuevos, ${res.actualizados} actualizados, ${res.iguales} sin cambios.`;
  try {
    await recargar();
  } catch {
    return { tipo: 'importado', texto: `${texto} ${MENSAJE_RECARGA}` };
  }
  return { tipo: 'importado', texto };
}

export async function importarArchivo(a: Almacen, leerTexto: () => Promise<string>, recargar: () => Promise<void>): Promise<ResultadoImportacion> {
  let texto: string;
  try {
    texto = await leerTexto();
  } catch (err) {
    return { tipo: 'error', texto: esSinEspacio(err) ? MENSAJE_SIN_ESPACIO : MENSAJE_LECTURA };
  }
  let r: Respaldo;
  try {
    r = leerRespaldo(texto);
  } catch (err) {
    return { tipo: 'error', texto: mensajeErrorImportacion(err) };
  }
  return importarRespaldo(a, r, false, recargar);
}
