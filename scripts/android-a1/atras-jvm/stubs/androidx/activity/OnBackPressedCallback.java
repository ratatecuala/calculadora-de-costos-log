package androidx.activity;
/** Stub con la semántica de androidx: habilitado o no, y handleOnBackPressed. */
public abstract class OnBackPressedCallback {
    private boolean enabled;
    public OnBackPressedCallback(boolean enabled) { this.enabled = enabled; }
    public final boolean isEnabled() { return enabled; }
    public final void setEnabled(boolean enabled) { this.enabled = enabled; }
    public abstract void handleOnBackPressed();
}
