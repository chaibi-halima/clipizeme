package fr.clipizeme.app;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import androidx.core.splashscreen.SplashScreen;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        SplashScreen.installSplashScreen(this); // écran de démarrage identique sur toutes les versions d'Android
        registerPlugin(VideoCapturePlugin.class); // avant super.onCreate, comme l'exige Capacitor
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
    }
}
