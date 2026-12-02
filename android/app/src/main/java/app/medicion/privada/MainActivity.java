package app.medicion.privada;

import android.os.Bundle;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;

/**
 * Botón Atrás (A1-03). Capacitor 8 sin el plugin App no lo atiende y Android cerraba la app desde
 * cualquier pantalla, también desde el paso 4 del alta. Cada Atrás (botón o gesto, incluido el gesto
 * predictivo, que androidx enruta al mismo despachador) se ofrece primero a la herramienta; la decisión
 * está en {@link ControlAtras}. Sin dependencias nuevas.
 */
public class MainActivity extends BridgeActivity {

    private ControlAtras atras;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        OnBackPressedCallback callback = new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                atras.alPulsar();
            }
        };
        atras = new ControlAtras(() -> {
            // Comportamiento normal de Android, sin pasar de nuevo por este callback.
            callback.setEnabled(false);
            getOnBackPressedDispatcher().onBackPressed();
            callback.setEnabled(true);
        });
        WebView web = getBridge() == null ? null : getBridge().getWebView();
        if (web != null) atras.conectar((js, respuesta) -> web.evaluateJavascript(js, respuesta::accept));
        getOnBackPressedDispatcher().addCallback(this, callback);
    }

    @Override
    public void onResume() {
        super.onResume();
        if (atras != null) atras.alReanudar();
    }
}
