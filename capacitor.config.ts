/**
 * Capacitor 8 · etapa A1 (A-97, docs/35 §15): primera APK PRIVADA de la herramienta de medición.
 *
 * - Empaqueta `dist-medicion/` (build de `vite.medicion.config.ts`); nada remoto: sin `server.url`.
 * - Origen https://localhost (esquema por defecto de Capacitor en Android).
 * - La depuración del WebView solo queda activa en compilaciones debug (valor por defecto de Capacitor):
 *   la usa el ensayo A1-06 por adb, sin red.
 */
import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'app.medicion.privada',
  appName: 'Medición privada',
  webDir: 'dist-medicion',
  android: {
    // No permitir contenido mixto ni HTTP: todo sale del APK.
    allowMixedContent: false,
  },
};

export default config;
