/**
 * Botón Atrás de Android (A-97, criterio A1-03). Solo en la app nativa; en el navegador no hace nada.
 *
 * Capacitor, por defecto, vuelve atrás en el historial del WebView y, si no hay historial, cierra la app.
 * Como la herramienta no usa rutas, se mantiene una entrada «guardia» en el historial: cada Atrás llega
 * como `popstate`, se ofrece a los manejadores registrados (el último montado primero, p. ej. el alta antes
 * que la app) y, si alguno lo atiende, se vuelve a poner la guardia. Si ninguno lo atiende (estás en
 * Inicio), la guardia no se repone y el siguiente Atrás cierra la app, como en cualquier app Android.
 */
import { useEffect, useRef } from 'react';
import { esNativo } from './plataforma';

type Manejador = () => boolean;
const pila: { current: Manejador }[] = [];
let instalado = false;

function ponerGuardia() {
  history.pushState({ medicionGuardia: true }, '');
}

function instalar(alSalir: () => void) {
  if (instalado || !esNativo()) return;
  instalado = true;
  ponerGuardia();
  window.addEventListener('popstate', () => {
    for (let i = pila.length - 1; i >= 0; i--) {
      if (pila[i]!.current()) {
        ponerGuardia();
        return;
      }
    }
    alSalir();
  });
}

/** Registra un manejador de Atrás mientras el componente está montado. Devuelve true si lo atendió. */
export function usarAtras(manejador: Manejador, alSalir: () => void = () => {}): void {
  const ref = useRef(manejador);
  ref.current = manejador;
  useEffect(() => {
    instalar(alSalir);
    const entrada = ref;
    pila.push(entrada);
    return () => {
      const i = pila.indexOf(entrada);
      if (i >= 0) pila.splice(i, 1);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
