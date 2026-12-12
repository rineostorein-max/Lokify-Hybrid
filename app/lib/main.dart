import 'dart:async';
import 'dart:convert';
import 'package:audio_service/audio_service.dart';
// Flutter's Material compatibility library for the two native dialogs.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_inappwebview/flutter_inappwebview.dart';
import 'package:permission_handler/permission_handler.dart';
import 'package:share_plus/share_plus.dart';
import 'bridge_script.dart';
import 'export.dart';
import 'native_audio.dart';
import 'policy.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  try {
    final audio = await AudioService.init<LokifyAudio>(
      builder: LokifyAudio.new,
      config: const AudioServiceConfig(
        androidNotificationChannelId: 'app.lokify.hybrid.playback',
        androidNotificationChannelName: 'Lokify playback',
        androidNotificationIcon: 'drawable/ic_media_note',
        androidStopForegroundOnPause: false,
      ),
    );
    runApp(LokifyApp(audio: audio));
  } catch (_) {
    runApp(
      const MaterialApp(
        home: Scaffold(
          body: Center(
            child: Text('Lokify audio could not start. Reopen the app.'),
          ),
        ),
      ),
    );
  }
}

class LokifyApp extends StatelessWidget {
  const LokifyApp({super.key, required this.audio});
  final LokifyAudio audio;

  @override
  Widget build(BuildContext context) => MaterialApp(
    debugShowCheckedModeBanner: false,
    title: 'Lokify',
    theme: ThemeData.dark(
      useMaterial3: true,
    ).copyWith(scaffoldBackgroundColor: const Color(0xff15141a)),
    home: LokifyWindow(audio: audio),
  );
}

class LokifyWindow extends StatefulWidget {
  const LokifyWindow({super.key, required this.audio});
  final LokifyAudio audio;
  @override
  State<LokifyWindow> createState() => _LokifyWindowState();
}

