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
 *   Atrás DEL MISMO CICLO vuelve a fallar, se sale (que un error no deje atrapada a la persona).
 *
 * Ciclos (auditoría F07–F09): cada respuesta queda ligada al ciclo y a la consulta que la pidió. Un ciclo
 * termina al pedir la salida y al volver a primer plano ({@link #alReanudar()}); las respuestas de un ciclo
 * anterior se descartan, y el conteo de errores empieza de cero en cada ciclo. Tras delegar la salida en
 * Android no queda nada retenido: si la salida no ocurre (delegación cancelada), el siguiente Atrás se
 * vuelve a consultar como cualquier otro.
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
    private int ciclo;
    private int ultimaConsulta;
    private int ultimaRespondida;
    private boolean delegando;
    private boolean errorAnterior;

    ControlAtras(Runnable salir) {
        this.salir = salir;
    }

    void conectar(Web web) {
        this.web = web;
    }

    void alReanudar() {
        nuevoCiclo();
    }

    void alPulsar() {
        if (delegando) return; // Atrás reentrante mientras Android ejecuta la salida delegada
        Web w = web;
        if (w == null) {
            pedirSalida();
            return;
        }
        final int c = ciclo;
        final int q = ++ultimaConsulta;
        w.evaluar(CONSULTA, r -> alResponder(c, q, r));
    }

    void alResponder(int c, int q, String json) {
        if (c != ciclo || q <= ultimaRespondida) return; // respuesta obsoleta (otro ciclo o fuera de orden)
        ultimaRespondida = q;
        String r = json == null ? "" : json.replace("\"", "").trim();
        switch (r) {
            case "atendido":
                errorAnterior = false;
                return;
            case "salir":
            case "ausente":
                pedirSalida();
                return;
            default:
                if (errorAnterior) {
                    pedirSalida();
                } else {
                    errorAnterior = true;
                }
        }
    }

    private void nuevoCiclo() {
        ciclo++;
        errorAnterior = false;
        ultimaRespondida = ultimaConsulta; // lo pedido antes queda sin efecto
    }

    private void pedirSalida() {
        nuevoCiclo();
        delegando = true;
        try {
            salir.run();
        } finally {
            delegando = false;
        }
    }
}
