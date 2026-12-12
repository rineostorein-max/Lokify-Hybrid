const siteHost = 'rineostorein-max.github.io';
const siteBase = '/Lokify-Hybrid/';
final siteUrl = Uri.https(siteHost, siteBase);
final _safeMediaPath = RegExp(r'^[A-Za-z0-9][A-Za-z0-9_.-]{0,100}$');
final _audioTypes = {'mp3', 'm4a', 'ogg', 'opus', 'wav', 'flac', 'aac'};
final _imageTypes = {'jpg', 'jpeg', 'png', 'webp'};

bool sameSite(Uri uri) =>
    uri.scheme == 'https' &&
    uri.host == siteHost &&
    !uri.hasPort &&
    uri.userInfo.isEmpty;

bool insideApp(Uri uri) =>
    sameSite(uri) &&
    uri.path.startsWith(siteBase) &&
    !uri.pathSegments.any((s) => s == '..' || s == '.');

Uri mediaUri(Object? value, {bool art = false}) {
  final url = value is String ? Uri.tryParse(value) : null;
  if (url == null || !insideApp(url) || url.hasQuery || url.hasFragment) {
    throw const FormatException(
      'Only the published Lokify media catalog is allowed.',
    );
  }
  final dirs = url.pathSegments;
  final inMedia =
      (dirs.length == 3 && dirs[1] == 'media') ||
      (dirs.length == 4 && dirs[1] == 'data' && dirs[2] == 'media');
  if (!inMedia ||
      !_safeMediaPath.hasMatch(dirs.last) ||
      !(art ? _imageTypes : _audioTypes).contains(
        dirs.last.split('.').last.toLowerCase(),
      )) {
    throw const FormatException('Unsupported catalog media.');
  }
  return url;
}

String mediaMime(Uri url) => switch (url.path.split('.').last.toLowerCase()) {
  'mp3' => 'audio/mpeg',
  'm4a' => 'audio/mp4',
  'ogg' => 'audio/ogg',
  'opus' => 'audio/opus',
  'wav' => 'audio/wav',
  'flac' => 'audio/flac',
  _ => 'audio/aac',
};

class Track {
  const Track(this.id, this.title, this.artist, this.audioUrl, this.artworkUrl);
  factory Track.from(Object? json) {
    if (json is! Map) throw const FormatException('Track is required.');
    String field(String key) {
      final value = json[key];
      if (value is! String ||
          value.trim().isEmpty ||
          value.length > 180 ||
          value.runes.any((c) => c < 32 || c == 127)) {
        throw FormatException('Invalid $key.');
      }
      return value;
    }

    final audioUrl = mediaUri(json['audioUrl']);
    Uri? artwork;
    if (json['artworkUrl'] != null && json['artworkUrl'] != '') {
      try {
        artwork = mediaUri(json['artworkUrl'], art: true);
      } on FormatException {
        // Untrusted art is omitted from the native media notification.
      }
    }
    return Track(
      field('id'),
      field('title'),
      field('artist'),
      audioUrl,
      artwork,
    );
  }

  final String id, title, artist;
  final Uri audioUrl;
  final Uri? artworkUrl;

  Map<String, Object?> toJson() => {
    'id': id,
    'title': title,
    'artist': artist,
    'audioUrl': audioUrl.toString(),
    'artworkUrl': artworkUrl?.toString(),
  };
}