class _LokifyWindowState extends State<LokifyWindow>
    with WidgetsBindingObserver {
  final exporter = CatalogExporter();
  InAppWebViewController? _web;
  StreamSubscription<PlaybackState>? _stateUpdates;
  Timer? _timer;
  bool _ready = false, _failed = false, _sending = false, _affirming = false;
  bool _foreground = true;
  static const android = MethodChannel('app.lokify.hybrid/export');

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _stateUpdates = widget.audio.playbackState.listen(
      (_) => unawaited(_sync()),
    );
    _timer = Timer.periodic(const Duration(milliseconds: 500), (_) {
      if (widget.audio.playbackState.value.playing) unawaited(_sync());
    });
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _stateUpdates?.cancel();
    _timer?.cancel();
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState value) {
    _foreground = value == AppLifecycleState.resumed;
    if (_foreground) unawaited(_sync());
  }

  Future<void> _sync() async {
    final web = _web;
    if (!_foreground || !_ready || _sending || web == null || !mounted) return;
    _sending = true;
    try {
      final payload = jsonEncode(widget.audio.snapshot());
      await web.evaluateJavascript(
        source:
            'if(location.origin===${jsonEncode(siteUrl.origin)} && '
            'location.pathname.startsWith(${jsonEncode(siteBase)})) '
            'window.dispatchEvent(new CustomEvent("lokify:native-state",{detail:$payload}));',
      );
    } on PlatformException {
      // The renderer may be changing pages or going away.
    } finally {
      _sending = false;
    }
  }

  Map<String, Object?> failure(String reason) => {'ok': false, 'error': reason};

  Future<bool> _confirm(String title, String message) async {
    if (!mounted || !_foreground || _affirming) return false;
    _affirming = true;
    try {
      return await showDialog<bool>(
            context: context,
            builder: (context) => AlertDialog(
              title: Text(title),
              content: Text(message),
              actions: [
                TextButton(
                  onPressed: () => Navigator.pop(context, false),
                  child: const Text('Cancel'),
                ),
                TextButton(
                  onPressed: () => Navigator.pop(context, true),
                  child: const Text('Continue'),
                ),
              ],
            ),
          ) ??
          false;
    } finally {
      _affirming = false;
    }
  }

  Future<Map<String, Object?>> _dispatch(Map args) async {
    if (!_foreground || !mounted) return failure('Blocked native request.');
    final audio = widget.audio;
    try {
      switch (args['action']) {
        case 'play':
          await audio.open(Track.from(args['track']));
        case 'resume':
          await audio.play();
        case 'pause':
          await audio.pause();
        case 'stop':
          await audio.stop();
        case 'seek':
          final seconds = args['seconds'];
          if (seconds is! num ||
              !seconds.isFinite ||
              seconds < 0 ||
              seconds > 86400) {
            return failure('Invalid seek position.');
          }
          await audio.seek(Duration(milliseconds: (seconds * 1000).round()));
        case 'download':
          final track = Track.from(args['track']);
          if (!await _confirm(
            'Save audio?',
            'Save ${track.title} to Music/Lokify on this phone?',
          )) {
            return failure('Download cancelled.');
          }
          final uri = await exporter.save(track);
          return {'ok': true, 'location': 'Music/Lokify', 'uri': uri};
        case 'share':
          // Only the fixed PWA URL is shared, never arbitrary text or intents.
          if (args['url'] != null && args['url'] != siteUrl.toString()) {
            return failure('Only the Lokify app link can be shared.');
          }
          await SharePlus.instance.share(ShareParams(text: siteUrl.toString()));
          return {'ok': true};
        case 'notifications':
          if (!await _confirm(
            'Notifications',
            'Open Android’s notification permission prompt?',
          )) {
            return failure('Permission request cancelled.');
          }
          final status = await Permission.notification.request();
          return {'ok': status.isGranted};
        case 'state':
          break;
        default:
          return failure('Unknown native action.');
      }
      unawaited(_sync());
      return {'ok': true, ...audio.snapshot(), 'state': audio.snapshot()};
    } on FormatException catch (error) {
      return failure(error.message);
    } catch (_) {
      return failure('Native operation failed. Try again.');
    }
  }

  Future<void> _setupWebView(InAppWebViewController controller) async {
    _web = controller;
    try {
      if (await WebViewFeature.isFeatureSupported(
        WebViewFeature.WEB_MESSAGE_LISTENER,
      )) {
        await controller.addWebMessageListener(
          WebMessageListener(
            jsObjectName: 'LokifyNative',
            allowedOriginRules: {siteUrl.origin},
            onPostMessage: (message, origin, isMainFrame, reply) async {
              if (!isMainFrame ||
                  origin == null ||
                  !sameSite(origin.uriValue)) {
                return;
              }
              final url = await controller.getUrl();
              if (url == null || !insideApp(url.uriValue)) return;
              final raw = message?.data;
              if (raw is! String || raw.length > 8192) return;
              try {
                final frame = jsonDecode(raw);
                if (frame is! Map ||
                    frame['id'] is! int ||
                    frame['request'] is! Map) {
                  return;
                }
                final response = await _dispatch(frame['request'] as Map);
                await reply.postMessage(
                  WebMessage(
                    data: jsonEncode({'id': frame['id'], 'response': response}),
                  ),
                );
              } catch (_) {
                // Reject malformed messages and replies to a document that was replaced.
              }
            },
          ),
        );
        if (await WebViewFeature.isFeatureSupported(
          WebViewFeature.DOCUMENT_START_SCRIPT,
        )) {
          await controller.addUserScript(
            userScript: UserScript(
              source: bridgeScript,
              allowedOriginRules: {siteUrl.origin},
              injectionTime: UserScriptInjectionTime.AT_DOCUMENT_START,
            ),
          );
        }
      }
    } catch (_) {
      // Unsupported WebView retains browser audio mode; native calls stay disabled.
    }
    await controller.loadUrl(
      urlRequest: URLRequest(url: WebUri(siteUrl.toString())),
    );
  }

  void _setFailed(bool value) {
    if (mounted && _failed != value) setState(() => _failed = value);
  }

  @override
  Widget build(BuildContext context) => PopScope(
    canPop: false,
    onPopInvokedWithResult: (didPop, _) async {
      if (didPop) return;
      final web = _web;
      if (web != null && await web.canGoBack()) {
        await web.goBack();
      } else {
        await SystemNavigator.pop();
      }
    },
    child: Scaffold(
      body: SafeArea(
        child: Stack(
          children: [
            Positioned.fill(
              child: InAppWebView(
                initialSettings: InAppWebViewSettings(
                  useShouldOverrideUrlLoading: true,
                  javaScriptEnabled: true,
                  javaScriptBridgeEnabled: false,
                  allowFileAccess: false,
                  allowContentAccess: false,
                  allowFileAccessFromFileURLs: false,
                  allowUniversalAccessFromFileURLs: false,
                  mixedContentMode: MixedContentMode.MIXED_CONTENT_NEVER_ALLOW,
                  mediaPlaybackRequiresUserGesture: true,
                  javaScriptCanOpenWindowsAutomatically: false,
                  thirdPartyCookiesEnabled: false,
                  supportMultipleWindows: false,
                  safeBrowsingEnabled: true,
                  isInspectable: false,
                  useOnRenderProcessGone: true,
                ),
                onWebViewCreated: _setupWebView,
                shouldOverrideUrlLoading: (_, action) async {
                  final uri = action.request.url?.uriValue;
                  if (uri == null) return NavigationActionPolicy.CANCEL;
                  if (!action.isForMainFrame) {
                    return NavigationActionPolicy.ALLOW;
                  }
                  if (insideApp(uri)) return NavigationActionPolicy.ALLOW;
                  if (action.hasGesture == true &&
                      uri.scheme == 'https' &&
                      uri.userInfo.isEmpty) {
                    try {
                      await android.invokeMethod<void>('openExternal', {
                        'url': uri.toString(),
                      });
                    } on PlatformException {
                      // Stay inside the app if an external browser isn't available.
                    }
                  }
                  return NavigationActionPolicy.CANCEL;
                },
                onLoadStart: (_, _) => _ready = false,
                onLoadStop: (controller, url) async {
                  _ready = url != null && insideApp(url.uriValue);
                  if (_ready) {
                    await controller.evaluateJavascript(source: bridgeScript);
                    unawaited(_sync());
                  }
                },
                onReceivedError: (_, request, _) {
                  if (request.isForMainFrame == true) _setFailed(true);
                },
                onReceivedHttpError: (_, request, _) {
                  if (request.isForMainFrame == true) _setFailed(true);
                },
                onRenderProcessGone: (_, _) async {
                  _ready = false;
                  _setFailed(true);
                },
              ),
            ),
            if (_failed)
              Positioned.fill(
                child: ColoredBox(
                  color: const Color(0xff15141a),
                  child: Center(
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        const Text('Lokify could not load.'),
                        TextButton(
                          onPressed: () {
                            _setFailed(false);
                            unawaited(
                              _web?.loadUrl(
                                    urlRequest: URLRequest(
                                      url: WebUri(siteUrl.toString()),
                                    ),
                                  ) ??
                                  Future<void>.value(),
                            );
                          },
                          child: const Text('Retry'),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
          ],
        ),
      ),
    ),
  );
}
