import android.webkit.WebView;
import app.medicion.privada.MainActivity;
import com.getcapacitor.Bridge;
import com.getcapacitor.BridgeActivity;
import java.util.ArrayDeque;
import java.util.Arrays;

/**
 * Prueba en JVM de MainActivity + ControlAtras con stubs de Android/androidx/Capacitor (scripts/android-a1/atras-jvm).
 * No sustituye la matriz en dispositivos: comprueba el cableado y las decisiones del lado nativo.
 */
public class PruebaAtras {
    static int fallas = 0;
    static void comprobar(boolean ok, String que) {
        System.out.println((ok ? "OK · " : "FALLA · ") + que);
        if (!ok) fallas++;
    }
    static MainActivity abrir(WebView web) throws Exception {
        BridgeActivity.puentePrueba = web == null ? null : new Bridge(web);
        MainActivity a = new MainActivity();
        java.lang.reflect.Method m = MainActivity.class.getDeclaredMethod("onCreate", android.os.Bundle.class);
        m.setAccessible(true);
        m.invoke(a, (Object) null);
        return a;
    }
    /** Página falsa que responde en orden la lista dada. */
    static WebView pagina(String... respuestas) {
        WebView w = new WebView();
        ArrayDeque<String> q = new ArrayDeque<>(Arrays.asList(respuestas));
        w.pagina = js -> q.isEmpty() ? "\"ausente\"" : "\"" + q.poll() + "\"";
        return w;
    }
    static void atras(MainActivity a) { a.getOnBackPressedDispatcher().onBackPressed(); }

    public static void main(String[] args) throws Exception {
        { // Paso 4 → 3 → 2 → 1 → aviso → salir
            WebView w = pagina("atendido", "atendido", "atendido", "atendido", "salir");
            MainActivity a = abrir(w);
            for (int i = 0; i < 4; i++) atras(a);
            comprobar(a.salidas == 0, "cuatro Atrás atendidos por la herramienta: la app no sale");
            atras(a);
            comprobar(a.salidas == 1, "«salir» de la herramienta: comportamiento normal de Android (una vez)");
            comprobar(w.evaluados.stream().allMatch(js -> js.contains("window.medicionAtras()===true")), "cada Atrás consulta window.medicionAtras()");
            a.onResume();
            w.pagina = js -> "\"atendido\"";
            atras(a);
            comprobar(a.salidas == 1, "tras volver a primer plano, el callback sigue interceptando el Atrás");
        }
        { // Página cargando: sin manejador instalado
            MainActivity a = abrir(pagina("ausente"));
            atras(a);
            comprobar(a.salidas == 1, "página sin cargar («ausente»): Android sale como siempre");
        }
        { // Error de JS: se retiene una vez; el segundo error seguido deja salir
            MainActivity a = abrir(pagina("error", "error"));
            atras(a);
            comprobar(a.salidas == 0, "error de JS: se retiene el Atrás (no se sale en medio de una operación)");
            atras(a);
            comprobar(a.salidas == 1, "segundo error seguido: se sale (el error no atrapa a la persona)");
        }
        { // Respuesta nula (WebView sin resultado)
            WebView w = new WebView();
            w.pagina = js -> null;
            MainActivity a = abrir(w);
            atras(a);
            comprobar(a.salidas == 0, "respuesta nula: se retiene");
        }
        { // Error y luego atendido: el contador de errores se reinicia
            MainActivity a = abrir(pagina("error", "atendido", "error"));
            atras(a); atras(a); atras(a);
            comprobar(a.salidas == 0, "un error aislado entre respuestas válidas no hace salir");
        }
        { // Pulsaciones rápidas con respuestas en diferido: dos «salir» → una sola salida
            WebView w = pagina("salir", "salir");
            w.diferir = true;
            MainActivity a = abrir(w);
            atras(a); atras(a);
            comprobar(a.salidas == 0 && w.pendientes.size() == 2, "dos Atrás rápidos quedan en cola, en orden");
            w.entregarPendientes();
            comprobar(a.salidas == 1, "dos «salir» seguidos producen una sola salida");
            w.diferir = false;
            w.pagina = js -> "\"atendido\"";
            atras(a);
            comprobar(w.evaluados.size() == 3 && a.salidas == 1, "F09: si la salida delegada no ocurre (sin onResume), el siguiente Atrás se consulta y se atiende: nada queda retenido");
        }
        { // F07: respuesta pedida antes de pasar a segundo plano y entregada tras volver
            WebView w = pagina("salir");
            w.diferir = true;
            MainActivity a = abrir(w);
            atras(a);
            a.onResume();
            w.entregarPendientes();
            comprobar(a.salidas == 0, "F07: una respuesta de un ciclo anterior (antes de onResume) se descarta: no hace salir");
            w.pagina = js -> "\"atendido\"";
            atras(a); w.entregarPendientes();
            comprobar(a.salidas == 0 && w.evaluados.size() == 2, "F07: tras descartarla, el Atrás siguiente se consulta normalmente");
        }
        { // F07: respuestas de la consulta anterior a una salida (cola con «salir» y luego «error»)
            WebView w = pagina("salir", "error", "error");
            w.diferir = true;
            MainActivity a = abrir(w);
            atras(a); atras(a); atras(a);
            w.entregarPendientes();
            comprobar(a.salidas == 1, "F07: las respuestas pendientes de antes de la salida no cuentan como errores nuevos");
        }
        { // F08: el conteo de errores empieza de cero en cada ciclo
            MainActivity a = abrir(pagina("error", "error"));
            atras(a);
            a.onResume();
            atras(a);
            comprobar(a.salidas == 0, "F08: un error antes y otro después de volver a primer plano no suman dos seguidos");
        }
        { // F08: dentro del mismo ciclo se mantiene la política de dos errores seguidos
            MainActivity a = abrir(pagina("error", "error", "error"));
            atras(a); atras(a);
            comprobar(a.salidas == 1, "F08: dos errores seguidos en el mismo ciclo dejan salir");
            atras(a);
            comprobar(a.salidas == 1, "F08: tras salir, el ciclo nuevo empieza sin errores previos (un error se retiene)");
        }
        { // Pulsaciones rápidas atendidas en diferido: retroceden dos pasos
            WebView w = pagina("atendido", "atendido");
            w.diferir = true;
            MainActivity a = abrir(w);
            atras(a); atras(a);
            w.entregarPendientes();
            comprobar(a.salidas == 0 && w.evaluados.size() == 2, "dos Atrás rápidos en el alta: dos consultas, ninguna salida");
        }
        { // Sin puente/WebView
            MainActivity a = abrir(null);
            atras(a);
            comprobar(a.salidas == 1, "sin WebView: comportamiento normal de Android");
        }
        System.out.println(fallas == 0 ? "Resultado: todo OK" : "Resultado: " + fallas + " falla(s)");
        System.exit(fallas == 0 ? 0 : 1);
    }
}
