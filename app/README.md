# Lokify Android wrapper

This Flutter wrapper is a **separate Android app** (`app.lokify.hybrid`,
Android 10+) and does not replace the existing native Lokify package or
migrate its on-device library. The visible name and app icon are Lokify.
The embedded page is fixed to the project's HTTPS GitHub Pages path.

Build from this folder with Flutter 3.50.2, JDK 21 and Android SDK 36:

```sh
flutter pub get --enforce-lockfile
flutter analyze
flutter test
flutter build apk --release
```

The generated Flutter release currently uses the debug key for development.
Do not use it as a production update channel. Configure a persistent release
signing key in private CI secrets before distributing any production build.

## What can change without a native rebuild?
Files inside the published web directory (UI, static catalog, settings,
JavaScript) can be updated independently. Native dependencies, Android
permissions, trusted origins, and bridge operations require an APK rebuild.
Reopening the app online allows the WebView to fetch an updated page. An offline
or already-open session may need to reload after a new deployment.

## Native media
`audio_service` and `just_audio` implement playback with a foreground media
service and native session controls. The web player subscribes to
`lokify:native-state` for transport and Dynamic Island updates, including after
the app returns from background. Granting Android general notifications is
optional; media controls are handled by Android's media session and may vary
with OS/app settings.

Download requests prompt in native UI, then export a bounded stream to
`Music/Lokify` using MediaStore. No broad storage permission is requested.
This currently saves a copy to Android media storage; the new wrapper does not
import previous APK downloads. A share sheet shares only the fixed public PWA
URL. WebView content is expected to gracefully use browser playback when the
secure WebMessage API is unavailable on an old WebView.

The bridge is available only to the main frame on the exact trusted Pages project
path. The browser supplies the source origin and frame flag through
`WebViewCompat` rather than JavaScript-supplied values. Keep the repo deployment
writes reviewed because Pages content is trusted to request the scoped actions.
Raw native media URLs are restricted to direct, known audio file types in the
project's flat `media/` or `data/media/` directories. Publish only files you
have permission to stream and redistribute, with attribution. YouTube content
must use its own page/embedded player, not this native raw-audio path or export.
