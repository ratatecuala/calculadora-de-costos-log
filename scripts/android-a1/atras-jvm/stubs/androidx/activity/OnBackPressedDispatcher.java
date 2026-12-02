package androidx.activity;
import java.util.ArrayList;
import java.util.List;
/** Stub con la semántica de androidx: el último callback habilitado atiende; si no hay, el respaldo (salir). */
public class OnBackPressedDispatcher {
    private final List<OnBackPressedCallback> callbacks = new ArrayList<>();
    private final Runnable respaldo;
    public OnBackPressedDispatcher(Runnable respaldo) { this.respaldo = respaldo; }
    public void addCallback(Object owner, OnBackPressedCallback cb) { callbacks.add(cb); }
    public void onBackPressed() {
        for (int i = callbacks.size() - 1; i >= 0; i--) {
            OnBackPressedCallback cb = callbacks.get(i);
            if (cb.isEnabled()) { cb.handleOnBackPressed(); return; }
        }
        respaldo.run();
    }
}
