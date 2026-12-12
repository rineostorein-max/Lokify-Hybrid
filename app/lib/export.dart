import 'dart:io';
import 'package:dio/dio.dart';
import 'package:flutter/services.dart';
import 'package:path_provider/path_provider.dart';
import 'policy.dart';

class CatalogExporter {
  static const maxBytes = 48 * 1024 * 1024;
  final dio = Dio(
    BaseOptions(
      connectTimeout: const Duration(seconds: 12),
      receiveTimeout: const Duration(seconds: 20),
      followRedirects: false,
      maxRedirects: 0,
    ),
  );
  final channel = const MethodChannel('app.lokify.hybrid/export');
  bool _busy = false;

  Future<String> save(Track track) async {
    if (_busy) {
      throw const FormatException('A download is already in progress.');
    }
    _busy = true;
    Directory? dir;
    IOSink? sink;
    try {
      final uri = mediaUri(track.audioUrl.toString());
      final cache = await getTemporaryDirectory();
      dir = await cache.createTemp('lokify-export-');
      final file = File('${dir.path}/${uri.pathSegments.last}');
      final response = await dio.getUri<ResponseBody>(
        uri,
        options: Options(responseType: ResponseType.stream),
      );
      final type = response.headers
          .value(Headers.contentTypeHeader)
          ?.split(';')
          .first;
      if (response.statusCode != 200 ||
          type == null ||
          !(type.startsWith('audio/') ||
              const {
                'application/octet-stream',
                'application/ogg',
              }.contains(type))) {
        throw const FormatException('The source did not return audio.');
      }
      var size = 0;
      sink = file.openWrite();
      await for (final bytes in response.data!.stream) {
        size += bytes.length;
        if (size > maxBytes) {
          throw const FormatException('Audio file is too large.');
        }
        sink.add(bytes);
      }
      await sink.flush();
      await sink.close();
      sink = null;
      if (size == 0) throw const FormatException('Empty audio file.');
      return (await channel.invokeMethod<String>('export', {
        'path': file.path,
        'filename': uri.pathSegments.last,
        'mime': mediaMime(uri),
      }))!;
    } finally {
      try {
        await sink?.close();
        if (dir != null) await dir.delete(recursive: true);
      } finally {
        _busy = false;
      }
    }
  }
}
