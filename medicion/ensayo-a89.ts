/** Entrada de ensayo (A-97, A1-06/A1-07). Solo se incluye con VITE_ENSAYO_A89=1. */
import * as ensayo from '../src/ensayo-android/a89';

(window as unknown as { __ensayoA89: typeof ensayo }).__ensayoA89 = ensayo;
const estado = document.getElementById('estado');
if (estado) estado.textContent = 'Motor listo para el ensayo.';
