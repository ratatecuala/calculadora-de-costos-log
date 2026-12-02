/**
 * Botón Atrás de Android (A-97, criterio A1-03). Solo en la app nativa; en el navegador no hace nada.
 *
 * Capacitor 8 sin el plugin App no atiende el Atrás: Android cerraba (o mandaba al fondo) la app desde
 * cualquier pantalla, también desde el paso 4 del alta (hallazgo de Codex tras aprobar las APK de A1).
 * Ahora `MainActivity` intercepta cada Atrás y llama a `window.medicionAtras()` en la WebView:
 * - se ofrece a los manejadores registrados, el último montado primero (p. ej. el alta antes que la app);
 * - si ninguno lo atiende (estás en Inicio), el primer Atrás avisa «Pulsa Atrás otra vez para salir» y
 *   devuelve `true`; un segundo Atrás dentro de `PLAZO_SALIDA_MS` devuelve `false` y Android sale.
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
let salidaArmadaHasta = 0;
let instalado = false;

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

/**
 * Un Atrás de Android. `true` = lo atendió la herramienta (Android no hace nada más);
 * `false` = Android debe seguir con su comportamiento normal (salir de la app).
 */
export function atenderAtras(ahora: number = Date.now()): boolean {
  for (let i = pila.length - 1; i >= 0; i--) {
    if (pila[i]!.current()) {
      salidaArmadaHasta = 0;
      return true;
    }
  }
  if (ahora < salidaArmadaHasta) {
    salidaArmadaHasta = 0;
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
  salidaArmadaHasta = 0;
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
