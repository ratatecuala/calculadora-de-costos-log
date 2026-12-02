package android.webkit;
import java.util.function.Function;
/** Stub: evaluateJavascript entrega la respuesta que define la prueba, en diferido si así se pide. */
public class WebView {
    public Function<String, String> pagina = js -> "\"ausente\"";
    public boolean diferir = false;
    public final java.util.ArrayDeque<Runnable> pendientes = new java.util.ArrayDeque<>();
    public final java.util.List<String> evaluados = new java.util.ArrayList<>();
    public void evaluateJavascript(String js, ValueCallback<String> cb) {
        evaluados.add(js);
        Runnable r = () -> cb.onReceiveValue(pagina.apply(js));
        if (diferir) pendientes.add(r); else r.run();
    }
    public void entregarPendientes() { while (!pendientes.isEmpty()) pendientes.poll().run(); }
}
