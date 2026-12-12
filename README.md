# Lokify

This is Lokify's separate hybrid preview. It does not replace or update the existing Lokify Android release. The PWA is designed to retain the Lokify name, original launcher artwork, lavender/dark Liquid Glass palette, four-tab layout, Malayalam shelves and floating player treatment. It is an HTML port, not a guarantee of pixel or feature parity with the original Flutter screens.

**Public PWA:** https://rineostorein-max.github.io/Lokify-Hybrid/  
In Android Chrome, open the URL and choose **Install app** or **Add to Home screen** from the browser menu.

## Sources and playback

- **YouTube:** a curated set of official Malayalam label and artist tracks, played through the visible official embed. The catalog is not a full YouTube Music search engine. If an embed is unavailable, use its official watch link. There is no extraction, background audio, cache or download for YouTube.
- **Licensed audio:** the bundled Malayalam audio track is genuinely playable as HTML audio or through the Android native engine, and downloadable. Track attribution and source terms are in [the data README](web/data/README.md).
- **Feed failover:** add approved, same-origin catalog URLs to [web/data/config.js](web/data/config.js). Fetch proceeds in configured order on failure, with the bundled catalogue as fallback. No separate live source or universal song license is included. See the source manager in Settings.
- Local web likes, history and folders are separate from native Lokify's old data. Theme and audio preference are saved; single-quality sources cannot change quality. Synchronized lyrics, native legacy downloads/import and the full catalog are not present in this preview.

## Edit from your phone

- Shell/navigation: `web/index.html`, `web/main.js`
- Screens: `web/pages/`
- Colors, layout and the mini-player animation: `web/styles/main.css`
- Music sources: `web/data/`
- Playback and two-way bridge: `web/player.js`, `web/bridge/native-bridge.js`
- Android plugins, foreground audio and MediaStyle: `app/`
- Install/offline shell: `web/manifest.json`, `web/sw.js`

Save web-only edits to `main`. Settings → Pages should use **GitHub Actions**. The Pages workflow tests and publishes only `web/`; it stamps the service worker with the commit SHA. GitHub deployment and caching are not instantaneous. The next online visit picks up the new web files, or tap **Update ready · Reload**. The shell can open offline after it has been cached; YouTube and un-downloaded songs still need internet. Native code, Android permissions or the bridge's Android contract still require a new APK build.

Serve locally with `python3 -m http.server 4173 --directory web` and run `npm test`. GitHub Actions → **Build Lokify Hybrid APK** produces a separate debug test artifact. It is not a production-signed APK or an upgrade for the old Lokify package.

## License and original work

The reused [Musify](https://github.com/gokadzev/Musify) design-derived project code is GPLv3; this distribution retains [GPL-3.0 and required notices](LICENSE). It cannot be relicensed MIT as a whole. Upstream attribution: Valeri Gokadze / Musify; Echo Music inspired selected browsing design. Lokify branding maintained by Abdul Samad. See [third-party notices](licenses/) and [catalog rights](web/data/README.md) for fonts, artwork and audio; the app code license does not grant rights to third-party music or marks.
