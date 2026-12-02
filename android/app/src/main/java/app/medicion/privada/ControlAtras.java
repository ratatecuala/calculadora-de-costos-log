package app.medicion.privada;

import java.util.function.Consumer;

/**
 * Decisión del botón Atrás (A1-03), sin dependencias de Android para poder probarla en una JVM
 * (scripts/android-a1/atras-jvm). `MainActivity` la conecta con la WebView y con el despachador.
 *
 * Cada Atrás evalúa {@link #CONSULTA} en la WebView y actúa según la respuesta (JSON de evaluateJavascript):
 * - "atendido": la herramienta retrocedió o avisó; Android no hace nada más;
 * - "salir": la herramienta pidió salir (segundo Atrás en Inicio) → comportamiento normal de Android;
 * - "ausente": la página todavía no instaló el manejador (cargando) → comportamiento normal;
 * - "error" u otra respuesta: se retiene el Atrás, para no salir en medio de una operación; si el siguiente
 *   Atrás vuelve a fallar, se sale (que un error no deje atrapada a la persona).
 * Las respuestas llegan en el orden de las pulsaciones. Tras pedir la salida se ignoran las respuestas
 * pendientes hasta que la app vuelve a primer plano ({@link #alReanudar()}).
 */
final class ControlAtras {

    static final String CONSULTA =
        "(function(){try{if(typeof window.medicionAtras!=='function')return 'ausente';"
            + "return window.medicionAtras()===true?'atendido':'salir';}catch(e){return 'error';}})()";

    interface Web {
        void evaluar(String js, Consumer<String> respuesta);
    }

    private final Runnable salir;
    private Web web;
    private boolean saliendo;
    private boolean errorAnterior;

    ControlAtras(Runnable salir) {
        this.salir = salir;
    }

    void conectar(Web web) {
        this.web = web;
    }

    void alReanudar() {
        saliendo = false;
    }

    void alPulsar() {
        if (saliendo) return;
        Web w = web;
        if (w == null) {
            pedirSalida();
            return;
        }
        w.evaluar(CONSULTA, this::alResponder);
    }

    void alResponder(String json) {
        if (saliendo) return;
        String r = json == null ? "" : json.replace("\"", "").trim();
        switch (r) {
            case "atendido":
                errorAnterior = false;
                return;
            case "salir":
            case "ausente":
                errorAnterior = false;
                pedirSalida();
                return;
            default:
                if (errorAnterior) {
                    errorAnterior = false;
                    pedirSalida();
                } else {
                    errorAnterior = true;
                }
        }
    }

    private void pedirSalida() {
        saliendo = true;
        salir.run();
    }
}
