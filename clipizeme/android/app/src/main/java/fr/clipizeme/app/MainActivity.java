package fr.clipizeme.app;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(VideoCapturePlugin.class); // avant super.onCreate, comme l'exige Capacitor
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
    }
}
