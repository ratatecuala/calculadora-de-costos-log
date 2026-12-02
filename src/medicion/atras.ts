/**
 * Botón Atrás de Android (A-97, criterio A1-03). Solo en la app nativa; en el navegador no hace nada.
 *
 * Capacitor 8 sin el plugin App no atiende el Atrás: Android cerraba (o mandaba al fondo) la app desde
 * cualquier pantalla, también desde el paso 4 del alta (hallazgo de Codex tras aprobar las APK de A1).
 * Ahora `MainActivity` intercepta cada Atrás y llama a `window.medicionAtras()` en la WebView:
 * - se ofrece a los manejadores registrados, el último montado primero (p. ej. el alta antes que la app);
 * - si ninguno lo atiende (estás en Inicio), el primer Atrás avisa «Pulsa Atrás otra vez para salir» y
 *   devuelve `true`; un segundo Atrás dentro de `PLAZO_SALIDA_MS` devuelve `false` y Android sale.
 * - mientras hay un bloqueo (importación en curso o sin confirmar) el Atrás se retiene con un aviso;
 * - un manejador que lanza una excepción retiene el Atrás (nunca se sale por un error);
 * - cualquier cambio de pantalla, o pasar la app a segundo plano, desarma la salida pendiente.
 * El plazo se mide con un reloj monotónico (`performance.now`), inmune a cambios de hora del teléfono.
 * Sin historial ficticio ni dependencias nuevas: la respuesta es un booleano que lee el lado nativo.
 */
import { useEffect, useRef } from 'react';
import { esNativo } from './plataforma';

type Manejador = () => boolean;
type Entrada = { current: Manejador };

/** Ventana para confirmar la salida con un segundo Atrás (igual que el aviso de la app, 4 s). */
export const PLAZO_SALIDA_MS = 4000;

const pila: Entrada[] = [];
let avisarSalida: () => void = () => {};
let salidaArmadaHasta: number | null = null;
let bloqueo: (() => string | null) | null = null;
let avisarBloqueo: (texto: string) => void = () => {};
let instalado = false;

const ahoraMonotonico = (): number => (typeof performance !== 'undefined' ? performance.now() : Date.now());

/** Registra un manejador; devuelve la función que lo retira. */
export function registrarAtras(entrada: Entrada): () => void {
  pila.push(entrada);
  return () => {
    const i = pila.indexOf(entrada);
    if (i >= 0) pila.splice(i, 1);
  };
}

/** Define qué hacer en el primer Atrás sin manejador (avisar antes de salir). */
export function alPedirSalida(fn: () => void): void {
  avisarSalida = fn;
}

/** Mientras `fn` devuelva un texto, cada Atrás se retiene y se avisa ese texto (p. ej. importación en curso). */
export function fijarBloqueo(fn: (() => string | null) | null, avisar: (texto: string) => void = () => {}): void {
  bloqueo = fn;
  avisarBloqueo = avisar;
}

/** Olvida un «Pulsa Atrás otra vez para salir» pendiente (al cambiar de pantalla o pasar a segundo plano). */
export function desarmarSalida(): void {
  salidaArmadaHasta = null;
}

/**
 * Un Atrás de Android. `true` = lo atendió la herramienta (Android no hace nada más);
 * `false` = Android debe seguir con su comportamiento normal (salir de la app).
 */
export function atenderAtras(ahora: number = ahoraMonotonico()): boolean {
  const motivo = bloqueo?.() ?? null;
  if (motivo) {
    desarmarSalida();
    avisarBloqueo(motivo);
    return true;
  }
  for (let i = pila.length - 1; i >= 0; i--) {
    let atendido: boolean;
    try {
      atendido = pila[i]!.current();
    } catch (err) {
      console.error('Atrás: un manejador falló; se retiene el Atrás', err);
      desarmarSalida();
      return true;
    }
    if (atendido) {
      desarmarSalida();
      return true;
    }
  }
  if (salidaArmadaHasta !== null && ahora >= salidaArmadaHasta - PLAZO_SALIDA_MS && ahora < salidaArmadaHasta) {
    desarmarSalida();
    return false;
  }
  salidaArmadaHasta = ahora + PLAZO_SALIDA_MS;
  avisarSalida();
  return true;
}

/** Solo pruebas: vacía el estado del módulo. */
export function reiniciarAtras(): void {
  pila.length = 0;
  avisarSalida = () => {};
  salidaArmadaHasta = null;
  bloqueo = null;
  avisarBloqueo = () => {};
}

declare global {
  interface Window {
    medicionAtras?: () => boolean;
  }
}

function instalar(): void {
  if (instalado || !esNativo()) return;
  instalado = true;
  window.medicionAtras = () => atenderAtras();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') desarmarSalida();
  });
}

/** Registra un manejador de Atrás mientras el componente está montado. Devuelve true si lo atendió. */
export function usarAtras(manejador: Manejador, alSalir?: () => void): void {
  const ref = useRef(manejador);
  ref.current = manejador;
  const salir = useRef(alSalir);
  salir.current = alSalir;
  useEffect(() => {
    instalar();
    if (salir.current) alPedirSalida(() => salir.current?.());
    return registrarAtras(ref);
  }, []);
}
