package fr.clipizeme.app;

import android.app.Activity;
import android.content.ClipData;
import android.content.Intent;
import android.net.Uri;
import android.provider.MediaStore;
import androidx.activity.result.ActivityResult;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;

/**
 * Filme une vidéo avec l'appareil photo, enregistrée dans files/captures/<name>.
 * Le fichier est choisi avant d'ouvrir la caméra : si Android arrête ClipizeMe pendant le tournage
 * (fréquent, la caméra demande beaucoup de mémoire), la vidéo est quand même là au redémarrage.
 */
@CapacitorPlugin(name = "VideoCapture")
public class VideoCapturePlugin extends Plugin {

    private File capture(String name) {
        return new File(new File(getContext().getFilesDir(), "captures"), name);
    }

    @PluginMethod
    public void record(PluginCall call) {
        String name = call.getString("name", "");
        if (!name.matches("[A-Za-z0-9-]{1,100}\\.mp4")) {
            call.reject("Nom de fichier invalide");
            return;
        }
        File file = capture(name);
        //noinspection ResultOfMethodCallIgnored
        file.getParentFile().mkdirs();
        //noinspection ResultOfMethodCallIgnored
        file.delete();
        Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", file);
        Intent intent = new Intent(MediaStore.ACTION_VIDEO_CAPTURE);
        intent.putExtra(MediaStore.EXTRA_OUTPUT, uri);
        intent.setClipData(ClipData.newRawUri("", uri)); // pour que l'appareil photo reçoive le droit d'écrire
        intent.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
        try {
            startActivityForResult(call, intent, "recorded");
        } catch (Exception e) {
            call.reject("Impossible d'ouvrir l'appareil photo", e);
        }
    }

    @ActivityCallback
    private void recorded(PluginCall call, ActivityResult result) {
        if (call == null) return; // app redémarrée : le JavaScript retrouve la vidéo par lui-même
        File file = capture(call.getString("name", ""));
        JSObject ret = new JSObject();
        ret.put("size", file.length());
        ret.put("saved", result.getResultCode() == Activity.RESULT_OK && file.length() > 0);
        call.resolve(ret);
    }
}
