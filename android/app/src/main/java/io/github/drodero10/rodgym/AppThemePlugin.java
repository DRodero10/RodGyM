package io.github.drodero10.rodgym;

import android.content.res.Configuration;
import android.graphics.Color;
import android.graphics.drawable.ColorDrawable;
import android.os.Build;
import android.view.Window;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Pinta el fondo nativo (WebView, ventana y barra de navegación) del color del tema elegido en la web. */
@CapacitorPlugin(name = "AppTheme")
public class AppThemePlugin extends Plugin {

    private Integer color;

    @PluginMethod
    public void apply(PluginCall call) {
        try {
            color = Color.parseColor(call.getString("color", ""));
        } catch (IllegalArgumentException e) {
            call.reject("Color no válido");
            return;
        }
        getBridge().executeOnMainThread(() -> {
            paint();
            call.resolve();
        });
    }

    @Override
    protected void handleOnConfigurationChanged(Configuration newConfig) {
        super.handleOnConfigurationChanged(newConfig);
        // Después de SystemBars, que al cambiar la configuración repone el fondo del tema de Android.
        getBridge().getWebView().post(this::paint);
    }

    @SuppressWarnings("deprecation")
    private void paint() {
        if (color == null) return;
        Window window = getActivity().getWindow();
        getBridge().getWebView().setBackgroundColor(color);
        window.setBackgroundDrawable(new ColorDrawable(color));
        window.getDecorView().setBackgroundColor(color);
        // Android 15+ ya no deja colorear la barra: se ve el fondo de detrás.
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.VANILLA_ICE_CREAM) window.setNavigationBarColor(color);
    }
}
