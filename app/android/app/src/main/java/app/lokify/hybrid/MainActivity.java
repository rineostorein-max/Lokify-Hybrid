package app.lokify.hybrid;

import android.content.ContentValues;
import android.content.Intent;
import android.net.Uri;
import android.os.Environment;
import android.provider.MediaStore;
import com.ryanheise.audioservice.AudioServiceActivity;
import io.flutter.embedding.engine.FlutterEngine;
import io.flutter.plugin.common.MethodChannel;
import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public final class MainActivity extends AudioServiceActivity {
    private static final long MAX_BYTES = 48L * 1024L * 1024L;
    private final ExecutorService writes = Executors.newSingleThreadExecutor();
    private static final Map<String, String> MIME = Map.of(
        "mp3", "audio/mpeg", "m4a", "audio/mp4", "ogg", "audio/ogg",
        "opus", "audio/opus", "wav", "audio/wav", "flac", "audio/flac", "aac", "audio/aac"
    );
    private MethodChannel channel;

    @Override public void configureFlutterEngine(FlutterEngine flutterEngine) {
        super.configureFlutterEngine(flutterEngine);
        channel = new MethodChannel(flutterEngine.getDartExecutor().getBinaryMessenger(),
            "app.lokify.hybrid/export");
        channel.setMethodCallHandler((call, result) -> {
            switch (call.method) {
                case "export":
                    final String path = call.argument("path");
                    final String filename = call.argument("filename");
                    final String mime = call.argument("mime");
                    writes.execute(() -> {
                        try {
                            Uri item = export(path, filename, mime);
                            runOnUiThread(() -> result.success(item.toString()));
                        } catch (Exception ex) {
                            runOnUiThread(() -> result.error("export", "Could not save audio.", null));
                        }
                    });
                    break;
                case "openExternal":
                    final String value = call.argument("url");
                    if (value == null || value.length() > 2048) {
                        result.error("url", "Invalid link.", null);
                        return;
                    }
                    Uri uri = Uri.parse(value);
                    if (!"https".equals(uri.getScheme()) || uri.getHost() == null ||
                        uri.getUserInfo() != null) {
                        result.error("url", "Invalid link.", null);
                        return;
                    }
                    try {
                        Intent intent = new Intent(Intent.ACTION_VIEW, uri);
                        intent.addCategory(Intent.CATEGORY_BROWSABLE);
                        startActivity(intent);
                        result.success(null);
                    } catch (Exception ex) {
                        result.error("browser", "No browser available.", null);
                    }
                    break;
                default:
                    result.notImplemented();
            }
        });
    }

    @Override public void cleanUpFlutterEngine(FlutterEngine engine) {
        if (channel != null) channel.setMethodCallHandler(null);
        channel = null;
        super.cleanUpFlutterEngine(engine);
    }

    @Override protected void onDestroy() {
        writes.shutdown();
        super.onDestroy();
    }

    private Uri export(String path, String filename, String mime) throws IOException {
        if (path == null || filename == null || mime == null ||
            !filename.matches("[A-Za-z0-9][A-Za-z0-9_.-]{0,100}")) {
            throw new IOException("Invalid file");
        }
        final int dot = filename.lastIndexOf('.');
        if (dot < 0 || !mime.equals(MIME.get(filename.substring(dot + 1).toLowerCase(java.util.Locale.ROOT)))) {
            throw new IOException("Invalid audio type");
        }
        File source = new File(path).getCanonicalFile();
        File folder = source.getParentFile();
        if (folder == null || !getCacheDir().getCanonicalFile().equals(folder.getParentFile()) ||
            !folder.getName().startsWith("lokify-export-") ||
            !filename.equals(source.getName()) || !source.isFile() ||
            source.length() <= 0 || source.length() > MAX_BYTES) {
            throw new IOException("Invalid cache file");
        }
        ContentValues values = new ContentValues();
        values.put(MediaStore.MediaColumns.DISPLAY_NAME, filename);
        values.put(MediaStore.MediaColumns.MIME_TYPE, mime);
        values.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_MUSIC + "/Lokify");
        values.put(MediaStore.MediaColumns.IS_PENDING, 1);
        Uri item = getContentResolver().insert(MediaStore.Audio.Media.EXTERNAL_CONTENT_URI, values);
        if (item == null) throw new IOException("Cannot create media file");
        boolean published = false;
        try {
            try (FileInputStream in = new FileInputStream(source);
                 OutputStream out = getContentResolver().openOutputStream(item, "w")) {
                if (out == null) throw new IOException("Cannot open media file");
                byte[] buffer = new byte[32768];
                int count;
                long bytes = 0;
                while ((count = in.read(buffer)) != -1) {
                    bytes += count;
                    if (bytes > MAX_BYTES) throw new IOException("File too large");
                    out.write(buffer, 0, count);
                }
                if (bytes == 0) throw new IOException("Empty media file");
            }
            ContentValues ready = new ContentValues();
            ready.put(MediaStore.MediaColumns.IS_PENDING, 0);
            published = getContentResolver().update(item, ready, null, null) == 1;
            if (!published) throw new IOException("Cannot finish media file");
            return item;
        } finally {
            if (!published) getContentResolver().delete(item, null, null);
        }
    }
}
