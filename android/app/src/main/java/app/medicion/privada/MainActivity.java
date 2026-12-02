package app.medicion.privada;

import android.os.Bundle;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;

/**
 * Botón Atrás (A1-03). Capacitor 8 sin el plugin App no lo atiende y Android cerraba la app desde
 * cualquier pantalla, también desde el paso 4 del alta. Cada Atrás se ofrece primero a la herramienta
 * (`window.medicionAtras()`, ver src/medicion/atras.ts): si responde `true`, la herramienta retrocedió
 * (paso anterior, cerrar restaurar, volver a Inicio o avisar antes de salir); con cualquier otra
 * respuesta, Android sigue con su comportamiento normal. Sin dependencias nuevas.
 */
public class MainActivity extends BridgeActivity {

    static final String CONSULTA_ATRAS =
        "(function(){try{return typeof window.medicionAtras==='function'&&window.medicionAtras()===true;}catch(e){return false;}})()";

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                WebView web = getBridge() == null ? null : getBridge().getWebView();
                if (web == null) {
                    salir();
                    return;
                }
                web.evaluateJavascript(CONSULTA_ATRAS, respuesta -> {
                    if (!"true".equals(respuesta)) salir();
                });
            }

            private void salir() {
                setEnabled(false);
                getOnBackPressedDispatcher().onBackPressed();
                setEnabled(true);
            }
        });
    }
}
