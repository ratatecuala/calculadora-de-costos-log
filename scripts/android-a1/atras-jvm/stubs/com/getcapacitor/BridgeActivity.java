package com.getcapacitor;
import android.os.Bundle;
import androidx.activity.OnBackPressedDispatcher;
/** Stub: la prueba fija el puente y cuenta las salidas (comportamiento normal de Android). */
public class BridgeActivity {
    public static Bridge puentePrueba;
    public int salidas = 0;
    private final OnBackPressedDispatcher dispatcher = new OnBackPressedDispatcher(() -> salidas++);
    protected Bridge bridge;
    protected void onCreate(Bundle savedInstanceState) { bridge = puentePrueba; }
    public Bridge getBridge() { return bridge; }
    public void onResume() {}
    public OnBackPressedDispatcher getOnBackPressedDispatcher() { return dispatcher; }
}
