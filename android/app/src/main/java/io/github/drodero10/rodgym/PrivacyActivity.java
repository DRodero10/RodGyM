package io.github.drodero10.rodgym;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

/** La app abierta en /privacidad, encima del diálogo de permisos de Health Connect: al cerrarla se vuelve a él. */
public class PrivacyActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(AppThemePlugin.class);
        super.onCreate(savedInstanceState);
        getBridge().getWebView().loadUrl(getBridge().getLocalUrl() + "/#/privacidad");
    }
}
